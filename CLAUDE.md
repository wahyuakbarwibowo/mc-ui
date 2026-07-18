# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install
npm start        # node --env-file=.env server.js, reads PORT from .env, serves http://localhost:8787
```

Requires Node 20+ (uses `--env-file`). No build step, no test suite, no linter configured.

## Architecture

Two-file app, no bundler/framework:

- [server.js](server.js) — Express backend. All S3/MinIO calls go through the AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`). `forcePathStyle: true` is required for MinIO compatibility.
- [index.html](index.html) — single-file frontend (HTML/CSS/JS inline, no build step).

Connections (name, endpoint, accessKey, secretKey, region) are stored in `connections.json` (plaintext, gitignored, auto-created on first save). `GET /api/connections` strips `secretKey` before responding — never leak secrets to the UI. A connection is tested (`ListBucketsCommand`) before it's saved or updated.

All bucket/object routes are wrapped by `withConn` (server.js:88), which loads the named connection from `connections.json`, builds an `S3Client`, and centralizes error handling (500 + logged error). Add new S3-backed routes through this wrapper rather than duplicating the try/catch.

Object listing uses `Delimiter: "/"` for folder-style browsing (`CommonPrefixes` = folders) with pagination via `ContinuationToken`/`MaxKeys: 1000`. Downloads go through presigned URLs (1 hour expiry), not proxied through the server. Uploads are buffered in memory via `express.raw` (1 GB limit). Bulk delete chunks keys into batches of 1000 (S3 `DeleteObjects` limit).

Optional HTTP Basic Auth gate (`BASIC_AUTH=user:password` in `.env`) wraps every route via middleware in server.js:30-36.

## Notes

- `.env` (`PORT`, optional `BASIC_AUTH`) and `connections.json` are gitignored — never commit credentials.
- This is a local-use tool; `connections.json` credentials are plaintext by design (see README "Batasan" section).
