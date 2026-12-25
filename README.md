# SatuDesa

Platform digital pemerintahan desa multi-tenant untuk administrasi, pelayanan masyarakat, dan tata kelola desa.

## Stack
- Next.js 16 App Router + TypeScript
- Supabase PostgreSQL + Auth + Row Level Security
- Tailwind CSS v4, Radix UI primitives, Framer Motion, Lucide
- Google Drive integration for document file storage
- Vercel deployment

## Authentication
- Email/password registration and login
- Email verification callback
- Forgot-password and reset-password flows
- Account access is granted only after an administrator assigns a village membership and role
- Supported roles: Superadmin Platform, Admin Pemerintah Desa, Kepala Desa, Sekretaris Desa, Operator Desa, Kepala Dusun, Ketua RT/RW, and Masyarakat

## Development
1. Use Node.js 22 LTS and npm.
2. Copy `.env.example` to `.env.local`.
3. Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_APP_URL`.
4. Install dependencies with `npm install`.
5. Start the app with `npm run dev`.

## Quality checks
- `npm run lint`
- `npm run typecheck`
- `npm run build`

## Database development
See [supabase/README.md](supabase/README.md) for local migrations, RLS/pgTAP validation, and the protected production migration workflow.

## Architecture principles
- Every village-owned record is scoped by `village_id`.
- Authorization is enforced server-side and with PostgreSQL RLS.
- Never trust role or tenant identifiers from client-supplied metadata.
- Supabase secret keys and Google credentials are server-only.
- Google Drive stores file bytes; Supabase stores document metadata and Drive file IDs.
- Sensitive administrative actions are written to an audit log.
- NIK ciphertext is not exposed through the authenticated Data API.

## Current implementation status
Authentication and initial multi-role operational workflows are implemented. Production database migration deployment remains gated on connecting the correct SatuDesa Supabase project and reviewing its pending migration plan.
