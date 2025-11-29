# Music Streaming Prototype (Spotify-like)

This is a learning prototype for a Spotify-style web app using Dropbox (or Google Drive) as the storage backend for audio files. Not production ready.

## Features (Planned)
- Google Drive integration (list and stream audio files)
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
| Storage | Dropbox API (current) with rich metadata support or Google Drive |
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
# Dropbox (current)
DROPBOX_ACCESS_TOKEN=your_long_lived_access_token # must include files.metadata.read & files.content.read scopes
DROPBOX_FOLDER=/music
DROPBOX_APP_KEY=your_app_key
DROPBOX_APP_SECRET=your_app_secret
DROPBOX_REDIRECT_URI=http://localhost:4000/api/auth/dropbox/callback
# Optional: surface playlist/track metadata and artwork pulled from custom property templates
DROPBOX_PROPERTY_TEMPLATE_IDS=ptid:sample-template-id,ptid:another-template
# Optional: override where listener profiles are stored (defaults to server/data/users.json)
USER_STORE_PATH=./server/data/users.json
```

## Storage Integration Outline
Dropbox:
- Use a long‑lived access token for a test account; list files from a folder (e.g., /music).
- Stream via server proxy to support Range (seek); server forwards Range to Dropbox content endpoint and pipes.

Google Drive (alternative):
- OAuth2 per user; list files by mimeType.
- Stream via drive.files.get with Range forwarding and piping.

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
