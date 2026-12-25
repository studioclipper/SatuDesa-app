# SatuDesa

Platform digital pemerintahan desa multi-tenant untuk administrasi, pelayanan masyarakat, dan tata kelola desa.

## Stack
- Next.js 16 App Router + TypeScript
- Supabase PostgreSQL + Auth + Row Level Security
- Tailwind CSS v4
- shadcn/ui conventions + Radix UI primitives
- Framer Motion + Lucide icons
- Google Drive API untuk arsip dokumen terpusat
- REST API dengan kontrak OpenAPI 3.1
- Vercel deployment

## UI routes
- `/` public product landing page
- `/login` authentication UI scaffold (Supabase Auth not connected yet)
- `/dashboard` responsive government workspace preview (illustrative data)

## Development
1. Install Node.js 22 LTS and npm.
2. Copy `.env.example` to `.env.local`.
3. Fill Supabase project URL and publishable key when connecting Supabase.
4. Install dependencies: `npm install`.
5. Start: `npm run dev`.

## Quality checks
- `npm run lint`
- `npm run typecheck`
- `npm run build`

## Architecture principles
- Every village-owned record is scoped by `village_id`.
- Authorization is enforced server-side and with PostgreSQL RLS.
- Never trust role or tenant identifiers from client-supplied metadata.
- Supabase secret keys and Google credentials are server-only.
- Google Drive stores file bytes; Supabase stores metadata and Drive file IDs.
- All sensitive administrative actions must be auditable.

## Current phase
P0 foundation with the first UI system: responsive public site, login visual scaffold, dashboard preview, shadcn-style primitives, and initial database security model. Authentication and dashboard data are not connected to production services yet.
