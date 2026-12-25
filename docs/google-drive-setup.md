# Google Drive setup

SatuDesa stores document metadata in Supabase and file bytes in a platform-owned Google Workspace Shared Drive. The application uploads through a server route and downloads through an authenticated server-side proxy; Drive IDs and OAuth tokens are never sent to the browser.

## Required server-only environment variables

- GOOGLE_DRIVE_CLIENT_ID
- GOOGLE_DRIVE_CLIENT_SECRET
- GOOGLE_DRIVE_REFRESH_TOKEN
- GOOGLE_DRIVE_ROOT_FOLDER_ID

Enable Google Drive API in Google Cloud, create an OAuth client, grant the backend identity access to the Shared Drive, obtain an offline refresh token with Drive file permissions, and set these secrets in Vercel Production and Preview. Never expose these variables with a NEXT_PUBLIC_ prefix.

Initial upload and download limit is 15 MB. Files are forced to download as application/octet-stream with nosniff headers. The authenticated download route looks up document metadata through the caller's RLS-scoped Supabase session before fetching bytes from Drive.

## Production launch requirements still outstanding

- Malware scanning/quarantine before making newly uploaded files downloadable.
- Retention and deletion controls, backup/restore policy, and operational monitoring.
- Verify Shared Drive permissions and OAuth refresh-token lifecycle.
- Test upload/download with separate village memberships and confirm cross-village access is denied.
