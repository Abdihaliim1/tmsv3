# Signing in to TMS

Each person signs in with their own Firebase Authentication email and password. Ask your administrator to confirm your company membership and role if you can sign in but cannot see the expected workspace. Use the password reset option on the sign-in page if needed.

## Local testing

Use the demo emulators and the test accounts defined in `scripts/seed-test-data.mjs`. Start the app with `npm run dev:test` and verify the test mode banner before entering test credentials. Keep those accounts out of other environments.

## Implementation

- `src/context/AuthContext.tsx` uses Firebase Authentication to sign in and sign out and loads the user's role from Firestore.
- `src/App.tsx` controls page access. Firestore and Storage rules enforce access to the underlying resources.
- The old source snapshots have no working shared login. Keep passwords and third-party API secrets out of source files, documentation, browser storage and browser build variables.

## Retiring shared credentials

An earlier version of these notes contained a shared login. If that password was ever used, the account owner should change it everywhere it was reused and revoke existing sessions. Previous revisions and archived copies may still contain the old value. Review access to those copies privately.
