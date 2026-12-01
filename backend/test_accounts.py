"""Account API checks against a disposable PostgreSQL database."""
import os
import uuid

import pytest
from starlette.testclient import TestClient

from main import app


@pytest.fixture
def client():
    with TestClient(app, base_url="https://medvaani.test", client=(uuid.uuid4().hex, 50000)) as browser:
        yield browser


@pytest.fixture
def database(monkeypatch):
    dsn = os.getenv("MEDVAANI_ACCOUNT_TEST_DATABASE_URL")
    if not dsn:
        pytest.skip("Set MEDVAANI_ACCOUNT_TEST_DATABASE_URL to a disposable PostgreSQL database.")
    monkeypatch.setenv("DATABASE_URL", dsn)


def credentials():
    return {"email": f"{uuid.uuid4().hex}@example.com", "password": "a long test-only passphrase"}


def post(client, action, payload=None, origin="https://medvaani.test"):
    return client.post(f"/auth/{action}", json=payload, headers={"Origin": origin})


def test_reports_configuration_unavailable(client, monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    response = client.get("/auth/session")
    assert response.status_code == 503
    assert response.json()["error"] == "accounts_unavailable"


def test_signup_session_signout_and_signin(client, database):
    account = credentials()
    assert client.get("/auth/session").json() == {"account": None}

    signup = post(client, "signup", {**account, "email": account["email"].upper()})
    assert signup.status_code == 201
    assert signup.json()["account"]["email"] == account["email"]
    cookie = signup.headers["set-cookie"].lower()
    assert "__host-medvaani-session=" in cookie
    assert all(flag in cookie for flag in ("httponly", "secure", "samesite=strict", "path=/"))
    assert signup.headers["cache-control"] == "no-store"
    assert client.get("/auth/session").json() == signup.json()
    assert post(client, "signup", account).status_code == 409

    old_cookie = client.cookies["__Host-medvaani-session"]
    assert post(client, "signout").status_code == 204
    assert client.get("/auth/session").json() == {"account": None}
    with TestClient(app, base_url="https://medvaani.test") as second_browser:
        second_browser.cookies.set("__Host-medvaani-session", old_cookie)
        assert second_browser.get("/auth/session").json() == {"account": None}
        assert post(second_browser, "signin", {**account, "password": "an incorrect test password"}).status_code == 401
        assert post(second_browser, "signin", account).json() == signup.json()


def test_invalid_signup_and_cross_origin_requests(client, database):
    assert post(client, "signup", {"email": "invalid", "password": "short"}).status_code == 400
    assert post(client, "signup", credentials(), origin="https://other.test").status_code == 403


def test_signin_attempts_are_limited(client, database):
    account = credentials()
    for _ in range(8):
        assert post(client, "signin", account).status_code == 401
    assert post(client, "signin", account).status_code == 429


def test_hosted_app_redirects_guests_and_api_rejects_them():
    from api.index import app as hosted_app
    with TestClient(hosted_app, base_url="https://medvaani.test") as guest:
        homepage = guest.get("/api/app", follow_redirects=False)
        assert homepage.status_code == 303
        assert homepage.headers["location"] == "/account?from=app"
        denied = guest.post("/api/upload")
        assert denied.status_code == 401
        assert denied.json()["error"] == "sign_in_required"


def test_hosted_signed_in_account_can_enter_and_sign_out(monkeypatch, tmp_path, database):
    from api import index

    page = tmp_path / "index.html"
    page.write_text("<html><title>MedVaani</title></html>")
    monkeypatch.setattr(index, "APP_HTML", page)
    with TestClient(index.app, base_url="https://medvaani.test", client=(uuid.uuid4().hex, 50000)) as browser:
        headers = {"Origin": "https://medvaani.test"}
        account = browser.post("/api/auth/signup", json=credentials(), headers=headers)
        assert account.status_code == 201
        assert browser.get("/api/languages").status_code == 200
        loaded = browser.get("/api/app")
        assert loaded.status_code == 200
        assert account.json()["account"]["id"] in loaded.text
        assert loaded.headers["cache-control"] == "private, no-store"
        assert browser.post("/api/auth/signout", headers=headers).status_code == 204
        assert browser.get("/api/languages").status_code == 401


def test_report_cache_is_scoped_to_the_signed_in_account(tmp_path):
    from mvp_report_store import ReportState, report_account

    store = ReportState(tmp_path / "reports.db")
    context = report_account.set("account-a")
    try:
        store.save({"report_id": "same-id", "extracted_text": "account-a sample"})
        report_account.set("account-b")
        with pytest.raises(ValueError):
            store.get("same-id")
        store.save({"report_id": "same-id", "extracted_text": "account-b sample"})
        report_account.set("account-a")
        assert store.get("same-id")["extracted_text"] == "account-a sample"
    finally:
        report_account.reset(context)
