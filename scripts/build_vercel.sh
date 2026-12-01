#!/usr/bin/env bash
set -euo pipefail
FLUTTER_RELEASE="3.47.7"
FLUTTER_ROOT_DIR="${VERCEL_CACHE_DIR:-/tmp}/medivaanii-flutter-${FLUTTER_RELEASE}"
if [ ! -x "$FLUTTER_ROOT_DIR/bin/flutter" ]; then
  git clone --depth 1 --branch "$FLUTTER_RELEASE" https://github.com/flutter/flutter.git "$FLUTTER_ROOT_DIR"
fi
# Build the report demo and account pages before Flutter copies web assets.
(cd demo && npm install --no-audit --no-fund && npm run build)
test -f flutter_app/web/demo/index.html
test -f flutter_app/web/account/index.html
export PATH="$FLUTTER_ROOT_DIR/bin:$PATH"
export CI=true
flutter config --no-analytics
cd flutter_app
flutter pub get
flutter build web --release --no-tree-shake-icons --no-wasm-dry-run --dart-define=API_BASE_URL=/api

# The production entry page is served only after the API verifies a session.
mv build/web/index.html ../backend/app_entry.html
