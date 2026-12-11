# Release configuration

Use Firebase Hosting for the release described in the readiness report. A green `npm run build` checks compilation. It does not validate a target or prove that the app can start. The Hosting predeploy hook runs `npm run build:release`, which first runs the same offline check described below.

## Check settings without connecting to Firebase

1. Use the Node version in `.nvmrc`, Java 21 for emulator tests, and `npm ci`.
2. Confirm the intended project matches the default in `.firebaserc`. Supply all six public `VITE_FIREBASE_*` values from that project's registered web app using the build environment or an ignored `.env.production.local`. Never put passwords, private keys or service account credentials into Vite variables.
3. Run `npm run check:release`. It reports invalid field names without showing values. It expects the project's standard Firebase auth domain, a matching Appspot or Firebase Storage bucket and a web app ID with the same sender ID. Emulator settings must be absent, except that `VITE_USE_EMULATOR` may be explicitly false. If a custom domain or bucket is required, review the allowlist and its tests before using it.
4. Verify the actual registration, API restrictions, authorized domains and bucket separately. The offline check validates structure and consistency only. Use `npm run build:release` for a release build. Check that the exact output opens to the sign-in screen with external requests blocked. Confirm that custom routing, monitoring and authentication origins are allowed by Hosting's content security policy.
5. Require passing checks and reviewed Firestore and Storage policies before releasing a frontend. Verify the previous artifact and rules are available for rollback. A frontend release does not update those policies.

## Separate Cloud Run workflow

The manual workflow uses the same public settings from repository variables. Its project secret must match the selected Firebase project. Public settings are supplied to the Docker build by name. The service account credential is used only after validation and image creation. The publishing identity needs registry push and service deployment access.

Cloud Run does not use the Firebase Hosting headers. Treat it as a separate target requiring its own review. The legacy shell helpers use older target defaults and cannot provide Docker build arguments on their own. They will refuse incompatible targets or missing settings. Use the reviewed release path above.
