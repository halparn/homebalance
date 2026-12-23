import React, { useCallback, useEffect, useState } from "react";
import {
  House,
  Building2,
  ArrowUpRight,
  ChevronLeft,
  Plus,
  Mail,
} from "lucide-react";
import { tr } from "./locale.js";
import { PushSettings } from "./push";
import { Language, useLanguage } from "./Language";
import { cash, cents, today } from "./model.js";

export default function Homes({ cloud, legacy, back, logout }) {
  const choose = useLanguage();
  const [homes, setHomes] = useState(null),
    [selected, select] = useState(
      () =>
        new URLSearchParams(window.location.hash.slice(1)).get("home") ?? "",
    ),
    [profile, setProfile] = useState(null),
    [revision, reload] = useState(0);
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [action, setAction] = useState(""),
    [kind, setKind] = useState("expense"),
    [custom, setCustom] = useState(false),
    [period, setPeriod] = useState(today().slice(0, 7));
  const fail = useCallback(
    () =>
      setMessage(
        tr("İşlem tamamlanamadı. Erişiminizi kontrol edip tekrar deneyin."),
      ),
    [],
  );
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const list = await cloud.homes();
        if (!active) return;
        setHomes(list);
        if (selected && !list.some((home) => home.id === selected)) {
          select("");
          setProfile(null);
          return;
        }
        if (selected) {
          const next = await cloud.homeDetails(selected);
          if (active) setProfile(next);
        }
      } catch {
        if (active) {
          setProfile(null);
          setHomes([]);
          fail();
        }
      }
    }
    if (location.hash.startsWith("#home="))
      history.replaceState(null, "", location.pathname + location.search);
    load();
    const refresh = () => {
      if (!document.hidden) load();
    };
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [selected, revision, cloud, fail]);
  async function submit(e, fn) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget,
      fields = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      await fn(fields);
      form.reset();
      reload((n) => n + 1);
      setMessage(tr("Kaydedildi."));
    } catch {
      fail();
    } finally {
      setBusy(false);
    }
  }
  function switchHome(id) {
    setProfile(null);
    setMessage("");
    setAction("");
    select(id);
  }
  const manage = (action, h, value, display_name) =>
    cloud.homeAction("manage_home", { action, h, value, display_name });
  const active = profile?.members.filter((m) => m.active) ?? [],
    mine = active.find((m) => m.user_id === profile?.me);
  const names = Object.fromEntries(
    (profile?.members ?? []).map((m) => [m.user_id, m.name]),
  );
  const balance = Object.fromEntries(Object.keys(names).map((id) => [id, 0]));
  for (const row of profile?.entries ?? []) {
    if (row.kind === "task" || row.kind === "bill") continue;
    balance[row.actor] += row.amount;
    if (row.kind === "transfer") balance[row.recipient] -= row.amount;
    else
      for (const [id, share] of Object.entries(row.shares))
        balance[id] -= share;
  }
  const monthRows = (profile?.entries ?? []).filter((r) =>
    r.date.startsWith(period),
  );
  const spent = monthRows.reduce(
    (sum, r) => sum + (r.kind === "expense" ? r.amount : 0),
    0,
  );
  const budget = homes?.find((h) => h.id === selected)?.budget ?? 0;
  return (
    <main className="home-directory">
      <div className="homes-bar">
        <span className="homes-brand">
          <House aria-hidden="true" />
          HomeBalance
        </span>
        <Language onChange={choose} />
      </div>
      <div className="homes-account">
        {legacy && <button onClick={back}>{tr("İlk evime dön")}</button>}
        {logout && <button onClick={logout}>{tr("Çıkış yap")}</button>}
      </div>
      {selected && (
        <button className="homes-back" onClick={() => switchHome("")}>
          <ChevronLeft />
          {tr("Evlerim")}
        </button>
      )}
      <h1>
        {selected ? homes?.find((h) => h.id === selected)?.name : tr("Evlerim")}
      </h1>
      {message && <p role="status">{message}</p>}
      {!selected && (
        <>
          <div className="homes-list">
            {(homes ?? []).map((h, i) => {
              const Icon = i % 2 ? Building2 : House;
              return (
                <button
                  className="home-tile"
                  key={h.id}
                  onClick={() => switchHome(h.id)}
                >
                  <span className="tile-symbol">
                    <Icon />
                  </span>
                  <span className="tile-copy">
                    <strong>{h.name}</strong>
                    {h.budget > 0 && (
                      <small>
                        {tr("Aylık bütçe")} · {cash(h.budget)}
                      </small>
                    )}
                  </span>
                  <ArrowUpRight className="tile-arrow" />
                </button>
              );
            })}
          </div>
          {homes?.length === 0 && !message && (
            <p>{tr("İlk evini oluştur veya bir davetle katıl.")}</p>
          )}
          <div className="homes-actions">
            {["create", "join"].map((v) => (
              <button
                key={v}
                className={v === "create" ? "primary" : "secondary"}
                aria-expanded={action === v}
                onClick={() => setAction(action === v ? "" : v)}
              >
                {v === "create" ? <Plus /> : <Mail />}
                {tr(v === "create" ? "Ev oluştur" : "Davetle katıl")}
              </button>
            ))}
          </div>
          {action && (
            <form
              key={action}
              onSubmit={(e) =>
                submit(e, async (f) =>
                  switchHome(
                    await manage(
                      action,
                      action === "join" ? f.get("home") : null,
                      action === "create" ? f.get("home") : "",
                      f.get("name"),
                    ),
                  ),
                )
              }
            >
              <h2>{tr(action === "join" ? "Davetle katıl" : "Ev oluştur")}</h2>
              <label>
                {tr(action === "join" ? "Ev kodu" : "Ev adı")}
                <input name="home" required maxLength={80} />
              </label>
              <label>
                {tr("Evdeki adın")}
                <input name="name" required maxLength={30} />
              </label>
              <button disabled={busy}>
                {tr(action === "join" ? "Katıl" : "Oluştur")}
              </button>
            </form>
          )}
        </>
      )}
      {selected && profile && (
        <>
          <section className="home-summary">
            <h2>{tr("Aylık özet")}</h2>
            <label>
              {tr("Ay")}
              <input
                type="month"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              />
            </label>
            <p>
              {tr("Aylık harcama")}{" "}
              <strong className="home-total">{cash(spent)}</strong>
            </p>
            {budget > 0 && (
              <p>
                {tr("Kalan bütçe")} · {cash(budget - spent)}
              </p>
            )}
            <p>
              {tr("Tamamlanan görevler")} ·{" "}
              {monthRows.filter((r) => r.kind === "task" && r.done).length}
            </p>
            {mine?.owner && (
              <details>
                <summary>{tr("Aylık bütçe")}</summary>
                <form
                  onSubmit={(e) =>
                    submit(e, (f) =>
                      manage(
                        "budget",
                        selected,
                        String(cents(f.get("budget"))),
                        "",
                      ),
                    )
                  }
                >
                  <label>
                    {tr("Aylık bütçe")} (TRY)
                    <input name="budget" inputMode="decimal" required />
                  </label>
                  <button disabled={busy}>{tr("Bütçeyi kaydet")}</button>
                </form>
              </details>
            )}
          </section>
          <section>
            <h2>{tr("Üyeler ve bakiyeler")}</h2>
            {profile.members.map((m) => (
              <div key={m.user_id}>
                {m.name} · {cash(balance[m.user_id])}{" "}
                {!m.active && tr("Ayrıldı")}
                {mine?.owner &&
                  m.active &&
                  m.original_slot == null &&
                  !m.owner && (
                    <form
                      onSubmit={(e) =>
                        submit(e, () =>
                          manage("remove", selected, m.user_id, ""),
                        )
                      }
                    >
                      <button disabled={busy}>{tr("Evden çıkar")}</button>
                    </form>
                  )}
              </div>
            ))}
          </section>
          {mine?.owner && (
            <details>
              <summary>{tr("Üye davet et")}</summary>
              <form
                onSubmit={(e) =>
                  submit(e, (f) =>
                    manage("invite", selected, f.get("email"), ""),
                  )
                }
              >
                <h2>{tr("Üye davet et")}</h2>
                <label>
                  {tr("E-posta")}
                  <input name="email" type="email" required />
                </label>
                <button disabled={busy}>{tr("Davet oluştur")}</button>
                <small>
                  {tr("Davet ettiğin kişiyle bu ev kodunu paylaş.")} {selected}
                </small>
              </form>
            </details>
          )}
          <details>
            <summary>
              <Plus />
              {tr("Kayıt ekle")}
            </summary>
            <form
              key={selected}
              onSubmit={(e) =>
                submit(e, (f) =>
                  cloud.homeAction("add_home_entry", {
                    h: selected,
                    k: kind,
                    label: f.get("label"),
                    cost: kind === "task" ? 0 : cents(f.get("cost")),
                    target: f.get("recipient"),
                    due_date: f.get("date"),
                    interval_days: Number(f.get("repeat") ?? 0),
                    rotate_task: f.has("rotate"),
                    participants: f.getAll("participant"),
                    custom_shares:
                      ["expense", "bill"].includes(kind) && custom
                        ? Object.fromEntries(
                            f
                              .getAll("participant")
                              .map((id) => [id, cents(f.get("share-" + id))]),
                          )
                        : null,
                  }),
                )
              }
            >
              <h2>{tr("Kayıt ekle")}</h2>
              <select
                aria-label={tr("Tür")}
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                {[
                  ["expense", "Harcama"],
                  ["bill", "Aylık düzenli gider"],
                  ["transfer", "Borç ödemesi"],
                  ["task", "Görev"],
                ].map(([v, l]) => (
                  <option key={v} value={v}>
                    {tr(l)}
                  </option>
                ))}
              </select>
              <label>
                {tr("Açıklama")}
                <input name="label" required maxLength={120} />
              </label>
              <label>
                {tr("Tarih")}
                <input
                  type="date"
                  name="date"
                  defaultValue={today()}
                  required
                  max={["task", "bill"].includes(kind) ? undefined : today()}
                />
              </label>
              {kind === "task" && (
                <>
                  <label>
                    {tr("Tekrar")}
                    <select name="repeat">
                      <option value="0">{tr("Tek sefer")}</option>
                      <option value="1">{tr("Her gün")}</option>
                      <option value="7">{tr("Her hafta")}</option>
                      <option value="14">{tr("İki haftada bir")}</option>
                    </select>
                  </label>
                  <label>
                    <input type="checkbox" name="rotate" />
                    {tr("Sonraki görevi sıradaki üyeye ver")}
                  </label>
                </>
              )}
              {kind !== "task" && (
                <label>
                  {tr("Tutar (TRY)")}
                  <input name="cost" inputMode="decimal" required />
                </label>
              )}
              {["expense", "bill"].includes(kind) ? (
                <fieldset>
                  <legend>{tr("Paylaşım")}</legend>
                  <label>
                    <input
                      type="checkbox"
                      checked={custom}
                      onChange={(e) => setCustom(e.target.checked)}
                    />
                    {tr("Kişi başına tutar gir")}
                  </label>
                  {active.map((m) => (
                    <label key={m.user_id}>
                      <input
                        type="checkbox"
                        name="participant"
                        value={m.user_id}
                        defaultChecked
                      />
                      {m.name}
                      {custom && (
                        <input
                          name={"share-" + m.user_id}
                          inputMode="decimal"
                          aria-label={m.name + " (TRY)"}
                        />
                      )}
                    </label>
                  ))}
                </fieldset>
              ) : (
                <label>
                  {tr(kind === "task" ? "Görevli" : "Alıcı")}
                  <select required name="recipient">
                    {active
                      .filter(
                        (m) => kind === "task" || m.user_id !== mine?.user_id,
                      )
                      .map((m) => (
                        <option key={m.user_id} value={m.user_id}>
                          {m.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <button disabled={busy}>{tr("Kaydet")}</button>
            </form>
          </details>
          {cloud.push && (
            <details>
              <summary>{tr("Telefon bildirimleri")}</summary>
              <PushSettings push={cloud.push} />
            </details>
          )}
          <section>
            <h2>{tr("Geçmiş")}</h2>
            {profile.entries.map((r) => (
              <div key={r.id}>
                {r.date} · {r.title} · {names[r.actor]}{" "}
                {r.kind === "task" ? names[r.recipient] : cash(r.amount)}{" "}
                {r.kind === "transfer" && " → " + names[r.recipient]}{" "}
                {r.done && "✓"}
                {r.kind === "bill" && (
                  <>
                    <small>{tr("Aylık düzenli gider")}</small>
                    <form
                      onSubmit={(e) =>
                        submit(e, () =>
                          cloud.homeAction("pay_home_bill", {
                            entry: r.id,
                            expected_date: r.date,
                          }),
                        )
                      }
                    >
                      <button disabled={busy || r.done || r.date > today()}>
                        {tr("Ben ödedim")}
                      </button>
                    </form>
                    {mine?.owner && !r.done && (
                      <form
                        onSubmit={(e) =>
                          submit(e, () =>
                            manage("stop_bill", selected, r.id, ""),
                          )
                        }
                      >
                        <button disabled={busy}>{tr("Planı durdur")}</button>
                      </form>
                    )}
                  </>
                )}
                {cloud.homeReceipt && r.kind === "expense" && !r.source_id && (
                  <details>
                    <summary>{tr("Fiş")}</summary>
                    <button
                      onClick={async () => {
                        try {
                          await cloud.homeReceipt(selected, r.id);
                        } catch {
                          setMessage(tr("Fiş bulunamadı."));
                        }
                      }}
                    >
                      {tr("Fişi indir")}
                    </button>
                    {mine?.user_id === r.actor && (
                      <form
                        onSubmit={(e) =>
                          submit(e, (f) =>
                            cloud.homeReceipt(selected, r.id, f.get("file")),
                          )
                        }
                      >
                        <input
                          type="file"
                          name="file"
                          required
                          accept="image/png,image/jpeg,image/webp,application/pdf"
                        />
                        <button disabled={busy}>{tr("Fiş yükle")}</button>
                      </form>
                    )}
                  </details>
                )}
                {r.kind === "task" &&
                  !r.done &&
                  mine?.user_id === r.recipient && (
                    <form
                      onSubmit={(e) =>
                        submit(e, () =>
                          cloud.homeAction("finish_home_task", { entry: r.id }),
                        )
                      }
                    >
                      <button disabled={busy}>{tr("Tamamla")}</button>
                    </form>
                  )}
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
