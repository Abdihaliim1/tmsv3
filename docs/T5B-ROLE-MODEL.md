# Per-company roles (report only)

Current data model: `users/{uid}.role` is a single global value. It is not company-specific.

`users/{uid}/memberships/{tenantId}.role` already exists, but the app does not authorize against it.

To use per-company roles, the app would need to:

1. Resolve the active tenant membership role at login/tenant switch.
2. Pass that membership role through Auth/Tenant context instead of `users/{uid}.role`.
3. Update Firestore rules to read the active membership role for the tenant in the path.
4. Keep a fallback to the global role for legacy users without membership roles.
5. Add tests for one user with different roles in two companies.
