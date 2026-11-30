"""Email/password accounts backed by PostgreSQL and revocable sessions."""
import hashlib
import json
import os
import secrets
import time
import uuid
from functools import lru_cache
from threading import Lock

import psycopg
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from email_validator import EmailNotValidError, validate_email
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse, Response
from starlette.routing import Route

SESSION_AGE = 7 * 24 * 60 * 60
WINDOW = 15 * 60
PASSWORDS = PasswordHasher(time_cost=2, memory_cost=19456, parallelism=1)
_schema_lock = Lock()
_initialized = set()

SCHEMA = (
    """CREATE TABLE IF NOT EXISTS medvaani_accounts (
        id UUID PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS medvaani_sessions (
        token_hash BYTEA PRIMARY KEY,
        account_id UUID NOT NULL REFERENCES medvaani_accounts(id) ON DELETE CASCADE,
        expires_at TIMESTAMPTZ NOT NULL
    )""",
    """CREATE INDEX IF NOT EXISTS medvaani_sessions_expiry
        ON medvaani_sessions (expires_at)""",
    """CREATE TABLE IF NOT EXISTS medvaani_auth_attempts (
        bucket BYTEA NOT NULL,
        window_start BIGINT NOT NULL,
        attempts INTEGER NOT NULL,
        PRIMARY KEY (bucket, window_start)
    )""",
    """CREATE INDEX IF NOT EXISTS medvaani_attempts_expiry
        ON medvaani_auth_attempts (window_start)""",
)


def json_response(payload, status=200, headers=None):
    return JSONResponse(payload, status_code=status, headers={"Cache-Control": "no-store", **(headers or {})})


def error(code, status, headers=None):
    return json_response({"error": code}, status, headers)


def digest(value):
    return hashlib.sha256(value.encode()).digest()


def connect(dsn):
    return psycopg.connect(dsn, connect_timeout=5, prepare_threshold=None)


def initialize(dsn):
    with _schema_lock:
        if dsn in _initialized:
            return
        with connect(dsn) as db:
            db.execute("SELECT pg_advisory_xact_lock(1908902853)")
            for statement in SCHEMA:
                db.execute(statement)
        _initialized.add(dsn)


def secure_request(request):
    return os.environ.get("VERCEL") == "1" or request.url.scheme == "https"


def cookie_name(request):
    return "__Host-medvaani-session" if secure_request(request) else "medvaani-session"


@lru_cache(maxsize=1)
def dummy_password_hash():
    return PASSWORDS.hash(secrets.token_urlsafe(32))


def rate_limit(db, client, email, mode):
    now = int(time.time())
    cutoff = now - now % WINDOW
    db.execute("DELETE FROM medvaani_auth_attempts WHERE window_start < %s", (cutoff - WINDOW,))
    buckets = [(f"{mode}:client:{client}", 30 if mode == "signin" else 12)]
    if mode == "signin":
        buckets.append((f"signin:email:{email}", 8))
    for bucket, limit in buckets:
        allowed = db.execute(
            """INSERT INTO medvaani_auth_attempts (bucket, window_start, attempts)
               VALUES (%s, %s, 1)
               ON CONFLICT (bucket, window_start) DO UPDATE
               SET attempts = medvaani_auth_attempts.attempts + 1
               WHERE medvaani_auth_attempts.attempts < %s
               RETURNING attempts""",
            (digest(bucket), cutoff, limit),
        ).fetchone()
        if allowed is None:
            return WINDOW - (now - cutoff)
    return None


def account_payload(account):
    return {"account": {"id": str(account[0]), "email": account[1]} if account else None}


def account_session(dsn, token, revoke=False):
    initialize(dsn)
    with connect(dsn) as db:
        if revoke:
            db.execute("DELETE FROM medvaani_sessions WHERE token_hash = %s", (digest(token),))
            return None
        return db.execute(
            """SELECT a.id, a.email FROM medvaani_accounts a
               JOIN medvaani_sessions s ON a.id = s.account_id
               WHERE s.token_hash = %s AND s.expires_at > now()""",
            (digest(token),),
        ).fetchone()


