# SatuDesa — Architecture baseline

## Product model
SatuDesa is a multi-tenant platform. One deployment serves multiple villages. A village is the tenant boundary; every village-owned business record must carry a non-null `village_id`.

## Application surfaces
- Public village website: published profile, announcements, news, public statistics.
- Government workspace: operational dashboard and role-scoped modules.
- Citizen portal: personal service requests, tracking, complaints, and approved documents.

## P0 identity and authorization
- Supabase Auth is the identity provider.
- `profiles` contains display/contact information only.
- `village_memberships` assigns a user to a village and role; one user may belong to multiple villages.
- Platform administrators are provisioned in `platform_admins` through a trusted process.
- Never use user-editable `user_metadata` for authorization.
- Enforce access in backend code and PostgreSQL RLS, not only in navigation.

## Central Google Drive
Google Drive stores document bytes in a centrally managed Shared Drive/folder structure. Supabase stores metadata, tenant ownership, category, Drive file ID, version, checksum, and retention state. Browser clients never receive Google credentials. Downloads pass through an authorization check.

Suggested folder convention: `SatuDesa/{village_id}/{module}/{yyyy}/{document_id}`.

## API
- Versioned REST endpoints under `/api/v1`.
- OpenAPI 3.1 contract generated from the same Zod schemas used for request validation.
- Scalar or Swagger UI at `/api/docs`.
- Public APIs expose only explicitly approved fields.
- Administrative APIs verify session, membership, role, tenant, and resource ownership.

## Planned modules
Residents and families; territorial units; correspondence and approvals; village finance and budgets; assets; complaints; announcements; public information; document archive; notifications; audit and reporting.

## Security baseline
- RLS on every table in exposed schemas.
- No service/secret keys in browser bundles.
- No public Drive links for personal or administrative records.
- Audit sensitive reads/exports and privileged mutations.
- Define retention, backup, incident response, and access reviews before production.
