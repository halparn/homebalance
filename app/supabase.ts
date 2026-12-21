import { taskPush } from "./push";
import { createClient } from "@supabase/supabase-js";
import { initial, validate } from "../src/model.js";
type RecordRow = { receipt?: string; receiptRef?: string };
type State = { rows: RecordRow[] };
type Update = { state: State; version: number };
function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function encode(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
export function connect(url: string, key: string) {
  const db = createClient(url, key, { auth: { detectSessionInUrl: false } });
  const push = taskPush(db, url);
  const bucket = db.storage.from("household-receipts");
  let who: number | undefined;
  let files = new Set<string>();
  function refs(s: State) {
    return new Set(s.rows.flatMap((r) => (r.receiptRef ? [r.receiptRef] : [])));
  }
  async function getFile(ref: string) {
    const { data, error } = await bucket.download(ref);
    if (error) throw error;
    return data;
  }
  async function membership() {
    const { data, error } = await db
      .from("household_members")
      .select("slot")
      .maybeSingle();
    if (error) throw error;
    return data?.slot;
  }
  async function read(version?: number) {
    const {
      data: { session },
    } = await db.auth.getSession();
    if (!session) return new Response(null, { status: 401 });
    if (who === undefined || version === undefined) who = await membership();
    if (who === undefined) return new Response(null, { status: 401 });
    let query = db.from("household").select("version,state").eq("id", 1);
    if (version !== undefined) query = query.neq("version", version);
    const { data, error } = await query.maybeSingle();
    if (error) throw error;
    if (!data) {
      if (version === undefined || (await membership()) === undefined)
        return new Response(null, { status: 401 });
      return new Response(null, { status: 304 });
    }
    const state = data.state ?? initial();
    validate(state);
    files = refs(state);
    return Response.json({ who, state, version: data.version });
  }
  async function write({ state: source, version }: Update) {
    const state = structuredClone(source);
    try {
      validate(state);
    } catch {
      return new Response(null, { status: 400 });
    }
    for (const row of state.rows) {
      if (row.receipt) {
        const blob = await (await fetch(row.receipt)).blob();
        const hash = await crypto.subtle.digest(
          "SHA-256",
          await blob.arrayBuffer(),
        );
        const ref = Array.from(new Uint8Array(hash), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("");
        const { error } = await bucket.upload(ref, blob, {
          contentType: blob.type,
          upsert: false,
        });
        if (error) {
          const { data } = await bucket.exists(ref);
          if (!data) throw error;
        }
        row.receiptRef = ref;
        delete row.receipt;
      } else if (row.receiptRef && !files.has(row.receiptRef))
        return new Response(null, { status: 400 });
    }
    const { data, error } = await db
      .from("household")
      .update({ state, version: version + 1 })
      .eq("id", 1)
      .eq("version", version)
      .select("version")
      .maybeSingle();
    if (error?.code === "42501") return new Response(null, { status: 403 });
    if (error) throw error;
    if (!data) return new Response(null, { status: 409 });
    const next = refs(state),
      removed = [...files].filter((f) => !next.has(f));
    files = next;
    if (removed.length) void bucket.remove(removed);
    return Response.json({ version: data.version, state });
  }
  return {
    push,
    read,
    write,
    async login(email: string, password: string) {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) return new Response(null, { status: 401 });
      who = await membership();
      if (who === undefined) {
        await db.auth.signOut({ scope: "local" });
        return new Response(null, { status: 403 });
      }
      return new Response();
    },
    async logout() {
      await push.disable().catch(() => {});
      const { error } = await db.auth.signOut({ scope: "local" });
      if (error) throw error;
      who = undefined;
      files.clear();
      return new Response();
    },
    async receipt(ref: string) {
      const blob = await getFile(ref);
      download(blob, "fis." + blob.type.split("/")[1]);
    },
    async backup(source: State) {
      const state = structuredClone(source);
      for (const row of state.rows)
        if (row.receiptRef) {
          row.receipt = await encode(await getFile(row.receiptRef));
          delete row.receiptRef;
        }
      download(
        new Blob([JSON.stringify(state)], { type: "application/json" }),
        "household-backup.json",
      );
    },
  };
}
