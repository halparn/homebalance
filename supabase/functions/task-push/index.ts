import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { deliver } from "./delivery.js";

const env = (name: string) => Deno.env.get(name);
const url = env("SUPABASE_URL")!;
const db = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
async function config() {
  const { data, error } = await db.rpc("task_push_config");
  if (error) throw error;
  if (data) return data;
  const created = await db.rpc("task_push_config", {
    candidate: {
      url: url + "/functions/v1/task-push",
      vapid: {
        ...webpush.generateVAPIDKeys(),
        subject: "https://github.com/halparn/homebalance",
      },
    },
  });
  if (created.error) throw created.error;
  return created.data;
}

Deno.serve(async (req) => {
  try {
    if (req.method !== "GET" && !req.headers.has("x-push-secret"))
      return new Response(null, { status: 403 });
    const { vapid: vapidDetails, secret } = await config();
    if (req.method === "GET")
      return Response.json(
        { key: vapidDetails.publicKey },
        {
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "no-store",
          },
        },
      );

    if (
      req.method !== "POST" ||
      !secret ||
      req.headers.get("x-push-secret") !== secret
    )
      return new Response(null, { status: 403 });
    const { record } = await req.json();
    if (!record?.id || !Object.values(vapidDetails).every(Boolean))
      throw Error();
    // Atomically consume only the server-generated event, even on webhook replay.
    const { data: event, error } = await db
      .from("task_push_events")
      .delete()
      .eq("id", record.id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (event && Date.now() - Date.parse(event.created_at) < 3600000) {
      const { data: device, error: lookup } = await db
        .from("push_devices")
        .select()
        .eq("id", event.device_id)
        .maybeSingle();
      if (lookup) throw lookup;
      if (
        device &&
        (await deliver(event, device, vapidDetails, webpush)) === "expired"
      ) {
        const { error: cleanup } = await db
          .from("push_devices")
          .delete()
          .eq("id", device.id);
        if (cleanup) throw cleanup;
      }
    }
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 502 });
  }
});
