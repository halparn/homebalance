if (
  process.env.VERCEL &&
  (!process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
)
  throw Error("Missing Supabase settings");
if (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
  !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.startsWith(
    "sb_publishable_",
  )
)
  throw Error("Only a publishable Supabase key is allowed");
export default { output: "export", devIndicators: false };
