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
  const db = createClient(url, key, {
    auth: { detectSessionInUrl: true, flowType: "pkce" },
  });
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
    if (who === undefined) return Response.json({ directory: true });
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
    async homes() {
      const { data, error } = await db
        .from("homes")
        .select("id,name,budget")
        .order("name");
      if (error) throw error;
      return data;
    },
    async homeReceipt(home: string, entry: string, file?: File) {
      const receipts = db.storage.from("home-entry-receipts");
      const path = home + "/" + entry;
      if (file) {
        if (file.size > 2000000) throw Error("Attachment exceeds 2 MB");
        const { error } = await receipts.upload(path, file);
        if (error) throw error;
      } else {
        const { data, error } = await receipts.download(path);
        if (error) throw error;
        download(data, "receipt." + data.type.split("/")[1]);
      }
    },
    async homeAction(name: string, args: Record<string, unknown>) {
      const { data, error } = await db.rpc(name, args);
      if (error) throw error;
      return data;
    },
    async homeDetails(id: string) {
      const {
        data: { session },
      } = await db.auth.getSession();
      if (!session) throw Error("Session expired");
      async function records(table: string, order: string) {
        const rows = [];
        for (let offset = 0; ; offset += 500) {
          const { data, error } = await db
            .from(table)
            .select("*")
            .eq("home_id", id)
            .order(order)
            .range(offset, offset + 499);
          if (error) throw error;
          rows.push(...data);
          if (data.length < 500) return rows;
        }
      }
      const [members, entries] = await Promise.all([
        records("home_members", "user_id"),
        records("home_entries", "id"),
      ]);
      return {
        members,
        entries: entries.sort((a, b) => b.date.localeCompare(a.date)),
        me: session.user.id,
      };
    },
    async loginWithGoogle() {
      const { error } = await db.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    },
    async requestAccess(address: string) {
      const { error } = await db.rpc("request_access", { address });
      if (error) throw error;
    },
    async login(email: string, password: string) {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) return new Response(null, { status: 401 });
      who = await membership();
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
