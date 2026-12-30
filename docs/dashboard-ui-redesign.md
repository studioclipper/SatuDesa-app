# SatuDesa Dashboard UI Redesign

## Design goals
- A calm, modern civic-service workspace that feels trustworthy and easy to scan.
- Shadcn UI (New York), Tailwind CSS 4, Lucide icons, and the existing Next.js App Router.
- Preserve existing session enforcement, role permissions, Supabase data access, and API contracts.
- Mobile-first responsive layouts; desktop sidebar, compact mobile drawer, keyboard-visible focus, 44px minimum touch targets.
- Use Indonesian labels and realistic empty/loading/error states. Never present sample statistics as live production data.

## Visual system
- Primary: blue 700 (#1D4ED8); accent: teal 600 (#0D9488); canvas: slate 50 (#F8FAFC); surfaces: white; text: slate 900; muted: slate 500; borders: slate 200.
- Dark mode: slate 950 canvas, slate 900 surfaces, slate 800 borders, slate 100 text.
- Typography: Geist/Inter-style sans; page title 24–30px, section title 14–16px, body 13–14px, metadata 11–12px.
- Spacing: 4/8px scale; cards 16–20px padding; 16px radius; restrained shadows.
- Shadcn primitives: Button, Card, Badge, Input, Select, Tabs, Table, Dialog, DropdownMenu, Sheet, Skeleton, Alert, Tooltip, Avatar, Separator.
- Common shell: role-aware sidebar, village/workspace switcher where permitted, global search, notifications, profile menu, breadcrumbs, page title/description, responsive content container.

## Shared page patterns
1. Overview: welcome header, 4 KPI cards, activity trend, task queue, recent activity, quick actions.
2. Data management: title/actions, search, filters, table, pagination, row actions, create/edit dialog, detail drawer.
3. Workflow: status summary, segmented status filters, request list, detail panel, approval/revision/rejection actions with confirmation.
4. Documents: folder/category navigation, search, file list, upload dialog, preview/detail panel.
5. Reports: date range, KPI summary, chart, breakdown table, export action.
6. Settings: tabs for profile, workspace, access, notifications, appearance; destructive actions require confirmation.

## Role and page inventory

### Platform administrator (/platform)
- Ikhtisar platform: active villages, users, memberships, pending onboarding, platform activity, health/status notices.
- Manajemen desa: searchable village directory, status filters, create/edit village dialog, village detail with administrators and activity.
- Pengguna & akses: user directory, role/membership matrix, invitations, deactivate/reactivate confirmation, access detail.
- Audit & keamanan: audit event table, actor/action/resource filters, event detail, security notices.

### Village administrator (/village-admin)
- Ringkasan desa: population, households, pending requests, open complaints, service trend, recent activity.
- Data penduduk: resident directory, NIK/name/territory filters, resident profile, family relationships, create/edit flow.
- Wilayah RT/RW: territory hierarchy, RT/RW directory, head assignments, coverage and detail view.
- Permohonan layanan: request queue, status/priority filters, request detail, assign/process/approve/reject actions according to permissions.
- Dokumen desa: categories/folders, document list, upload, preview and metadata.
- Pengumuman: published/draft list, create/edit/publish flow, audience and publish date.
- Laporan: date filters, population/service/complaint summaries, charts and export.

### Village head (/village-head)
- Ringkasan desa: executive KPIs, decisions awaiting approval, priority complaints, service performance.
- Persetujuan: pending approval queue, request detail, approve/reject/return-for-revision confirmation.
- Layanan masyarakat: service pipeline, aging and status filters, request detail.
- Pengaduan: priority queue, assignment/status, complaint detail and resolution history.
- Laporan: executive summary, service and complaint trends, export.

### Village secretary (/village-secretary)
- Ringkasan administrasi: incoming requests, dispositions due, document workload, recent decisions.
- Persuratan: letter queue, type/status filters, letter detail and processing actions.
- Disposisi: incoming correspondence, disposition form, assignee and due date.
- Arsip dokumen: archive categories, metadata search, preview and upload.
- Pengumuman: draft/published announcements, editor and publish controls.

### Village operator (/operator)
- Ringkasan operator: assigned work, resident data tasks, requests in progress, document workload.
- Data penduduk: searchable resident table and permitted create/edit details.
- Permohonan layanan: request processing queue and request detail.
- Arsip dokumen: upload, metadata, search and preview.

### Hamlet head (/hamlet)
- Ringkasan dusun: territory population, household count, pending local reports, open complaints.
- Data warga: scoped resident directory and resident detail.
- Laporan wilayah: report creation, history, status and detail.
- Pengaduan: create and track scoped complaints.

### RT/RW head (/rt-rw)
- Ringkasan lingkungan: local population, households, requests awaiting verification, open complaints.
- Data warga: residents in assigned territory only.
- Pengantar & verifikasi: introduction-letter queue, verification detail and submit action.
- Pengaduan: create and track local complaints.

### Citizen (/citizen)
- Beranda: personal service status, quick actions, announcements and recent activity.
- Ajukan layanan: service catalog, requirements, request form and submission confirmation.
- Permohonan saya: personal request timeline, status and detail.
- Pengaduan: complaint form, tracking and conversation/history.
- Informasi desa: published announcements and detail.
- Dokumen saya: personal document list, preview and download where authorized.

## Interaction and state requirements
- Every list page needs loading skeleton, empty state, error/retry state, search/filter state, and pagination where applicable.
- Mutations show pending state, success/error feedback, and confirmation for irreversible actions.
- Search and filters must be keyboard accessible and announced with labels.
- Tables collapse into readable cards on narrow screens; no horizontal overflow at 360px.
- Charts include textual summaries and do not rely on color alone.
- Keep API calls and authorization checks server-enforced; hiding a button is not authorization.
- Do not invent live data or change authentication/OTP behavior as part of this UI work.

## Implementation sequence
1. Build shared shell and reusable Shadcn-based page primitives.
2. Implement platform-admin screens and role-aware navigation.
3. Implement village-admin and village-head operational pages.
4. Implement secretary/operator/hamlet/RT-RW pages.
5. Implement citizen self-service pages.
6. Run lint, typecheck, production build, and verify all role routes and mobile breakpoints.


## Implementation status (PR #16)

The current implementation includes the shared role-aware portal shell, Shadcn Button/Card primitives, responsive navigation, dark mode, searchable/filterable lists, record detail panels, and server-side role checks.

Implemented data workflows:
- Platform: village create/edit/activate/deactivate; membership create and activate/deactivate; audit log.
- Residents and territory units: create, edit, delete (resident deletion restricted to village admins); NIK is encrypted at rest and masked in list responses. Sensitive resident fields are returned only to village admins/operators.
- Service requests: submit, list, approve/reject/return for revision, and processing transitions.
- Complaints: submit, list, review, resolve, and reject.
- Announcements: create, edit, publish, and archive.
- Documents: upload and authorized download.
- Correspondence: incoming/outgoing register, edit, status changes, archive, and delete.
- Dispositions: create against a service request, assign to an active staff member by email, set due date, and update task status. Assigned operators can update their own tasks.
- Territory reports: scoped report submission for hamlet/RT-RW roles and review by village admin/secretary.
- Reports: date range filters, daily activity trend and CSV export.

Database additions are committed as Supabase migrations:
- `20261228100000_correspondence_and_dispositions.sql`
- `20261228100500_dashboard_maintenance_grants.sql`
- `20261228101000_disposition_operator_updates.sql`
- `20261228102000_territory_reports.sql`

The preview database migration workflow is not automatically executed by this PR's CI. The migration validation workflow rebuilds a local Supabase database and runs pgTAP/lint checks. The actual Preview Supabase project must receive these migrations before the new correspondence, disposition, and territory-report endpoints can work there.

Remaining scope outside this dashboard PR:
- Document file preview and folder management (uploads/downloads are supported).
- Resident family relationship screens and bulk import.
- Full service catalog, configurable requirements and request attachments.
- Notification delivery and real-time updates.
- Formal report templates/PDF exports (CSV is supported).
- End-to-end testing with real accounts for all eight roles and a populated Preview database.

## Visual refinement update (28 December 2026)
- Refined the shared role-aware workspace with a civic-modern visual language: restrained forest-green accent, clearer information hierarchy, quieter surfaces, consistent borders/radii, and more legible data rows.
- Applied the same visual tokens to sign-in so authentication and the portal feel like one product.
- Added dark-mode refinements, responsive spacing for narrow screens, keyboard-visible focus, and reduced-motion handling.
- Existing routes, API payloads, role gating, and authentication behavior are unchanged.
- Reference note: the Pinterest short URL supplied for this task could not be opened by the available browser. This implementation is a coherent product-wide refinement based on SatuDesa's civic-service context, not a pixel-accurate recreation of the unseen pin. A screenshot of the pin is still needed for exact visual matching.


## Priority workflow implementation (29 December 2026)

The follow-up dashboard branch adds these workflows on top of the role-aware workspace:

- **Village service catalogue:** village admins can create and edit service definitions with a code, description, requirements (one per line), estimated processing days, fee amount, and active state. Citizens select an active service when submitting a request; the form shows requirements, estimated time, and fee. Existing requests remain compatible because the catalogue reference is nullable.
- **In-app notifications:** request and complaint status changes create a notification for the applicant/reporter. Users can read their own notification inbox and mark one or all items as read. This is an in-app inbox, not SMS/email or real-time push delivery.
- **Resident CSV import:** village admins and operators can import up to 500 residents per batch. CSV headers must include `nik` and `nama_lengkap`; optional columns are `no_kk`, `jenis_kelamin` (L/P or male/female), `tanggal_lahir` (YYYY-MM-DD), `alamat`, and `no_hp`. NIK is encrypted and HMAC-hashed; duplicates within the batch and against records with a stored hash are skipped. Historical resident records created before the hash migration are not automatically backfilled and may need a controlled deduplication pass.
- **Document preview:** authorized users can preview PDF, PNG, JPEG, and WebP files inline. Other file types remain download-only.

### Preview environment prerequisites

Apply migration `20261229120000_service_catalog_notifications.sql` to the Preview Supabase project before testing the new service catalogue or notification endpoints. The resident import endpoint requires `SUPABASE_SERVICE_ROLE_KEY` and `NIK_ENCRYPTION_KEY` in the Preview server environment. Never expose the service-role key in a `NEXT_PUBLIC_*` variable.

The implementation does not merge to `main`. Complete lint, typecheck, build, database migration validation, and role-based end-to-end testing before promoting it.
