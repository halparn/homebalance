# Decisions

- Use a mobile-first PWA to avoid store distribution.
- Support Turkish and English with a per-device language preference. Keep code, documentation and agent instructions in English.
- Use Next.js, Vercel and Supabase in production to avoid managing a server or persistent disk. Keep React components and financial calculations shared with the local Vite and SQLite build.
- Use Supabase Auth and two explicit member UUIDs in production. Keep local access keys separate.
- Use in-app reminders and confirmation for recurring bills. No background worker, push subscription, analytics tracker or paid service is needed.
- Keep money and labor independent. Store money in kuruş and labor in active minutes with quarter-step multipliers.
