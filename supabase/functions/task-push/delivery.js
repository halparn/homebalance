// Only browser push services may receive outgoing requests.
export function allowedEndpoint(endpoint) {
  const url = new URL(endpoint);
  return (
    url.protocol === "https:" &&
    !url.port &&
    !url.username &&
    !url.password &&
    ([
      "fcm.googleapis.com",
      "web.push.apple.com",
      "updates.push.services.mozilla.com",
    ].includes(url.hostname) ||
      url.hostname.endsWith(".notify.windows.com") ||
      url.hostname.endsWith(".push.apple.com"))
  );
}

export async function deliver(
  event,
  device,
  vapidDetails,
  webpush,
  send = fetch,
) {
  if (!allowedEndpoint(device.endpoint))
    throw Error("Unsupported push service");
  const request = webpush.generateRequestDetails(
    {
      endpoint: device.endpoint,
      keys: { auth: device.auth, p256dh: device.p256dh },
    },
    JSON.stringify({
      task: event.kind && event.kind !== "assigned" ? undefined : event.task_id,
      lang: device.lang,
      kind: event.kind,
      details: event.details,
      id: event.id,
    }),
    { vapidDetails, TTL: 3600 },
  );
  const response = await send(request.endpoint, {
    method: "POST",
    headers: request.headers,
    body: request.body,
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if ([404, 410].includes(response.status)) return "expired";
  if (!response.ok) throw Error("Delivery failed");
  return "sent";
}
