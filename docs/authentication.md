# SatuDesa registration and sign-in

## Registration

The public registration form collects full name, 16-digit NIK, email, mobile number, and address. It does not ask for a password at registration. The server generates a one-time random temporary password, stores the NIK as AES-256-GCM ciphertext, and stores a separate HMAC-SHA256 lookup digest. The digest is keyed with the same server-only NIK key using a domain-separated input and is used only to resolve NIK to the verified Auth user.

For the current development flow, registration does not send an email or SMS OTP. The server creates the Auth user as email-confirmed, establishes a server-side Supabase session using a random temporary password, and immediately redirects the user to `/auth/set-password` to choose a password. The temporary password is never sent to the browser. Add a verification step before enabling public production registration. New accounts do not receive a village role automatically; a trusted administrator must verify identity and assign a village membership.

## Login

1. User submits NIK and password.
2. The server resolves the account by the keyed NIK digest and verifies the password against Supabase Auth without persisting that temporary password-verification session.
3. Supabase Auth sends a sign-in email OTP.
4. User submits the six-digit code. The server calls `verifyOtp` and only then establishes the browser session.
5. A user with no active village membership is directed to `/pending-access`.

The API uses generic credential errors to avoid confirming whether a NIK exists. Supabase Auth rate limits OTP requests and verification attempts; configure additional edge rate limiting before large public launches.

## Email delivery with Resend

Configure Resend as Supabase Auth custom SMTP using the steps in [docs/resend-setup.md](./resend-setup.md). This keeps OTP generation and verification inside Supabase Auth while Resend delivers transactional email. The existing login OTP endpoint already uses Supabase's email OTP flow. Registration email confirmation remains deferred until a dedicated signup OTP flow is implemented.

## Supabase Auth email templates

In Supabase Dashboard → Authentication → Email Templates, configure the **Magic Link** template to show the one-time code using `{{ .Token }}` rather than relying only on `{{ .ConfirmationURL }}`. The login UI expects a six-digit email OTP and verifies it with `verifyOtp({ type: "email" })`.

Email confirmation is temporarily bypassed for registration because registration OTP is deferred. The login email OTP remains a separate sign-in security step. Configure the Site URL to the production app origin and allow the exact callback URL:

- `https://satudesa.vercel.app`
- `https://satudesa.vercel.app/auth/callback`

Add the matching preview callback URL patterns only if preview authentication is intentionally enabled. Set `NEXT_PUBLIC_APP_URL` to the production origin in Vercel.

## Required server-only environment variables

- `NIK_ENCRYPTION_KEY`: base64 encoding of 32 cryptographically random bytes. Back it up securely; losing it makes stored NIK ciphertext and lookup digests unusable.
- `SUPABASE_SERVICE_ROLE_KEY`: existing server-only service role key; never expose it to browser code.

Do not collect real NIK values until the encryption key is configured in both the deployment and local environment. Never reuse the same encryption key between environments.
