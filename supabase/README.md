# SatuDesa database workflow

All database changes must be committed as ordered SQL migrations in `supabase/migrations/`.
Do not make production schema changes directly from the Dashboard SQL editor.

## Local validation

Requirements: Docker-compatible runtime and Supabase CLI.

```bash
supabase start
supabase db reset
supabase test db
supabase db lint --local --fail-on error
```

`db reset` recreates the local database and applies every migration from an empty state. Never run it against production data.

## Production migration deployment

The GitHub Actions workflow `.github/workflows/deploy-supabase-migrations.yml` is manual-only and restricted to the `main` branch. Configure a protected GitHub Environment named `production` with required reviewers before enabling it.

Add these repository/environment secrets:

- `SUPABASE_ACCESS_TOKEN`: Supabase personal access token with access only to the SatuDesa project.
- `SUPABASE_PROJECT_REF`: project reference for the SatuDesa Supabase project.
- `SUPABASE_DB_PASSWORD`: database password for that same project.

The deployment workflow links only to the project reference supplied in the environment secrets, displays the migration list, then applies pending migrations. Verify the project reference and review the SQL diff before approving the production environment deployment.

## Security notes

- Never commit database passwords, Supabase access tokens, service-role/secret API keys, or Google Drive credentials.
- The authenticated Data API cannot select `residents.nik_encrypted`. NIK encryption/decryption must be implemented in a trusted server-side layer using a separately managed key before collecting real NIK data.
- Audit triggers store resource identifiers and operation metadata, not row snapshots or personal data.
- Only platform administrators can assign the `village_admin` role.
- Local seed data is disabled until a dedicated synthetic-data seed is added.


## Initial platform administrator bootstrap

There is intentionally no public API that can promote an account to platform administrator. After the first operator has registered and verified their email, a trusted project owner must run this once in the Supabase SQL Editor, replacing the placeholder with the exact verified email:

```sql
insert into public.platform_admins (user_id)
select id
from auth.users
where lower(email) = lower('ADMIN_EMAIL_REPLACE_ME')
  and email_confirmed_at is not null
on conflict (user_id) do nothing;
```

Verify the assignment before allowing the operator to use the platform:

```sql
select u.email, u.email_confirmed_at, pa.created_at
from public.platform_admins pa
join auth.users u on u.id = pa.user_id;
```

Do not grant client-side INSERT, UPDATE, or DELETE privileges on `platform_admins`. Keep this bootstrap limited to the trusted project owner.
