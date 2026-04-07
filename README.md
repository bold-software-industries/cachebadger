<div align="center">
  <img src="admin/public/android-chrome-512x512.png" alt="CacheBadger Logo" width="300">
</div>

# CacheBadger

A shared, secure, context-efficient data exchange layer for MCP server ecosystems.

CacheBadger gives multiple Claude agents a common place to read and write structured records, coordinated by a `mstore://` URI scheme, with optional encryption, TTL expiry, real-time change subscriptions, and a built-in admin UI.

## Quick Start

```bash
# Minimal deployment (SQLite + local filesystem)
docker compose up
```

Service starts on `http://localhost:5050`. No auth required in the default config.

## URI Scheme

All records are addressed with `mstore://` URIs:

```
mstore://<user>/<namespace>/<path...>
```

- `user` — owner; use `shared` for cross-agent data
- `namespace` — logical grouping (e.g. `tasks`, `results`, `context`)
- `path` — arbitrary depth hierarchy

Examples:

```
mstore://agent-1/tasks/pending/item-42
mstore://shared/results/run-2026-04-07
mstore://agent-2/context/session
```

## REST API

| Method   | Path                                                      | Description                  |
| -------- | --------------------------------------------------------- | ---------------------------- |
| `PUT`    | `/records/<user>/<namespace>/...`                         | Create or update a record    |
| `GET`    | `/records/<user>/<namespace>/...`                         | Read a record                |
| `GET`    | `/records/<user>/<namespace>/...?prefix=true`             | List records by prefix       |
| `GET`    | `/records/<user>/<namespace>/...?prefix=true&since=<iso>` | List changes since timestamp |
| `DELETE` | `/records/<user>/<namespace>/...`                         | Delete a record              |
| `GET`    | `/subscribe?path=<pattern>`                               | SSE stream of changes        |
| `GET`    | `/health`                                                 | Health check                 |

**PUT body:**

```json
{
  "content": { "key": "value" },
  "metadata": {
    "type": "task",
    "content_summary": "pending work item",
    "ttl": 3600
  }
}
```

## MCP Tools

CacheBadger exposes four tools via the MCP server interface:

| Tool           | Arguments                                           |
| -------------- | --------------------------------------------------- |
| `store_put`    | `uri`, `content`, `type`, `content_summary`, `ttl?` |
| `store_get`    | `uri`                                               |
| `store_list`   | `path_prefix`, `since?`                             |
| `store_delete` | `uri`                                               |

## Configuration

All config is via environment variables.

| Variable                  | Default               | Description                                                   |
| ------------------------- | --------------------- | ------------------------------------------------------------- |
| `PORT`                    | `5050`                | HTTP port                                                     |
| `DB_BACKEND`              | `sqlite`              | `sqlite` or `postgres`                                        |
| `DATABASE_URL`            | `file:/data/store.db` | SQLite path or Postgres URL                                   |
| `AUTH_MODE`               | `none`                | `none`, `token`, or `oauth2`                                  |
| `TOKEN_MAP`               | —                     | `token:userId,token2:user2` (token auth)                      |
| `OAUTH2_ISSUER`           | —                     | OIDC issuer URL                                               |
| `OAUTH2_AUDIENCE`         | —                     | JWT audience                                                  |
| `BLOB_STORAGE`            | `local`               | `local` or `s3`                                               |
| `BLOB_STORAGE_PATH`       | `/data/blobs`         | Local blob directory                                          |
| `BLOB_STORAGE_ENDPOINT`   | —                     | S3-compatible endpoint URL                                    |
| `BLOB_STORAGE_BUCKET`     | —                     | S3 bucket name                                                |
| `BLOB_STORAGE_ACCESS_KEY` | —                     | S3 access key                                                 |
| `BLOB_STORAGE_SECRET_KEY` | —                     | S3 secret key                                                 |
| `ENCRYPTION_KEY`          | —                     | Base64-encoded 32-byte key for AES-256-GCM at-rest encryption |
| `MAX_RECORD_SIZE`         | `10MB`                | Max JSON record size (e.g. `5MB`, `1GB`)                      |
| `MAX_BLOB_SIZE`           | `5GB`                 | Max blob size                                                 |
| `DEFAULT_RECORD_TTL`      | —                     | Default TTL in seconds                                        |
| `TTL_CLEANUP_INTERVAL`    | `60`                  | TTL cleanup interval in seconds                               |
| `RATE_LIMIT_WINDOW_MS`    | `60000`               | Rate limit window in milliseconds                             |
| `RATE_LIMIT_MAX`          | `500`                 | Max requests per IP per window (0 = disabled)                 |

## Deployment Options

### SQLite (default)

```bash
docker compose up
```

### Postgres + S3 + Token Auth

```bash
docker compose -f docker-compose.prod.yml up
```

Includes Postgres, MinIO (S3-compatible), and token-based auth with a demo `tok-admin` token.

### Generating an Encryption Key

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Set the output as `ENCRYPTION_KEY`. All record content is encrypted at rest with AES-256-GCM.

## Real-Time Subscriptions

Connect to the SSE endpoint to receive change events:

```bash
curl -N "http://localhost:5050/subscribe?path=shared/results/*"
```

Pattern syntax:

- `shared/results/*` — all records under this prefix
- `agent-1/tasks/item-42` — exact URI match

Events are emitted as `data: {...}\n\n` with `action` (`put` or `delete`), `uri`, and `updated_at`.

## Auth Modes

**`none` (default):** All requests run as the `default` user. Suitable for single-agent or trusted-network use.

**`token`:** Pass `Authorization: Bearer <token>` header. Tokens map to user IDs via `TOKEN_MAP`.

**`oauth2`:** Validate JWTs from an OIDC provider. Set `OAUTH2_ISSUER` and optionally `OAUTH2_AUDIENCE`. The `sub` claim becomes the user ID.

**Access rules:** A user may read/write records where the URI user segment matches their own user ID, or equals `shared`.

## Admin UI

The web UI is served at `http://localhost:5050/admin/` and provides:

- **Tree Browser** — hierarchical record explorer
- **Record Inspector** — view and edit record content and metadata
- **Record Editor** — create and update records
- **Live Feed** — real-time stream of change events
- **Subscription Viewer** — active subscription monitor

## Development

All development runs inside Docker — no local npm required.

```bash
# Run tests
docker compose -f docker-compose.dev.yml run --rm dev npx vitest run

# Watch mode
docker compose -f docker-compose.dev.yml run --rm dev npx vitest

# Type check
docker compose -f docker-compose.dev.yml run --rm dev npx tsc --noEmit
```

## Open Code Improvement

### Important (7)

4. TOCTOU race in deleteExpired (SELECT then DELETE not atomic)
5. Expired record blob refs are orphaned (never cleaned up)
6. maxBlobSizeBytes config is defined but never enforced
7. Express body parser hard-coded to 50MB vs 10MB maxRecordSizeBytes
8. MCP server has tool functions but no JSON-RPC transport
9. Graceful shutdown doesn't close the HTTP server
10. Postgres JSONB column receives pre-serialized strings (fragile)

### Minor (9)

11-19: No-op regex replace, duplicate test config, missing CORS, loose encryption key validation, admin TreeBrowser empty prefix, no rate limiting, no package-lock.json,
import.meta.dirname compat note, no SSE initial event
