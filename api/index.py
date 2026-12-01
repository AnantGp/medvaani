"""Vercel ASGI entry point for the shared Flutter /api origin."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
from main import app as backend_app

import psycopg
from accounts import account_session, cookie_name
from mvp_report_store import report_account
from starlette.concurrency import run_in_threadpool
from starlette.requests import Request
from starlette.responses import HTMLResponse, JSONResponse, RedirectResponse

PUBLIC_PATHS = {"/health", "/auth/session", "/auth/signup", "/auth/signin", "/auth/signout"}
APP_HTML = Path(__file__).resolve().parents[1] / 'backend' / 'app_entry.html'
NO_CACHE = {'Cache-Control': 'private, no-store'}


async def app(scope, receive, send):
    if scope['type'] != 'http':
        return await backend_app(scope, receive, send)
    scope = dict(scope)
    path = scope.get('path', '/')
    if path == '/api' or path.startswith('/api/'):
        scope['path'] = path[4:] or '/'
        scope['raw_path'] = scope['path'].encode()
    path = scope['path']
    entrypoint = path in ('/app', '/', '/index.html') or any(
        part == b'__mv_entry=1' for part in scope.get('query_string', b'').split(b'&')
    )
    account = None
    if entrypoint or path not in PUBLIC_PATHS:
        request = Request(scope)
        token = request.cookies.get(cookie_name(request), "")
        if len(token) == 43:
            dsn = os.environ.get('DATABASE_URL', '').strip()
            if dsn:
                try:
                    account = await run_in_threadpool(account_session, dsn, token)
                except psycopg.Error:
                    return await JSONResponse({'error': 'accounts_unavailable'}, status_code=503,
                                              headers=NO_CACHE)(scope, receive, send)
        if not account:
            if entrypoint:
                return await RedirectResponse('/account?from=app', status_code=303,
                                              headers=NO_CACHE)(scope, receive, send)
            return await JSONResponse({'error': 'sign_in_required'}, status_code=401,
                                      headers=NO_CACHE)(scope, receive, send)
        if entrypoint:
            entry = APP_HTML.read_text(encoding='utf-8')
            entry = entry.replace('<html', f'<html data-medvaani-account="{account[0]}"', 1)
            return await HTMLResponse(entry, headers=NO_CACHE)(scope, receive, send)
        if path.startswith('/patient/'):
            # The legacy history API has no account ownership model.
            return await JSONResponse({'detail': 'Not found'}, status_code=404,
                                      headers=NO_CACHE)(scope, receive, send)
    if scope.get('method') == 'POST':
        events, total = [], 0
        while True:
            event = await receive()
            if event['type'] == 'http.disconnect':
                return
            total += len(event.get('body', b''))
            if total > 4_400_000:
                return await JSONResponse({'detail': 'This request exceeds the 4 MB upload allowance.'}, status_code=413)(scope, receive, send)
            events.append(event)
            if not event.get('more_body'):
                break
        original_receive = receive
        async def replay():
            return events.pop(0) if events else await original_receive()
        receive = replay
    context = report_account.set(str(account[0]) if account else None)
    try:
        await backend_app(scope, receive, send)
    finally:
        report_account.reset(context)
