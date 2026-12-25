# Server-side NIK encryption

The resident create endpoint accepts a 16-digit NIK and encrypts it before persistence with AES-256-GCM. The database stores a masked value for routine list views and an authenticated ciphertext envelope (version, IV, authentication tag, ciphertext). The API never returns plaintext or ciphertext.

## Configure the key

1. Generate 32 cryptographically random bytes and encode them as base64.
2. Add the value as the server-only Vercel environment variable NIK_ENCRYPTION_KEY for Production and Preview.
3. Keep a separately secured offline backup of the key. Losing it makes existing NIK ciphertext unrecoverable.
4. Never use the same key across unrelated environments. Rotate keys through a planned re-encryption migration; do not simply replace the key.

The resident write endpoint also requires the existing server-only SUPABASE_SERVICE_ROLE_KEY so it can write the ciphertext column, which is intentionally unavailable through the authenticated Data API. The route checks the signed-in user's village role and validates the territory against that village before using the privileged client.

## Important launch controls

- Do not collect real NIK values until NIK_ENCRYPTION_KEY is configured in the deployment.
- Restrict access to Vercel project environment variables.
- Production decryption is intentionally not exposed by the resident list API. Any future reveal/export workflow must add a narrowly scoped authorization check, purpose logging, rate limiting, and explicit audit records.
- Add key rotation, backup/restore drills, retention/deletion procedures, and security review before broad production rollout.
