# Private receipt and document access

New attachments store a relative object path under the current company. The old `url`, `rateConUrl` and `bolUrl` fields now carry this path so existing load workflows can continue using them. The app reads the bytes through Firebase Storage with the current session and opens a temporary local preview. Expired or unauthorized sessions get a refusal.

For historical Firebase download links, the app checks the configured bucket, the current tenant and the expected path type. It discards query parameters and requests the object again using the current user's access. External links and other tenants' paths are refused. No migration deletes a historical file.

## Owner checks before release

- Confirm that each permitted member has an explicit `active: true` and the correct company role at `users/{uid}/memberships/{tenantId}`. Accounts without those fields are denied.
- Review the Storage service's permission to read the default Firestore database for cross-service rules. Verify browser CORS for authenticated downloads from approved application origins. Test with a private receipt and a load document before relying on previews.
- The app no longer requests or shares Firebase download URLs. **Existing bearer links can still work outside the app.** Inventory previously issued download tokens, including links in prior exports, and revoke or rotate them through a trusted administrator. Keep the underlying files. Verify old links are unusable and authorized in-app previews still work. Do not paste tokens into reports or logs.
- Firebase can generate download tokens independently of this UI. If policy requires zero bearer tokens even for authorized readers, review server-managed token removal and private file delivery before release. Storage Rules alone do not invalidate existing download tokens.
- Run `npm run test:rules` against the demo project. The Storage tests use the same project ID as the Firestore emulator for membership checks. Include both policies in the reviewed release.

## Access summary

- Administrators and accountants manage company receipts. Dispatchers may view and add them. Drivers may add and read receipts they own.
- Administrators and dispatchers upload load, planned load and truck documents. Accountants may read them. Only administrators may delete these documents.
- Invoice and settlement attachments are limited to administrators and accountants. Only administrators may delete them.
- The app uses direct object reads. Folder listing is denied. File names and MIME types must agree, and files must be nonempty and smaller than 25 MiB. Those checks do not inspect the file contents for malware.
