# Pelayanan Masyarakat Digital

The module at `/pelayanan-digital` extends the existing `service_requests` workflow. It does not create a second service-request system.

## Included
- Citizen and staff request tracking with tenant-scoped event history.
- Random, non-guessable QR verification tokens. Only SHA-256 token hashes are stored; the public verification RPC returns limited document metadata and validity status.
- Pickup scheduling, delivery task creation, private digital letter delivery/download, and citizen satisfaction surveys.
- Service findings with reporter ownership and staff review visibility.
- Portal links for citizens and staff.
- Payment and electronic-signature lifecycle records with explicit provider configuration states.

## External provider activation required
Payment and legally valid electronic signatures are not simulated. The UI reports them as not configured until a provider integration is implemented and credentials are provisioned.

Before enabling online payment:
1. Select an approved payment gateway and create a merchant account.
2. Add server-only credentials in Vercel environment variables.
3. Implement provider-specific payment intent creation and signed webhook verification.
4. Verify amount, currency, order reference, replay protection, idempotency, and reconciliation before changing a payment to `paid`.
5. Do not collect or invent service fees. Fees must come from the approved service catalogue and applicable local rules.

Before enabling electronic signatures:
1. Select an authorized Indonesian PSrE / certified electronic signature provider appropriate for the document class (for example, the government BSrE route where eligible).
2. Complete institutional onboarding, signer authorization, certificate, and callback setup.
3. Implement provider request signing, callback signature verification, document hash binding, revocation checks, and immutable evidence/audit retention.
4. Never treat a drawn signature image or a QR token alone as a legally valid certified electronic signature.

## Database deployment
Migrations: `20270102150000_digital_public_service_workflow.sql`, `20270102153000_service_digital_delivery.sql`, and `20270102160000_service_center_tenant_guards.sql`, and `20270102170000_service_tracking_initial_event.sql`.

Review the migration against the target Supabase project, take a backup, and apply through the project's protected migration workflow. Do not apply it directly to production without review. The migration adds RLS-protected tables and a limited public verification RPC.

## Verification
- `npm run lint`
- `npm run typecheck`
- `npm run build`
- Test all eight roles and cross-village isolation.
- Test QR invalid, valid, and revoked tokens.
- Test pickup ownership, private digital delivery downloads, duplicate surveys, and service finding visibility.
- Test payment and PSrE callbacks only after real credentials are configured.
