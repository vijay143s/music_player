# Music Streaming Prototype (Spotify-like)

This is a learning prototype for a Spotify-style web app that now uses Oracle Cloud Object Storage as the audio backend. Not production ready.

## Features (Planned)
- Oracle Object Storage integration (upload, list, duplicate detection, range streaming)
- Google Drive integration (future experiment)
- User auth (JWT) & playlists (SQLite via Prisma)
- React frontend (library, player, playlists)
- Range-based streaming endpoint

## IMPORTANT LEGAL / LICENSING NOTE
Only stream audio you own rights to. Google Drive + this prototype is **not** a substitute for proper licensing or distribution agreements. Do **not** use for piracy.

## Tech Stack
| Layer | Tech |
|-------|------|
| Frontend | React + Vite + TypeScript |
| Backend | Node.js + Express + TypeScript |
| DB | SQLite (Prisma ORM) |
| Auth | JWT (planned) |
| Storage | Oracle Cloud Object Storage (current) with rich metadata support |
| Profiles | File-backed listener profiles (no login) |

## Getting Started
1. Install dependencies:
   - From project root run: `npm install` (installs root + workspaces)
2. Copy `server/.env.example` to `server/.env` and fill in values.
3. Generate Prisma client (after install): `npm run prisma:generate -w server`
4. Start dev servers: `npm run dev`
   - Backend: http://localhost:4000
   - Frontend: http://localhost:5173 (default Vite port)

## Environment Variables (`server/.env`)
```
PORT=4000
JWT_SECRET=replace_with_strong_secret
# Google (optional)
GOOGLE_CLIENT_ID=your_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_REDIRECT_URI=http://localhost:4000/api/auth/google/callback
GOOGLE_SERVICE_ACCOUNT_KEY_JSON=./service-account.json
# Oracle Cloud Object Storage
OCI_REGION=ap-hyderabad-1
OCI_TENANCY_OCID=ocid1.tenancy.oc1..example
OCI_USER_OCID=ocid1.user.oc1..example
OCI_FINGERPRINT=aa:bb:cc:dd:ee:ff
OCI_PRIVATE_KEY_PATH=./oci_api_key.pem
OCI_BUCKET_NAMESPACE=your_namespace
OCI_BUCKET_NAME=music-library
OCI_OBJECT_PREFIX=music
# Upload behavior tuning
FILE_DUPLICATE_THRESHOLD=0.7
DELETE_PASSWORD=delete143$
# Optional: override where listener profiles are stored (defaults to server/data/users.json)
USER_STORE_PATH=./server/data/users.json
```

## Storage Integration Outline
Oracle Cloud Object Storage (current):
- Uses the official OCI Node SDK with API keys (tenancy, user, fingerprint, private key).
- Audio files are stored under a configurable bucket/prefix; uploads go through the server (Multer + `putObject`).
- Range streaming is supported by proxying `getObject` responses (so the player can seek within tracks).

Legacy Google Drive/Dropbox stubs (unused):
- Left in the repo for future experiments but not wired into the current UI.

## Scripts
| Script | Description |
|--------|-------------|
| `npm run dev` | Concurrently runs server and client dev modes |
| `npm run build` | Builds both workspaces |
| `npm run lint` | Lints TypeScript sources |
| `npm run format` | Formats code with Prettier |
| `npm run test -w server` | Runs Jest tests in server |

## Next Steps
- Implement real Google OAuth2 (auth endpoints)
- Replace streaming stub with actual Drive API pipe + Range handling
- Add playlist CRUD + track ingestion
- Enhance UI (select + play track)

## Disclaimer
Educational example only; security, performance, and scalability concerns are not fully addressed.
