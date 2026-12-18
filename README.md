# CV Monsoon

Resume studio with Qwen-assisted editing, speech transcription, job matching, PDF and Word exports, customer activity history and administrator access controls.

## Deploy on Vercel
Use Node 24, npm ci and npm run build. The function requires a persistent libSQL database. Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN as private runtime settings. First connection initializes tables. A new database does not include previous accounts or resumes.

Set ADMIN_EMAIL and ADMIN_SETUP_HASH (SHA-256 hex of a private random setup code) before provisioning /admin/setup. Set RESUME_VAULT to a securely generated base64-encoded 32-byte key. Keep this key stable and private. Migrating encrypted records requires their original vault key.

Configure Workers AI through /admin/ai. Set SPEECH_MODEL to the supported Workers AI transcription model identifier. Email codes require BREVO_API_KEY and BREVO_SENDER_EMAIL. Never commit credentials. Authenticator is optional customer sign-in, not mandatory two-step verification.

Run node security.test.mjs for isolated account checks. Run npm run dev for the local SQLite demo. Use a separate database for development. Do not store production secrets or account data in deployment archives.