def authenticate(dsn, mode, email, password, client, prior_token):
    initialize(dsn)
    with connect(dsn) as db:
        wait = rate_limit(db, client, email, mode)
    if wait:
        return error("too_many_attempts", 429, {"Retry-After": str(wait)}), None

    with connect(dsn) as db:
        if mode == "signup":
            account = db.execute(
                """INSERT INTO medvaani_accounts (id, email, password_hash)
                   VALUES (%s, %s, %s) ON CONFLICT (email) DO NOTHING RETURNING id, email""",
                (uuid.uuid4(), email, PASSWORDS.hash(password)),
            ).fetchone()
            if not account:
                return error("account_exists", 409), None
        else:
            account = db.execute(
                "SELECT id, email, password_hash FROM medvaani_accounts WHERE email = %s",
                (email,),
            ).fetchone()
            try:
                PASSWORDS.verify(account[2] if account else dummy_password_hash(), password)
            except VerificationError:
                return error("invalid_credentials", 401), None
            if account is None:
                return error("invalid_credentials", 401), None
            if PASSWORDS.check_needs_rehash(account[2]):
                db.execute("UPDATE medvaani_accounts SET password_hash = %s WHERE id = %s",
                           (PASSWORDS.hash(password), account[0]))

        token = secrets.token_urlsafe(32)
        db.execute("DELETE FROM medvaani_sessions WHERE expires_at <= now()")
        if prior_token:
            db.execute("DELETE FROM medvaani_sessions WHERE token_hash = %s", (digest(prior_token),))
        db.execute(
            """INSERT INTO medvaani_sessions (token_hash, account_id, expires_at)
               VALUES (%s, %s, now() + make_interval(secs => %s))""",
            (digest(token), account[0], SESSION_AGE),
        )
        return json_response(account_payload(account), 201 if mode == "signup" else 200), token


async def account_api(request):
    action = request.url.path.rstrip("/").rsplit("/", 1)[-1]
    https = secure_request(request)
    name = cookie_name(request)
    prior_token = request.cookies.get(name, "")
    if len(prior_token) != 43:
        prior_token = ""
    if request.method == "POST":
        origin = f"{'https' if https else 'http'}://{request.url.netloc}"
        if request.headers.get("origin") != origin:
            return error("invalid_origin", 403)

    dsn = os.environ.get("DATABASE_URL", "").strip()
    if not dsn:
        return error("accounts_unavailable", 503)

    try:
        if action == "session":
            if not prior_token:
                await run_in_threadpool(initialize, dsn)
                return json_response(account_payload(None))
            account = await run_in_threadpool(account_session, dsn, prior_token)
            return json_response(account_payload(account))

        if action == "signout":
            if prior_token:
                await run_in_threadpool(account_session, dsn, prior_token, True)
            response = Response(status_code=204, headers={"Cache-Control": "no-store"})
            response.delete_cookie(name, path="/", secure=https, httponly=True, samesite="strict")
            return response

        if request.headers.get("content-type", "").split(";", 1)[0].lower() != "application/json":
            return error("invalid_request", 415)
        raw = await request.body()
        if len(raw) > 8192:
            return error("invalid_request", 413)
        try:
            payload = json.loads(raw)
        except (ValueError, UnicodeDecodeError):
            return error("invalid_request", 400)
        if not isinstance(payload, dict):
            return error("invalid_request", 400)
        email, password = payload.get("email"), payload.get("password")
        try:
            email = validate_email(email.strip(), check_deliverability=False).normalized.casefold()
        except (AttributeError, EmailNotValidError):
            return error("invalid_email", 400)
        if not isinstance(password, str) or not 1 <= len(password) <= 128:
            return error("invalid_password", 400)
        if action == "signup" and len(password) < 12:
            return error("invalid_password", 400)
        try:
            password.encode("utf-8")
        except UnicodeEncodeError:
            return error("invalid_password", 400)
        client = request.client.host if request.client else "unknown"
        if os.environ.get("VERCEL") == "1":
            client = request.headers.get("x-vercel-forwarded-for", client).split(",", 1)[0].strip()
        response, token = await run_in_threadpool(authenticate, dsn, action, email, password, client, prior_token)
        if token:
            response.set_cookie(name, token, max_age=SESSION_AGE, path="/",
                                secure=https, httponly=True, samesite="strict")
        return response
    except psycopg.Error:
        return error("accounts_unavailable", 503)


routes = [
    Route("/auth/session", account_api, methods=["GET"]),
    Route("/auth/signup", account_api, methods=["POST"]),
    Route("/auth/signin", account_api, methods=["POST"]),
    Route("/auth/signout", account_api, methods=["POST"]),
]
