# Google Drive setup
Use a Google Workspace Shared Drive owned by the platform. File bytes are uploaded by server code; Supabase stores metadata and Drive file IDs. Never expose refresh tokens or client secrets to browsers.

Configure server-only environment variables: GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET, GOOGLE_DRIVE_REFRESH_TOKEN and GOOGLE_DRIVE_ROOT_FOLDER_ID. Enable Google Drive API in Google Cloud, create an OAuth client, grant the backend identity access to the Shared Drive, obtain an offline refresh token with Drive file permissions, and set these secrets in the deployment environment. Initial upload limit is 15 MB.

A production launch must additionally add malware scanning, authorized download proxy, retention controls, backup policy and operational monitoring.