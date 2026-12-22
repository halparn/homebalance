import type { SupabaseClient } from "@supabase/supabase-js";

const marker = "household.pushDevice";
export function taskPush(db: SupabaseClient, url: string) {
  async function current() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return null;
    const registration = await navigator.serviceWorker.getRegistration("/");
    return await registration?.pushManager.getSubscription();
  }
  async function disable() {
    const id = localStorage.getItem(marker);
    const sub = await current();
    if (sub) await sub.unsubscribe();
    if (id) {
      const { error } = await db.from("push_devices").delete().eq("id", id);
      if (error) throw error;
      localStorage.removeItem(marker);
    }
  }
  return {
    disable,
    async preferences() {
      const { data, error } = await db
        .from("notification_preferences")
        .select("disabled,minimum")
        .maybeSingle();
      if (error) throw error;
      return data ?? { disabled: ["edited", "deleted"], minimum: 0 };
    },
    async savePreferences(disabled: string[], minimum: number) {
      const {
        data: { session },
      } = await db.auth.getSession();
      if (!session) throw Error("Session expired");
      const { error } = await db
        .from("notification_preferences")
        .upsert({ user_id: session.user.id, disabled, minimum });
      if (error) throw error;
    },
    async enabled() {
      const id = localStorage.getItem(marker);
      if (!id || !(await current())) return false;
      const { data, error } = await db
        .from("push_devices")
        .select("id")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
    async enable(lang: string) {
      if ((await Notification.requestPermission()) !== "granted") return false;
      const response = await fetch(url + "/functions/v1/task-push");
      if (!response.ok) throw Error("Push unavailable");
      const { key } = await response.json();
      if (!key) throw Error("Missing VAPID configuration");
      await disable();
      await navigator.serviceWorker.register("/task-worker.js");
      const registration = await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
      try {
        const { data, error } = await db
          .from("push_devices")
          .insert({ endpoint: sub.endpoint, ...sub.toJSON().keys, lang })
          .select("id")
          .single();
        if (error) throw error;
        localStorage.setItem(marker, data.id);
        return true;
      } catch (error) {
        await sub.unsubscribe();
        throw error;
      }
    },
  };
}
