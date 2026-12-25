# SatuDesa role and access matrix
All users authenticate with Supabase Auth. Users may hold multiple active village memberships and roles. Platform administrators are provisioned separately in platform_admins; user-editable auth metadata is never an authorization source.

| Role | Data scope | Main capabilities |
|---|---|---|
| Superadmin Platform | All tenants | Platform governance, village onboarding, access, audit |
| Admin Pemerintah Desa | Assigned village | Village settings, memberships, territories, operational oversight |
| Kepala Desa | Assigned village | Service approvals, oversight and reports |
| Sekretaris Desa | Assigned village | Correspondence, dispositions, documents and announcements |
| Operator Desa | Assigned village | Resident entry, service processing and document upload |
| Kepala Dusun | Assigned territory | Scoped resident/request monitoring and field reports |
| Ketua RT/RW | Assigned territory | Local verification, referrals and complaints |
| Masyarakat | Own records | Apply for services, track requests, complaints and public notices |

Route redirects are UX only. Server APIs check sessions and PostgreSQL RLS enforces tenant boundaries. Every village record carries village_id. Hamlet and RT/RW roles are constrained by territory_id. Citizen requests and complaints are restricted to the reporter/applicant. Platform admin access comes only from platform_admins.

Production still requires account invitation/approval, village/territory provisioning, key-managed NIK encryption, audit triggers, retention policies, security review and real-account RLS tests.