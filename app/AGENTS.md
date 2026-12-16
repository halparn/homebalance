# Managed client

[The cloud adapter](supabase.ts) runs in the browser. Keep privileged operations outside this bundle. The public configuration allowlist lives in [next.config.mjs](../next.config.mjs).

- Preserve the shared response contract for session loss (401), unchanged state (304) and write conflicts (409). Check the corresponding handling in [the app](../src/main.jsx).
- Treat storage uploads and versioned writes as separate operations. Preserve existing references on a failed save and distinguish unreferenced uploads from actively shared files.
- For policy changes read [the database rules](../supabase/AGENTS.md). Test the managed client with `npm run test:cloud`. This command replaces the local export with a simulated configuration. Rebuild with the intended settings before any approved release.
