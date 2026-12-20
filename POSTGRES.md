# Relational deployment

## Cutover

1. Back up Supabase, including private storage. Keep the existing auth project, old tables, storage buckets and encryption keys. Pause legacy writes during cutover, including background sync from older deployments.
2. Apply [0008_relational_crm.sql](supabase/migrations/0008_relational_crm.sql) in the same Supabase project. This creates a private schema with RLS enabled and no public policies. Do not add mango to the Supabase Data API exposed schemas. The migration creates no customer records.
3. Set MANGO_DATABASE_URL as a sensitive, server-only Vercel production variable. Use the PostgreSQL connection URI for the schema owner from Supabase Connect, preferably a transaction pooler with TLS and a URL-encoded password. The API uses parameterized statements and short transactions. Keep MANGO_SITE_URL set to the public HTTPS origin and allow the corresponding /auth/callback URL in Supabase. Do not commit credentials.
4. Redeploy. The production build checks the relational tables when configured. Verify /api/config returns storage set to postgres. Authenticate each existing owner before resuming device writes and public enquiries. First login imports all of that owner’s businesses in a transaction, including contacts, tasks, events, attachments, campaigns, encrypted keys and device mappings. A lock and an account record prevent double import. Existing snapshots remain untouched. Verify totals and an attachment before allowing callers to join.
5. Ask each caller to sign in with Google once. In Settings → Calling team, add their exact account email. Verify the business in their workspace switcher. Removing a caller prevents further access. Already downloaded records on another device cannot be recalled. Disable unused accounts and revoke linked devices separately.

Existing owners using legacy private storage can still use the CRM and Calls before cutover. Without the database URL the app uses the old snapshot path and its conflict protection. Team access is available only in relational mode. Do not run both write paths against an active business or simply unset the URL after new writes. If a cutover fails before new writes, revert to the old deployment. Otherwise preserve the newer relational records and reconcile first.

## Storage and access

Every business record carries workspace_id. A server-side connection verifies the authenticated account against membership. Callers can read shared business data, edit leads and tasks, and add or update lead notes. Personal notes, member administration, device keys and workspace configuration are owner-only. Attachment bytes live on individual event rows and are omitted from state and history reads. Large uploads remain subject to hosting request limits. The dashboard still fetches contact and note lists, so very large businesses may need additional pagination.

Postgres serializes mutations inside each workspace. Version checks protect against stale lead edits. Public form submissions are limited to 20 per IP and business per minute, using an atomic Postgres counter. On legacy storage successful submissions persist the counter in the workspace. Production uses the trusted Vercel client IP header. Local Express uses the remote address.

## Verification

Use an isolated test database with no customer records. Set MANGO_TEST_DATABASE_URL to its connection URI and run npm test. The integration test applies 0008, imports synthetic snapshots, tests concurrent writes, cross-workspace access, membership removal, duplicate calls, device tokens, attachments, batch operations and public limits. CI provisions a disposable PostgreSQL service. Run npm run build before node tests/calls.mjs for the phone and tablet browser flow.

For multiple production names, configure MANGO_PUBLIC_HOSTS as a comma-separated list of verified hostnames, without schemes. Otherwise the deployment uses site.json. Register each HTTPS /auth/callback URL in Supabase. Login on a known alias returns to the same host to preserve the PKCE cookie.
