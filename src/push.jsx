import React, { useEffect, useState } from "react";
import { cents } from "./model";
import { Field } from "./shared";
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
        {tr("Telefon bildirimleri")}
      </h2>
      <small>
        {tr("Bu cihazda bildirim al. iPhone’da uygulamayı ana ekrandan aç.")}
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
      <Preferences push={push} />
      {error && <small role="status">{tr(error)}</small>}
    </article>
  );
}

const groups = [
  [
    "Görev bildirimleri",
    {
      assigned: "Yeni görev ataması",
      completed: "Atadığım görev tamamlandı",
      morning: "Bugünkü görevler · 09.00",
      evening: "Bitmemiş görevler · 18.00",
      late: "Dünden kalan görevler · 10.00",
    },
  ],
  [
    "Harcama bildirimleri",
    {
      expense: "Ortak harcamalar",
      paid: "Düzenli gider ödemeleri",
      transfer: "Borç ödemeleri",
      edited: "Harcama düzenlemeleri",
      deleted: "Harcama silinmesi",
    },
  ],
  [
    "Bütçe ve hatırlatmalar",
    {
      budget: "Bütçe uyarıları (%80 ve aşım)",
      bill: "Düzenli gider hatırlatması · 09.00",
      summary: "Ay sonu özeti · 20.00",
    },
  ],
];
function Preferences({ push }) {
  const [prefs, setPrefs] = useState(null),
    [message, setMessage] = useState(""),
    [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    push
      .preferences()
      .then((p) => {
        if (active) setPrefs(p);
      })
      .catch(() => {
        if (active) setMessage("Bildirim ayarı okunamadı.");
      });
    return () => {
      active = false;
    };
  }, [push]);
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const minimum = cents(f.get("minimum"));
    if (!Number.isFinite(minimum))
      return setMessage("Geçerli bir tutar girin. Örnek: 125,50");
    const disabled = groups.flatMap(([, items]) =>
      Object.keys(items).filter((key) => !f.has(key)),
    );
    setSaving(true);
    try {
      await push.savePreferences(disabled, minimum);
      setMessage("Bildirim tercihleri kaydedildi.");
    } catch {
      setMessage("Bildirim ayarı kaydedilemedi. Tekrar deneyin.");
    } finally {
      setSaving(false);
    }
  }
  if (!prefs) return <small>{tr(message)}</small>;
  return (
    <details className="push-options">
      <summary>{tr("Bildirim tercihleri")}</summary>
      <form onSubmit={submit} onChange={() => setMessage("")}>
        <small>
          {tr(
            "Tercihler tüm cihazlarında geçerli. Saatler Türkiye saatidir. Tutarlar kilit ekranında görünebilir.",
          )}
        </small>
        {groups.map(([name, items]) => (
          <section key={name}>
            <strong>{tr(name)}</strong>
            {Object.entries(items).map(([key, label]) => (
              <label className="heading" key={key}>
                {tr(label)}
                <input
                  type="checkbox"
                  name={key}
                  defaultChecked={!prefs.disabled.includes(key)}
                />
              </label>
            ))}
            {items.expense && (
              <Field
                label={tr("Bu işlemler için minimum tutar (₺)")}
                name="minimum"
                inputMode="decimal"
                required
                defaultValue={prefs.minimum / 100}
              />
            )}
          </section>
        ))}
        <button className="primary" disabled={saving}>
          {tr("Tercihleri kaydet")}
        </button>
        {message && <small role="status">{tr(message)}</small>}
      </form>
    </details>
  );
}
