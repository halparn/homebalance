import { tr, language } from "./locale.js";
import { Language, useLanguage } from "./Language";
import React, { useState, useEffect, useRef } from "react";

import {
  House,
  Wallet,
  Sparkles,
  ChartNoAxesCombined,
  UserRound,
  ChevronLeft,
  ChevronRight,
  Plus,
  ArrowRightLeft,
  Trash2,
  LogOut,
  Clock3,
  ArrowUpRight,
} from "lucide-react";

import { FixedEditor, FixedExpenses } from "./fixed";
import { badges, level } from "./rewards";
import {
  day,
  fixedMonth,
  schedule,
  advance,
  repeats,
  today,
  month,
  cash,
  time,
  num,
  pct,
  stats,
  points,
  cents,
  labels,
  effort,
} from "./model";
import {
  fmt,
  id,
  Select,
  Field,
  Modal,
  Balance,
  History,
  Split,
} from "./shared";
import { Extra, Insights, Settings, Addons } from "./extra";

const icons = [House, Wallet, Sparkles, ChartNoAxesCombined, UserRound];
const post = (url, data) =>
  fetch("/api/" + url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
function Editor({ cloud, s, edit: r, save, close, me }) {
  const work = r.type === "work",
    transfer = r.type === "transfer";
  const linked = r.id?.startsWith("fixed:");
  const who = r.who ?? me,
    readOnly = who !== me;
  const [personal, P] = useState(!!r.personal),
    [job, J] = useState(s.jobs.find((j) => j.name === r.name) || s.jobs[0]),
    [err, E] = useState("");
  const [busy, B] = useState(false),
    [beneficiary, F] = useState(r.beneficiary ?? "both");
  async function submit(e) {
    e.preventDefault();
    if (busy || readOnly) return;
    const f = Object.fromEntries(new FormData(e.target));
    const row = {
      id: r.id || id(),
      date: f.date,
      note: f.note,
      who,
      personal,
      type: r.type,
    };
    if (work)
      Object.assign(row, {
        name: job.name,
        cat: job.name === r.name ? r.cat : job.cat,
        mental: job.name === r.name ? r.mental : job.mental,
        minutes: +f.minutes,
        wait: +f.wait,
        factor: +f.factor,
      });
    else {
      row.amount = cents(f.amount);
      if (!row.amount) return E(tr("Geçerli bir tutar girin. Örnek: 125,50"));
      if (!transfer) {
        row.beneficiary = personal ? "both" : beneficiary;
        row.split =
          personal || beneficiary === "both"
            ? +f.split
            : beneficiary === "0"
              ? 100
              : 0;
        row.cat = f.cat;
        if (r.receiptRef && !f.remove) row.receiptRef = r.receiptRef;
        if (f.file.size) {
          if (f.file.size > 2000000)
            return E(tr("Dosya en fazla 2 MB olabilir."));
          row.receipt = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(f.file);
          });
          if (!row.receipt) return E(tr("Dosya okunamadı."));
        }
      }
    }
    B(true);
    const next = {
      ...s,
      rows: r.id
        ? s.rows.map((x) => (x.id === r.id ? row : x))
        : [row, ...s.rows],
    };
    if (f.repeat && +f.repeat) {
      const task = advance(schedule({ ...row, id: id() }, +f.repeat));
      next.tasks = [task, ...s.tasks];
    }
    if (await save(next)) close();
    else B(false);
  }
  return (
    <form onSubmit={submit}>
      <h2>
        {readOnly
          ? tr("Kayıt ayrıntıları")
          : r.id
            ? tr("Kaydı Düzenle")
            : work
              ? tr("Ev İşi Ekle")
              : transfer
                ? tr("Borç Ödemesi")
                : tr("Harcama Ekle")}
      </h2>
      <small>
        {work
          ? tr("Kim yaptı?")
          : transfer
            ? tr("Kim gönderdi?")
            : tr("Kim ödedi?")}
      </small>
      <strong>
        {s.people[who].avatar} {s.people[who].name}
      </strong>
      {readOnly && (
        <small>{tr("Bu kaydı yalnızca sahibi değiştirebilir.")}</small>
      )}
      <fieldset className="entry-fields" disabled={readOnly}>
        {work ? (
          <>
            <Select
              label={tr("Aktivite")}
              list={s.jobs.map((j) => ({
                value: j.name,
                label: tr(j.cat) + " · " + tr(j.name),
              }))}
              value={job.name}
              onChange={(e) => J(s.jobs.find((j) => j.name === e.target.value))}
            />
            <section key={job.name}>
              <div className="pair">
                <Field
                  label={tr("Aktif (dk)")}
                  required
                  type="number"
                  min="1"
                  max="1440"
                  name="minutes"
                  defaultValue={job.name === r.name ? r.minutes : job.minutes}
                />
                <Field
                  label={tr("Bekleme (dk)")}
                  type="number"
                  min="0"
                  max="1440"
                  name="wait"
                  defaultValue={r.wait || 0}
                />
              </div>
              <Select
                label={tr("Efor")}
                name="factor"
                list={effort.map((v, i) => ({
                  value: v,
                  label: tr(labels[i]) + " × " + num(v),
                }))}
                defaultValue={job.name === r.name ? r.factor : job.factor}
              />
            </section>
          </>
        ) : (
          <>
            <Field
              label={tr("Tutar (₺)")}
              inputMode="decimal"
              required
              name="amount"
              placeholder={language === "en" ? "0.00" : "0,00"}
              defaultValue={r.amount ? r.amount / 100 : ""}
            />
            {transfer ? (
              <small>
                {tr("Alıcı:")} {s.people[1 - who].name}{" "}
                {tr("· Harcama toplamını etkilemez.")}
              </small>
            ) : (
              <Select
                name="cat"
                label={tr("Kategori")}
                list={s.categories.map((value) => ({
                  label: tr(value),
                  value,
                }))}
                defaultValue={r.cat || "Market"}
              />
            )}
          </>
        )}
        {!transfer && (
          <Select
            label={tr("Kimin için?")}
            value={personal ? "me" : beneficiary}
            onChange={(e) => {
              P(e.target.value === "me");
              F(e.target.value === "me" ? "both" : e.target.value);
            }}
            list={[
              { value: "both", label: tr("Ortak") },
              ...(work
                ? []
                : s.people.map((p, i) => ({
                    value: String(i),
                    label: p.name + " " + tr("adına · %100"),
                  }))),
              ...(linked
                ? []
                : [{ value: "me", label: tr("Kişisel · Hesaba katılmaz") }]),
            ]}
          />
        )}
        {!work && !transfer && (
          <>
            <div hidden={personal || beneficiary !== "both"}>
              <Field
                label={
                  s.people[0].name + " " + tr("payı (%) · Kalan diğer kişiye")
                }
                name="split"
                type="number"
                min="0"
                max="100"
                required
                hidden={personal}
                defaultValue={
                  r.beneficiary && r.beneficiary !== "both"
                    ? s.split
                    : (r.split ?? s.split)
                }
              />
            </div>
            {!readOnly && (
              <details>
                <summary>
                  {tr("Fiş veya fatura · En fazla 2 MB")}{" "}
                  {r.receiptRef ? tr("· 1 ek") : ""}
                </summary>
                {r.receiptRef && (
                  <>
                    <label>
                      <input type="checkbox" name="remove" /> {tr("Eki kaldır")}
                    </label>
                  </>
                )}
                <input
                  type="file"
                  name="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                />
              </details>
            )}
          </>
        )}
        {!work && !transfer && !r.id && (
          <Select
            name="repeat"
            label={tr("Sonraki ödeme hatırlatması")}
            list={repeats.map((label, value) => ({ label: tr(label), value }))}
          />
        )}
        <Field
          label={tr("Tarih")}
          type="date"
          required
          name="date"
          min={linked ? r.date.slice(0, 7) + "-01" : undefined}
          max={
            linked && !today().startsWith(r.date.slice(0, 7))
              ? day(month(r.date, 1) + "-01", -1)
              : today()
          }
          defaultValue={r.date || today()}
        />
        <Field
          label={tr("Açıklama")}
          name="note"
          maxLength="500"
          defaultValue={r.note}
        />
      </fieldset>
      {r.receiptRef &&
        (cloud ? (
          <button
            type="button"
            onClick={() =>
              cloud.receipt(r.receiptRef).catch(() => E(tr("Ek indirilemedi.")))
            }
          >
            {tr("Eki indir")}
          </button>
        ) : (
          <a download href={"/api/receipt/" + r.receiptRef}>
            {tr("Eki indir")}
          </a>
        ))}
      {err && <small>{err}</small>}
      {!readOnly && (
        <button className="primary" disabled={busy}>
          {tr("Kaydet")}
        </button>
      )}
      {!readOnly && r.id && (
        <button
          type="button"
          className="danger"
          onClick={async () => {
            if (
              confirm(tr("Kayıt silinsin mi?")) &&
              (await save({ ...s, rows: s.rows.filter((x) => x.id !== r.id) }))
            )
              close();
          }}
        >
          <Trash2 /> {tr("Sil")}
        </button>
      )}
    </form>
  );
}
export default function App({ cloud }) {
  const nav = [
    tr("Ana Sayfa"),
    tr("Harcamalar"),
    tr("Ev İşleri"),
    tr("İstatistikler"),
    tr("Profil"),
  ];
  const chooseLanguage = useLanguage();
  const switchLanguage = (next) => {
    T("");
    chooseLanguage(next);
  };
  const [data, D] = useState(),
    [page, G] = useState(0),
    [m, M] = useState(month(today(), 0)),
    [edit, O] = useState(),
    [msg, T] = useState(""),
    [dark, H] = useState(localStorage.theme === "dark");
  const [celebrate, C] = useState(0);
  const timer = useRef(),
    busy = useRef(false),
    generation = useRef(0);
  function toast(v) {
    T(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => T(""), 4000);
  }
  function go(i) {
    G(i);
    window.scrollTo(0, 0);
  }
  async function sync(force = false) {
    const gen = generation.current;
    try {
      const res = cloud
        ? await cloud.read(force ? undefined : data?.version)
        : await fetch("/api/home", {
            headers:
              data && !force
                ? { "If-None-Match": '"' + data.version + '"' }
                : {},
          });
      if (gen !== generation.current || busy.current) return;
      if (res.status === 401) {
        D(null);
        O(null);
        G(0);
      } else if (res.ok) {
        const json = await res.json();
        if (gen === generation.current && !busy.current)
          D((prev) => (prev?.version > json.version ? prev : json));
      } else if (res.status !== 304) throw Error();
    } catch {
      toast(tr("Bağlantı kurulamadı. Tekrar denenecek."));
    }
  }
  useEffect(() => {
    if (data === null) return;
    if (data === undefined) sync();
    const run = () => {
      if (
        !document.hidden &&
        !edit &&
        !busy.current &&
        !document.querySelector("dialog[open]") &&
        !(page === 4 && document.activeElement?.closest("form"))
      )
        sync();
    };
    const tick = setInterval(run, 10000);
    window.addEventListener("focus", run);
    return () => {
      clearInterval(tick);
      window.removeEventListener("focus", run);
    };
  }, [data, edit, page]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    if (!cloud || !data) return;
    function follow() {
      const task = new URLSearchParams(location.hash.slice(1)).get("task");
      if (!task) return;
      history.replaceState(null, "", location.pathname + location.search);
      go(2);
      requestAnimationFrame(() =>
        document
          .getElementById("assignment-" + task)
          ?.scrollIntoView({ block: "center" }),
      );
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [cloud, data, page]);
  if (!data)
    return (
      <main className="login">
        <article>
          <img src="/house.svg" />
          <h1>Household</h1>
          <Language onChange={switchLanguage} />
          {data === undefined ? (
            tr("Bağlanıyor…")
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = cloud
                    ? await cloud.login(
                        e.target.email.value.trim(),
                        e.target.key.value,
                      )
                    : await post("login", {
                        key: e.target.key.value.trim(),
                      });
                  if (res.ok) {
                    generation.current++;
                    sync(true);
                  } else
                    toast(
                      cloud
                        ? tr(
                            "Giriş bilgilerini veya hane erişimini kontrol edin.",
                          )
                        : tr("Giriş anahtarı geçersiz."),
                    );
                } catch {
                  toast(tr("Bağlantı kurulamadı."));
                }
              }}
            >
              <p>{tr("Evini birlikte yönet.")}</p>
              {cloud && (
                <Field
                  label={tr("E-posta")}
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                />
              )}
              <Field
                label={cloud ? tr("Parola") : tr("Kişisel giriş anahtarı")}
                required
                type="password"
                name="key"
                autoComplete="current-password"
              />
              <button className="primary">
                {tr("Giriş yap")} <ArrowUpRight />
              </button>
            </form>
          )}
          {msg}
        </article>
      </main>
    );
  const { state: s, who: me } = data;
  const rows = s.rows
      .filter((r) => r.date.startsWith(m))
      .sort((a, b) => b.date.localeCompare(a.date)),
    st = stats(rows);
  async function save(state) {
    if (busy.current) return false;
    busy.current = true;
    generation.current++;
    try {
      const res = cloud
        ? await cloud.write({ state, version: data.version })
        : await post("home", { state, version: data.version });
      if (res.status === 409 || res.status === 401) {
        busy.current = false;
        O(null);
        await sync(true);
        toast(tr("Veriler değişti. Kaydınız yapılmadı, tekrar deneyin."));
        return false;
      }
      if (!res.ok) {
        toast(
          res.status === 403
            ? tr(
                "Yalnızca kendi profilinizi ve kayıtlarınızı değiştirebilirsiniz.",
              )
            : res.status === 413
              ? tr("Depolama sınırı aşıldı.")
              : tr("Kaydedilemedi. Alanları kontrol edin."),
        );
        return false;
      }
      D({ ...data, ...(await res.json()) });
      const before = stats(s.rows),
        after = stats(state.rows);
      const oldAwards = new Set(badges(s, today()).map((b) => b.id));
      const earned = badges(state, today()).filter((b) => !oldAwards.has(b.id));
      const up = after.score.findIndex(
        (n, i) => level(n) > level(before.score[i]),
      );
      const leader = stats(
        state.rows.filter((r) => r.date.startsWith(m)),
      ).leader;
      const win = leader !== st.leader && leader >= 0 && st.minutes > 0;
      if (up >= 0 || earned.length || win) C(Date.now());
      toast(
        up >= 0
          ? "🎉 " + state.people[up].name + " " + tr("seviye atladı!")
          : earned.length
            ? "🏅 " + tr(earned[0].name)
            : win
              ? tr("🏆 Yeni lider:") + " " + state.people[leader].name
              : tr("Kaydedildi"),
      );
      return true;
    } catch {
      toast(tr("Bağlantı kesildi. Kayıtları kontrol edin."));
      return false;
    } finally {
      busy.current = false;
    }
  }
  const fixed = fixedMonth(s, m);
  const ctx = { fixed, cloud, s, me, m, rows, st, save, toast, open: O, go };
  const p = s.people[me];
  return (
    <>
      <header>
        <div className="wrap">
          <button className="brand" onClick={() => go(0)}>
            <img src="/icon.svg" />
            Household
          </button>
          <nav>
            {nav.map((n, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={n}
                  onClick={() => go(i)}
                  className={page === i ? "active" : ""}
                >
                  <Icon />
                  {n}
                </button>
              );
            })}
          </nav>
          <Extra {...ctx} slot="header" />
          <button
            className="avatar"
            onClick={() => go(4)}
            style={{ background: p.color + "26" }}
          >
            {p.avatar}
          </button>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <h1>
            {page === 0 ? tr("Merhaba,") + " " + p.name + " 👋" : nav[page]}
          </h1>
          {page === 4 && <Language onChange={switchLanguage} />}
          {page < 3 && (
            <div className="month">
              <button
                aria-label={tr("Önceki ay")}
                onClick={() => M(month(m, -1))}
              >
                <ChevronLeft />
              </button>
              {fmt(m + "-01", { month: "long", year: "numeric" })}
              <button
                aria-label={tr("Sonraki ay")}
                disabled={m >= today().slice(0, 7)}
                onClick={() => M(month(m, 1))}
              >
                <ChevronRight />
              </button>
            </div>
          )}
        </div>
        {page < 3 && (
          <>
            {!page && (
              <div className="hero">
                <div>
                  <span>
                    <Wallet /> {tr("Aylık harcama")}
                  </span>
                  <h1>{cash(st.total + fixed.pending)}</h1>
                  {fixed.pending > 0 && (
                    <small>
                      {tr("Bekleyen sabit giderler")} · {cash(fixed.pending)}
                    </small>
                  )}
                  <Extra {...ctx} slot="delta" />
                </div>
                <img src="/house.svg" />
              </div>
            )}
            <div className="pair actions">
              {page !== 2 && (
                <button
                  className="primary"
                  onClick={() =>
                    O({
                      type: "expense",
                      date: m === month(today(), 0) ? today() : m + "-01",
                    })
                  }
                >
                  <Wallet /> {tr("Harcama Ekle")} <Plus />
                </button>
              )}
              {page !== 1 ? (
                <button
                  className="orange"
                  onClick={() =>
                    O({
                      type: "work",
                      date: m === month(today(), 0) ? today() : m + "-01",
                    })
                  }
                >
                  <Sparkles /> {tr("Ev İşi Ekle")} <Plus />
                </button>
              ) : (
                <button
                  onClick={() =>
                    O({
                      type: "transfer",
                      date: m === month(today(), 0) ? today() : m + "-01",
                    })
                  }
                >
                  <ArrowRightLeft /> {tr("Borç Ödemesi")}
                </button>
              )}
            </div>
            <div className="grid">
              {page !== 2 && (
                <article>
                  <h2>
                    <Wallet /> {tr("Harcama dağılımı")} <b>{cash(st.total)}</b>
                  </h2>
                  <Split s={s} st={st} />
                  <Balance s={s} st={st} />
                </article>
              )}
              {page !== 1 && (
                <article>
                  <h2>
                    <Clock3 /> {tr("Emek dağılımı")} <b>{time(st.minutes)}</b>
                  </h2>
                  <Split work s={s} st={st} />
                  <div className="balance">
                    {st.minutes
                      ? st.leader < 0
                        ? tr("🤝 Puanlar eşit")
                        : "🏆 " + s.people[st.leader].name + " " + tr("önde")
                      : tr("✨ İlk işinizi ekleyin")}
                  </div>
                </article>
              )}
              {page === 1 && <FixedExpenses {...ctx} />}
              <Extra {...ctx} slot={["home", "expense", "work"][page]} />
            </div>
            <article>
              <h2>
                {page ? tr("Kayıtlar") : tr("Son hareketler")}
                <Extra {...ctx} slot="history" />
              </h2>
              <History
                s={s}
                open={O}
                rows={
                  page
                    ? rows.filter((r) => (r.type === "work") === (page === 2))
                    : rows.slice(0, 5)
                }
              />
            </article>
          </>
        )}
        {page === 3 && <Insights {...ctx} />}
        {page === 4 && (
          <>
            <Settings {...ctx} />
            <div className="pair">
              <button onClick={() => H(!dark)}>
                {dark ? tr("Açık") : tr("Koyu")} {tr("tema")}
              </button>
              <button
                onClick={async () => {
                  if (busy.current) return;
                  try {
                    if (
                      !(cloud ? await cloud.logout() : await post("logout", {}))
                        .ok
                    )
                      throw Error();
                    generation.current++;
                    D(null);
                    T("");
                    go(0);
                  } catch {
                    toast(tr("Çıkış yapılamadı. Bağlantınızı kontrol edin."));
                  }
                }}
              >
                <LogOut /> {tr("Çıkış")}
              </button>
            </div>
          </>
        )}
        <Addons {...ctx} celebrate={celebrate} />
      </main>
      {edit && (
        <Modal close={() => O(null)}>
          {edit.type === "fixed" ? (
            <FixedEditor {...ctx} edit={edit} close={() => O(null)} />
          ) : (
            <Editor {...ctx} edit={edit} close={() => O(null)} />
          )}
          {msg && <p role="status">{msg}</p>}
        </Modal>
      )}
      {!edit && msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </>
  );
}
