import webpush from "npm:web-push@3.6.7";
import { deliver } from "./delivery.js";

Deno.test(
  "build an encrypted push request without contacting a provider",
  async () => {
    const vapid = {
      subject: "mailto:ops@example.org",
      ...webpush.generateVAPIDKeys(),
    };
    const receiver = webpush.generateVAPIDKeys();
    const result = await deliver(
      { task_id: "example" },
      {
        endpoint: "https://web.push.apple.com/example",
        lang: "tr",
        p256dh: receiver.publicKey,
        auth: "a".repeat(22),
      },
      vapid,
      webpush,
      async (_url, init = {}) => {
        const headers = new Headers(init.headers);
        if (
          !headers.has("authorization") ||
          headers.get("content-encoding") !== "aes128gcm" ||
          !init.body
        )
          throw Error("Missing push headers or body");
        return new Response(null, { status: 201 });
      },
    );
    if (result !== "sent") throw Error("Push failed");
  },
);
