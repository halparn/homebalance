import React, { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { tr, language } from "./locale";

export function PushSettings({ push }) {
  const supported =
    "serviceWorker" in navigator &&
    "Notification" in window &&
    "PushManager" in window;
  const [on, setOn] = useState(false),
    [busy, setBusy] = useState(supported),
    [error, setError] = useState("");
  useEffect(() => {
    if (!supported) return;
    let active = true;
    push
      .enabled()
      .then((value) => {
        if (active) setOn(value);
      })
      .catch(() => {
        if (active) setError("Bildirim ayarı okunamadı.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [push, supported]);
  async function toggle() {
    setBusy(true);
    setError("");
    try {
      if (on) {
        await push.disable();
        setOn(false);
      } else if (await push.enable(language)) setOn(true);
      else setError("Bildirim izni verilmedi. Cihaz ayarlarını kontrol edin.");
    } catch {
      setError("Bildirim ayarı kaydedilemedi. Tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <article>
      <h2>
        <Bell />
        {tr("Görev bildirimleri")}
      </h2>
      <small>
        {tr(
          "Sana görev atandığında bu cihazda bildirim al. iPhone’da uygulamayı ana ekrandan aç.",
        )}
      </small>
      {supported ? (
        <button
          disabled={busy}
          className={on ? "active" : "primary"}
          onClick={toggle}
        >
          {on ? tr("Bildirimleri kapat") : tr("Bildirimleri aç")}
        </button>
      ) : (
        <small>{tr("Bu tarayıcıda bildirimler kullanılamıyor.")}</small>
      )}
      {error && <small role="status">{tr(error)}</small>}
    </article>
  );
}
