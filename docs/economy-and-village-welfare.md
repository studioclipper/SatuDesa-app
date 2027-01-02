# Ekonomi dan Kesejahteraan Desa
Modul terintegrasi untuk UMKM, marketplace, BUMDes, program kesejahteraan, potensi ekonomi, pemberdayaan, dan lowongan kerja.

## Routes
- UI: /ekonomi-desa
- API: /api/v1/economy?module=businesses|products|bumdes|welfare|beneficiaries|potentials|empowerment|jobs
- Summary: GET /api/v1/economy

## Data and access
All records are tenant-scoped by village_id and protected by PostgreSQL RLS. Citizen access is read-only and limited to published products, job posts, and economic potentials. Welfare beneficiary records are never exposed to citizen roles. Resident and family references use the existing resident registries; no duplicate identity store is introduced.

## Operational notes
- Marketplace is a catalogue; buyers contact sellers directly. No payment processing is claimed.
- BUMDes financial indicators are kept separate from APBDes/village finance transactions.
- Assistance eligibility and final distribution remain subject to official program verification.
- Apply the migration through the reviewed Supabase migration workflow; do not run it manually in production.
