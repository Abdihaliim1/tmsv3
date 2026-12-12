# Provision a company account

A trusted operator grants access to a verified Firebase Authentication UID. A tenant admin can review accounts and suspend a nonadmin member under **Employees > Company access**. This changes only that company's membership. Employee contact edits never grant access. Changing an employee's work status does not suspend their login.

## Prepare existing accounts before the policy rollout

1. Retain a protected snapshot of existing accounts and memberships. Reconcile the company roster, UID, verified email and approved role with the owner. Review each company independently for users with several memberships. Check existing employee links too. Treat historical profile roles, platform flags, email-index entries and employee role fields as untrusted.
2. Use an operator process with Firebase Admin SDK permissions outside the browser. Verify the Auth user is enabled, has a verified email, and matches the approved UID and email. Confirm the company is active. Resolve missing, conflicting or unverified identities with the owner before granting access.
3. For each approved account, use one Firestore transaction to write the documents below. Retain suspended accounts as inactive. Keep the directory synchronized when the verified address changes. Retain unrelated document fields and the original joining date. If a linked employee already identifies a different UID, stop for review.
4. Complete the migration before enforcing the new policy. Compare the approved roster against membership roles, active flags, directory entries and employee links. Missing or invalid roles, missing active flags and mismatched tenant IDs block access. Recheck every role using the demo rehearsal below. Keep the release on hold until the checks pass.

| Document | Trusted values |
| --- | --- |
| `users/{uid}/memberships/{companyId}` | `tenantId` equal to the company ID, `tenantName`, `role` chosen from `admin`, `dispatcher`, `accountant`, `driver` or `viewer`, boolean `active`, `joinedAt`, `updatedAt` |
| `tenants/{companyId}/members/{uid}` | Only the verified `email` for display in the company's directory |
| `tenants/{companyId}/employees/{employeeId}` | For an approved employee link only, set `linkedUserId` to the verified UID |

The same review and transaction apply to the first company admin, later role changes and reactivation. No global profile role or email-index lookup is required. A first login can create a viewer profile. A verified user may update their own private email-index entry. A conflicting historical index entry requires operator review and cannot affect authorization.

## Platform support

Reserve platform access for separately authorized support staff. A trusted Auth administrator sets the boolean custom claim `isPlatformAdmin` on the approved UID, preserving unrelated claims. Never grant this claim to an ordinary company admin. The support console uses the Auth token. A stored profile flag grants nothing. The support claim permits access without a membership, but an explicit inactive membership blocks access to that company's business records. Revoke platform access through the trusted Auth administrator and refresh sessions. Review existing claims before rollout.

## Rehearse on the local emulators

Use the local Auth and Firestore emulators with project `demo-tms-test`. Run `npm run seed:test` to prepare verified demo accounts, memberships and company directories. The demo helper below accepts an existing account UID from the Auth emulator. It refuses other hosts. Run it only for a deliberate grant, role change or reactivation. Replace the example UID with the actual emulator UID.

```sh
FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
node --experimental-strip-types scripts/setup-first-user.ts DEMO_UID viewer@test.local test-company viewer
```

Check sign-in and the displayed role. As the company admin, open **Employees > Company access**, verify only that company appears, suspend a demo viewer and verify the viewer loses company access. Rehearse an approved restoration using the helper. Run `npm run test:rules` with its own demo emulators to check the identity boundaries.
