#!/usr/bin/env bash
# Run inside the per-revision, disposable GitHub Actions directory only.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" = true && "$PWD" = "$RUNNER_TEMP/round2" ]] || exit 1
export FIREBASE_CLI_DISABLE_UPDATE_CHECK=true
export PATH="$PWD/node_modules/.bin:$PATH"
case "$1" in
  browser)
    [[ "$FIRESTORE_EMULATOR_HOST" = 127.0.0.1:8085 && "$FIREBASE_AUTH_EMULATOR_HOST" = 127.0.0.1:9099 ]]
    [[ "$GCLOUD_PROJECT" = demo-tms-test ]]
    R2_BROWSER_SMOKE=1 npm run seed:test
    vite --mode test --host 127.0.0.1 --port 4441 --strictPort > vite.log 2>&1 &
    pid=$!
    trap 'kill "$pid" 2>/dev/null || true' EXIT
    curl -fsS --retry 15 --retry-delay 1 --retry-max-time 45 --max-time 3 --retry-connrefused http://127.0.0.1:4441/ > /dev/null
    node scripts/r2-browser.mjs
    ;;
  run)
    case "$2" in
      01) suite=identity ;;
      02) suite=storage ;;
      04) suite=finalRecords ;;
      20) suite=permissions ;;
      *) exit 1 ;;
    esac
    # Run each revision before exercising the parent policy. No production credentials.
    rc=0
    firebase emulators:exec --project demo-tms-test --only firestore,auth,storage 'bash scripts/r2-check.sh browser' || rc=1
    opts=firestore,auth
    rules=firestore.rules
    if [[ "$2" = 02 ]]; then opts=firestore,auth,storage; rules=storage.rules; fi
    testcmd="vitest run --config vitest.rules.config.ts tests/rules/$suite.round2.rules.test.ts"
    firebase emulators:exec --project demo-tmsv3-rules --only "$opts" "$testcmd" > fixed.log 2>&1 || rc=1
    echo "Restored $suite"
    tail -n 60 fixed.log
    # Only the disposable runner copy is replaced. Tests and all their assertions stay unchanged.
    cp "$RUNNER_TEMP/parent.rules" "$rules"
    if firebase emulators:exec --project demo-tmsv3-rules --only "$opts" "$testcmd" > undo.log 2>&1; then
      echo "The old policy incorrectly passed every test"
      rc=1
    fi
    echo "Undo $suite"
    tail -n 18 undo.log
    grep -E 'Tests +[1-9][0-9]* failed' undo.log || true
    grep -Eq 'Tests +[1-9][0-9]* failed' undo.log || rc=1
    exit "$rc"
    ;;
  *) exit 1 ;;
esac
