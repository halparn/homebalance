# Architecture

## Managed release

Next.js exports a client application. The cloud adapter uses Supabase email/password authentication and browser-managed sessions. PostgreSQL row-level policies require a match to one of two immutable household slots. Both users share one versioned document. Conditional updates prevent stale writes. A private Storage bucket serves attachments separately, using content hashes as object keys. Upload and database update are separate operations. Member removal immediately blocks subsequent policy-protected reads and writes. Local-only access keys never authenticate cloud users.

## Local compatibility mode

Vite compiles React, Lucide icons and a local variable font into static files served by Node.js 24. The local server uses built-in HTTP, crypto and SQLite modules. A single process serves a single household. The PWA manifest and icons support home screen installation. No service worker caches private responses.

Two high-entropy keys map to two fixed identities. There is no public signup. The server checks the session and its key fingerprint on every private request. Writes additionally require the configured origin and JSON content type. Production cookies require HTTPS. The server never sends either access key to clients.

The SQLite home row holds versioned JSON. Writes validate the proposed state and use a transaction with a version check. A stale write returns HTTP 409. The client reloads the latest snapshot and asks the user to retry. Visible pages check for changes roughly every ten seconds and on focus. Editing dialogs pause polling. Receipts use a separate content-addressed table in the same transaction. Only the authenticated attachment and backup routes return file contents.

The design trades horizontal scaling for one small deployment. The client and server exchange a whole household snapshot without receipt bodies on each successful mutation. Reports and rewards are computed locally from the shared ledger. The household uses Europe/Istanbul calendar dates.
