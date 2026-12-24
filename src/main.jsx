import Homes from "./Homes";
import { WorkFields } from "./work";
import { CategoryPicker } from "./CategoryPicker";
import { kinds } from "./categories";
import { tr, language, unit } from "./locale.js";
import { Language, useLanguage } from "./Language";
import React, { useState, useEffect, useRef } from "react";

import {
  House,
  Wallet,
  Repeat2,
  ReceiptText,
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

import { ScheduleFields, FixedExpenses } from "./fixed";
import { badges, level } from "./rewards";
import {
  day,
  fixedMonth,
  reviseFixed,
  payFixed,
  today,
  month,
  cash,
  time,
  num,
  pct,
  stats,
  schedule,
  cents,
} from "./model";
import {
  People,
  fmt,
  id,
  Select,
  Field,
  Modal,
  Balance,
  History,
  Split,
  MemberShares,
} from "./shared";
import { Extra, Insights, Settings, Addons } from "./extra";

const icons = [House, Wallet, Sparkles, ChartNoAxesCombined, UserRound];
const post = (url, data) =>
  fetch("/api/" + url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
function Editor({ cloud, s, edit: r, save, close, me, m, fixed }) {
  const work = r.type === "work",
    transfer = r.type === "transfer";
  const [task, setTask] = useState(work && !!r.task);
  const [assignee, setAssignee] = useState(me);
  const { plan, payment } = r;
  const expense = r.type === "expense";
  const canPlan =
    expense && !payment && !r.id && !plan && m === today().slice(0, 7);
  const [name, setName] = useState(plan?.name ?? "");
  const [planning, setPlanning] = useState(!!r.planning);
  const [estimated, setEstimated] = useState(!!plan?.estimated);
  const linked = !!payment || r.id?.startsWith("fixed:");
  const locked = plan && fixed.bills.some((b) => b.id === plan.id && b.payment);
  const [amount, setAmount] = useState(r.amount ? String(r.amount / 100) : "");
  const [share, setShare] = useState(
    r.beneficiary && r.beneficiary !== "both" ? s.split : (r.split ?? s.split),
  );
  const [cat, setCat] = useState(r.cat ?? (r.planning ? "Kira" : "Market"));
  const [singleKind, setSingleKind] = useState(
    r.expenseKind ?? (linked ? "fixed" : "variable"),
  );
  const [planKind, setPlanKind] = useState(plan?.expenseKind ?? "fixed");
  const kind = planning ? planKind : singleKind;
  const setKind = planning ? setPlanKind : setSingleKind;
  const who = r.who ?? me,
    readOnly = who !== me;
  const [personal, P] = useState(!!r.personal),
    [job, J] = useState(work && r.id ? r : s.jobs[0]),
    [err, E] = useState("");
  const [busy, B] = useState(false),
    [beneficiary, F] = useState(r.beneficiary ?? "both");
  async function submit(e) {
    e.preventDefault();
    if (busy || readOnly) return;
    const f = Object.fromEntries(new FormData(e.target));
    if (planning) {
      const amount = cents(f.amount);
      if (!amount) return E(tr("Geçerli bir tutar girin. Örnek: 125,50"));
      if (!f.name.trim()) return E(tr("Gider adını girin."));
      const values = {
        name: f.name.trim(),
        cat: f.cat,
        amount,
        split: +f.split,
        estimated,
        expenseKind: kind,
        cadence: f.cadence,
        ...(f.first ? { first: f.first } : {}),
        ...(f.dueDay ? { dueDay: +f.dueDay } : {}),
        ...(f.remind ? { remind: +f.remind } : {}),
      };
      B(true);
      if (await save(reviseFixed(s, m, plan?.id ?? id(), values))) close();
      else B(false);
      return;
    }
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
        row.expenseKind = linked ? kind : f.expenseKind;
        if (payment) {
          const confirmed = payFixed(s, m, payment.key, me, row.amount);
          if (!confirmed) return E(tr("Ödeme kaydedilemedi. Listeyi yenile."));
          row.id = confirmed.rows[0].id;
        }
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
    if (task) {
      const entry = schedule(
        { ...row, date: f.due, who: assignee, personal: false, wait: 0 },
        +f.repeat,
        !!f.rotate,
      );
      if (await save({ ...s, tasks: [entry, ...s.tasks] })) close();
      else B(false);
      return;
    }
    const next = {
      ...s,
      rows: r.id
        ? s.rows.map((x) => (x.id === r.id ? row : x))
        : [row, ...s.rows],
    };
    if (await save(next)) close();
    else B(false);
  }
  return (
    <form
      onSubmit={submit}
      className={work ? "expense-form work-form" : "expense-form"}
    >
      <h2>
        {expense && (planning ? <Repeat2 /> : <ReceiptText />)}
        {transfer && <ArrowRightLeft />}
        {work && (task ? <Repeat2 /> : <Sparkles />)}
        {planning
          ? plan
            ? tr("Düzenli gideri düzenle")
            : tr("Düzenli gider ekle")
          : payment
            ? tr("Ödemeyi kaydet")
            : readOnly
              ? tr("Kayıt ayrıntıları")
              : r.id
                ? tr("Kaydı Düzenle")
                : work
                  ? tr(task ? "Görev ekle" : "Ev İşi Ekle")
                  : transfer
                    ? tr("Borç Ödemesi")
                    : tr("Harcama Ekle")}
      </h2>
      {work && !r.id && (
        <div className="segments entry-mode">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={task === value}
              onClick={(e) => {
                setTask(value);
                e.currentTarget
                  .closest("form")
                  .querySelector(".entry-body").scrollTop = 0;
              }}
            >
              {value ? <Repeat2 /> : <Sparkles />}
              {tr(value ? "Planla" : "Yaptım")}
            </button>
          ))}
        </div>
      )}
      {canPlan && (
        <div className="segments entry-mode">
          {[false, true].map((recurring) => (
            <button
              key={String(recurring)}
              type="button"
              aria-pressed={planning === recurring}
              onClick={(e) => {
                if (recurring === planning) return;
                setPlanning(recurring);
                e.currentTarget
                  .closest("form")
                  .querySelector(".entry-body").scrollTop = 0;
                E("");
              }}
            >
              {recurring ? <Repeat2 /> : <ReceiptText />}
              {recurring ? tr("Düzenli") : tr("Tek seferlik")}
            </button>
          ))}
        </div>
      )}
      <div className="entry-body">
        {task ? (
          <section className="assignee">
            <small>{tr("Kim yapacak?")}</small>
            <People s={s} value={assignee} onChange={setAssignee} />
          </section>
        ) : planning ? (
          <small>
            {plan
              ? tr(
                  "Değişiklikler bu aydan itibaren geçerlidir. Kaydedilmiş ödemeler korunur.",
                )
              : tr(
                  "Tutar bütçeye eklenir. Ödeyen kişi daha sonra ödemeyi kaydeder.",
                )}
          </small>
        ) : (
          <div className="heading entry-owner">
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
          </div>
        )}
        {payment && (
          <strong>
            {payment.name} ·{" "}
            {fmt(m + "-01", { month: "long", year: "numeric" })}
          </strong>
        )}
        {readOnly && (
          <small>{tr("Bu kaydı yalnızca sahibi değiştirebilir.")}</small>
        )}
        <fieldset className="entry-fields" disabled={readOnly}>
          {work ? (
            <WorkFields
              jobs={s.jobs}
              job={job}
              choose={J}
              record={r}
              task={task}
              personal={personal && !task}
            />
          ) : (
            <>
              <div className="money-entry">
                <label>
                  {planning && estimated
                    ? tr("Tahmini tutar")
                    : payment
                      ? tr("Ödenen tutar")
                      : tr("Tutar")}
                  <span>
                    <b aria-hidden="true">₺</b>
                    <input
                      inputMode="decimal"
                      required
                      name="amount"
                      placeholder={language === "en" ? "0.00" : "0,00"}
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </span>
                </label>
                {planning && (
                  <div className="segments">
                    {[false, true].map((estimate) => (
                      <button
                        type="button"
                        key={String(estimate)}
                        aria-pressed={estimate === estimated}
                        onClick={() => {
                          setEstimated(estimate);
                          setKind(estimate ? "variable" : "fixed");
                        }}
                      >
                        {estimate ? tr("Tahmini tutar") : tr("Sabit tutar")}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {planning && (
                <Field
                  label={tr("Gider adı")}
                  name="name"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              )}
              {transfer ? (
                <small>
                  {tr("Alıcı:")} {s.people[1 - who].name}{" "}
                  {tr("· Harcama toplamını etkilemez.")}
                </small>
              ) : (
                <>
                  <CategoryPicker
                    s={s}
                    value={cat}
                    onChange={setCat}
                    disabled={readOnly}
                  />
                  {(canPlan || planning) && (
                    <fieldset
                      className="schedule-wrapper"
                      hidden={!planning}
                      disabled={!planning}
                    >
                      <ScheduleFields plan={plan} locked={locked} />
                    </fieldset>
                  )}
                  {linked ? (
                    <small>
                      {tr("Düzenli gider")} · {tr(kinds[kind])}
                    </small>
                  ) : (
                    <details className="report-type">
                      <summary>
                        {tr("Raporlarda gider türü")} · {tr(kinds[kind])}
                      </summary>
                      <Select
                        name="expenseKind"
                        label={tr("Raporlarda gider türü")}
                        value={kind}
                        onChange={(e) => setKind(e.target.value)}
                        list={Object.entries(kinds).map(([value, label]) => ({
                          value,
                          label: tr(label),
                        }))}
                      />
                    </details>
                  )}
                </>
              )}
            </>
          )}
          {!transfer && !planning && !task && (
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
              <div
                className="split-input"
                hidden={!planning && (personal || beneficiary !== "both")}
              >
                <Field
                  label={
                    s.people[0].name + " " + tr("payı (%) · Kalan diğer kişiye")
                  }
                  name="split"
                  type="number"
                  min="0"
                  max="100"
                  required={planning || (!personal && beneficiary === "both")}
                  value={share}
                  onChange={(e) => setShare(e.target.value)}
                />
                {cents(amount) > 0 &&
                  share !== "" &&
                  +share >= 0 &&
                  +share <= 100 && (
                    <div className="heading">
                      {s.people.map((p, i) => {
                        const total = cents(amount),
                          first = Math.round((total * +share) / 100);
                        return (
                          <small key={i}>
                            {p.name} · <b>{cash(i ? total - first : first)}</b>
                          </small>
                        );
                      })}
                    </div>
                  )}
              </div>
              {!readOnly && (
                <details hidden={planning}>
                  <summary>
                    {tr("Fiş veya fatura · En fazla 2 MB")}{" "}
                    {r.receiptRef ? tr("· 1 ek") : ""}
                  </summary>
                  {r.receiptRef && (
                    <>
                      <label>
                        <input type="checkbox" name="remove" />{" "}
                        {tr("Eki kaldır")}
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
          <fieldset
            className="entry-dates"
            hidden={planning}
            disabled={planning}
          >
            <div hidden={task}>
              <Field
                disabled={task}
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
            </div>
            <Field
              label={tr("Açıklama")}
              name="note"
              maxLength="500"
              defaultValue={r.note}
            />
          </fieldset>
        </fieldset>
        {r.receiptRef &&
          (cloud ? (
            <button
              type="button"
              onClick={() =>
                cloud
                  .receipt(r.receiptRef)
                  .catch(() => E(tr("Ek indirilemedi.")))
              }
            >
              {tr("Eki indir")}
            </button>
          ) : (
            <a download href={"/api/receipt/" + r.receiptRef}>
              {tr("Eki indir")}
            </a>
          ))}
      </div>
      {err && (
        <small role="alert" className="danger">
          {err}
        </small>
      )}
      {!readOnly && (
        <button className="primary" disabled={busy}>
          {task
            ? tr("Görevi kaydet")
            : payment
              ? tr("Ödemeyi kaydet")
              : planning
                ? tr("Planı kaydet")
                : tr("Kaydet")}
        </button>
      )}
      {plan && (
        <button
          type="button"
          className="danger"
          disabled={busy}
          onClick={async () => {
            if (
              confirm(tr("Düzenli gider bu aydan itibaren kaldırılsın mı?")) &&
              (await save(reviseFixed(s, m, plan.id)))
            )
              close();
          }}
        >
          <Trash2 />
          {tr("Düzenli gideri kaldır")}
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
  const [directory, setDirectory] = useState(false);
  const [requestingAccess, setRequestingAccess] = useState(false);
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
  const [tab, setTab] = useState(0);
  function go(i, initialTab = 0) {
    setTab(initialTab);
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
    if (data === null || data?.directory || directory) return;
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
  }, [data, edit, page, directory]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    if (!cloud || !data) return;
    function follow() {
      const params = new URLSearchParams(location.hash.slice(1));
      if (params.has("home")) {
        setDirectory(true);
        return;
      }
      const task = params.get("task");
      const expenses = location.hash === "#expenses";
      const limits = location.hash === "#limits";
      if (!task && !expenses && !limits && location.hash !== "#chores") return;
      history.replaceState(null, "", location.pathname + location.search);
      if (limits) {
        M(month(today(), 0));
        go(3, 1);
        requestAnimationFrame(() =>
          document
            .getElementById("category-limits")
            ?.scrollIntoView({ block: "center" }),
        );
        return;
      }
      go(expenses ? 1 : 2);
      if (!task) return;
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
  if (cloud && data && (directory || data.directory))
    return (
      <Homes
        cloud={cloud}
        legacy={!data.directory}
        back={() => {
          setDirectory(false);
          sync(true);
        }}
        logout={async () => {
          await cloud.logout();
          setDirectory(false);
          D(null);
        }}
      />
    );
  if (!data)
    return (
      <main className="login">
        <article>
          <img src="/house.svg" />
          <h1>Alesio</h1>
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
          {cloud && data === null && (
            <>
              <button
                onClick={async () => {
                  try {
                    await cloud.loginWithGoogle();
                  } catch {
                    toast(tr("Bağlantı kurulamadı."));
                  }
                }}
              >
                {tr("Google ile devam et")}
              </button>
              <button
                aria-expanded={requestingAccess}
                onClick={() => setRequestingAccess(!requestingAccess)}
              >
                {tr("Erişim talep et")}
              </button>
              {requestingAccess && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await cloud.requestAccess(e.currentTarget.address.value);
                      setRequestingAccess(false);
                      toast(tr("Talebiniz alındı."));
                    } catch {
                      toast(
                        tr("Talep gönderilemedi. Daha sonra tekrar deneyin."),
                      );
                    }
                  }}
                >
                  <Field
                    label={tr("Google hesabının e-postası")}
                    name="address"
                    type="email"
                    required
                  />
                  <button>{tr("Talebi gönder")}</button>
                </form>
              )}
            </>
          )}
          <small>
            <a
              style={{ color: "inherit" }}
              href={cloud ? "/about" : "https://alesio.app/about"}
            >
              {tr("Alesio hakkında")}
            </a>
          </small>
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
            Alesio
          </button>
          {cloud && (
            <button onClick={() => setDirectory(true)}>{tr("Evlerim")}</button>
          )}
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
                      {tr("Bekleyen düzenli giderler")} · {cash(fixed.pending)}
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
                <article
                  className={
                    page === 0 ? "home-share-card spending-share" : undefined
                  }
                >
                  <h2>
                    <Wallet /> {tr("Harcama dağılımı")}
                  </h2>
                  {page === 0 ? (
                    <>
                      <strong className="share-total">{cash(st.total)}</strong>
                      <small>{tr("Ödenen ortak gider payı")}</small>
                      <MemberShares
                        people={s.people}
                        values={st.paid}
                        format={cash}
                      />
                      {!!fixed.pending && (
                        <small>
                          {tr("Bekleyen düzenli giderler")} ·{" "}
                          {cash(fixed.pending)}
                        </small>
                      )}
                      <button className="active" onClick={() => go(3, 1)}>
                        {tr("Harcama analizini aç")} <ChevronRight />
                      </button>
                    </>
                  ) : (
                    <Split s={s} st={st} />
                  )}
                  <Balance s={s} st={st} />
                </article>
              )}
              {page !== 1 && (
                <article
                  className={
                    page === 0 ? "home-share-card labor-share" : undefined
                  }
                >
                  <h2>
                    <Clock3 /> {tr("Emek dağılımı")}
                  </h2>
                  {page === 0 ? (
                    <>
                      <strong className="share-total">
                        {time(st.minutes)}
                      </strong>
                      <small>{tr("Aktif süre payı")}</small>
                      <MemberShares
                        people={s.people}
                        values={st.mins}
                        format={time}
                      />
                      <small>{tr("Emek puanı payı")}</small>
                      <MemberShares
                        people={s.people}
                        values={st.score}
                        format={(value) =>
                          num(value) + " " + unit("puan", value)
                        }
                      />
                    </>
                  ) : (
                    <Split work s={s} st={st} />
                  )}
                  <button className="active" onClick={() => go(3, 2)}>
                    {tr("Emek analizini aç")} <ChevronRight />
                  </button>
                  {page === 2 && (
                    <div className="balance">
                      {st.minutes
                        ? st.leader < 0
                          ? tr("🤝 Puanlar eşit")
                          : "🏆 " + s.people[st.leader].name + " " + tr("önde")
                        : tr("✨ İlk işinizi ekleyin")}
                    </div>
                  )}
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
        {page === 3 && <Insights {...ctx} tab={tab} setTab={setTab} />}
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
          <Editor {...ctx} edit={edit} close={() => O(null)} />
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
