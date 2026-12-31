# Resend email delivery for SatuDesa

SatuDesa uses Supabase Auth for account credentials, OTP issuance/verification, recovery tokens, and session cookies. Resend is the SMTP delivery provider; the application must never generate, store, or verify a second OTP independently.

## Resend domain

Use the existing Resend domain `sedesa.web.id` (region `ap-northeast-1`). DKIM and both sending SPF CNAME records are verified. The domain is currently **partially verified** because its receiving MX record is pending. Sending is enabled, so transactional outbound email can be used while receiving is completed separately.

Recommended sender:
- From name: `SatuDesa`
- From address: `SatuDesa <auth@sedesa.web.id>`
- SMTP host: `smtp.resend.com`
- SMTP port: `465` (SSL) or `587` (STARTTLS)
- SMTP username: `resend`
- SMTP password: the domain-scoped Resend sending API key (store only in Supabase SMTP settings)

## Configure hosted Supabase

In Supabase Dashboard → Project → Authentication → SMTP Settings:

1. Enable **Custom SMTP**.
2. Set host to `smtp.resend.com`, port to `465` (or `587`), username to `resend`, and password to the Resend API key.
3. Set sender email to `auth@sedesa.web.id` and sender name to `SatuDesa`.
4. Save and use the Auth email template editor to configure the templates below.
5. Keep the API key in Supabase's SMTP password field only. Do not add it to `NEXT_PUBLIC_*`, source control, or client-side code.

## Auth templates

The current login API resolves NIK to the Auth email, verifies the password, and then relies on Supabase Auth to issue an email OTP. The verification API validates that OTP with `verifyOtp({ type: "email" })` and only then creates the browser session. Therefore the **Magic Link** template must visibly render `{{ .Token }}` (six-digit code); do not replace the code with only a confirmation URL.

Suggested subject: `Kode OTP masuk SatuDesa`.

Suggested HTML body (adapt in Supabase's template editor):

```html
<h2>Verifikasi masuk SatuDesa</h2>
<p>Gunakan kode OTP berikut untuk menyelesaikan proses masuk:</p>
<p style="font-size:32px;font-weight:700;letter-spacing:8px">{{ .Token }}</p>
<p>Kode berlaku sesuai masa kedaluwarsa OTP yang dikonfigurasi di Supabase.</p>
<p>Jika Anda tidak meminta kode ini, abaikan email ini dan jangan bagikan kode kepada siapa pun.</p>
```

Also customize the **Reset Password** template using `{{ .ConfirmationURL }}` and a clear HTTPS action link. Set the Auth OTP expiry to a short interval (recommended 5–10 minutes) and configure Supabase Auth rate limits appropriate for the deployment.

## Application flow

- Login: NIK + password → Supabase issues email OTP → user submits six digits → Supabase verifies OTP → session is created.
- Password recovery: Supabase sends its password recovery email through the same SMTP connection and redirects to `/auth/callback?next=/reset-password`.
- Registration: the current registration implementation still creates an email-confirmed account and immediately establishes a session to set the password. Registration email verification is **not yet enabled** by this SMTP configuration. Do not describe registration as email-verified until a dedicated signup OTP step is implemented and tested.
- Account emails and OTP delivery are transactional. Do not use marketing/broadcast endpoints for authentication codes.

## Verification checklist

1. Confirm SMTP settings save successfully in Supabase.
2. Test a real login and confirm the email arrives from `auth@sedesa.web.id`.
3. Verify a correct OTP, an incorrect OTP, an expired OTP, and repeated attempts.
4. Test password recovery and the callback to `/reset-password`.
5. Check Resend email logs for accepted/delivered/bounced events.
6. Complete the pending MX record only if inbound email receiving is needed; it is not required for outbound OTP delivery.
