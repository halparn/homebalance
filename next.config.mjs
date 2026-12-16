const publicSettings = new Set([
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
]);
if (
  Object.keys(process.env).some(
    (name) => name.startsWith("NEXT_PUBLIC_") && !publicSettings.has(name),
  )
) {
  throw Error("Unexpected public setting. Keep secrets on the server.");
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (url && !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url)) {
  throw Error(
    "Expected an HTTPS Supabase project URL without credentials or query parameters",
  );
}
if (
  process.env.VERCEL &&
  (!process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
)
  throw Error("Missing Supabase settings");
if (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
  !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  )
)
  throw Error("Only a publishable Supabase key is allowed");
export default { output: "export", devIndicators: false };
