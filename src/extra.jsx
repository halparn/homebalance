import { WorkReport } from "./work";
import { ExpenseBars, Finance } from "./finance";
import { builtins, categoryKey } from "./categories";
import { PushSettings } from "./push";
import { unit, tr } from "./locale.js";
import React, { useState } from "react";
import {
  Star,
  Download,
  Plus,
  Trophy,
  ChartPie,
  ChevronRight,
} from "lucide-react";
import {
  fixedMonth,
  today,
  month,
  day,
  stats,
  time,
  cash,
  pct,
  num,
  points,
  cents,
  effort,
  labels,
  validate,
} from "./model";
import {
  fmt,
  id,
  Select,
  Field,
  Modal,
  History,
  Split,
  Balance,
} from "./shared";
import { badges, level, levels, limits, rules, change } from "./rewards";
import { Planner, Review, Alerts } from "./planner";
export function Addons({ celebrate }) {
  return celebrate ? (
    <div className="confetti" key={celebrate} aria-hidden>
      {Array.from({ length: 36 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37) % 100) + "%",
            background: palette[i % 6],
            animationDelay: (i % 8) * 0.07 + "s",
          }}
        />
      ))}
    </div>
  ) : null;
}
const palette = [
  "#7853df",
  "#ff9866",
  "#51bfa7",
  "#f5c252",
  "#6894e6",
  "#db84c8",
];
export function Breakdown({ data, format }) {
  const list = Object.entries(data).sort((a, b) => b[1] - a[1]),
    total = list.reduce((v, r) => v + r[1], 0);
  let pos = 0;
  const stops = list
    .map(([, v], i) => {
      const start = pos;
      pos += (v * 100) / total;
      return palette[i % 6] + " " + start + "% " + pos + "%";
    })
    .join(",");
  return (
    <article>
      <h2>
        <ChartPie /> {format === cash ? tr("Harcama") : tr("Emek")}{" "}
        {tr("kategorileri")}
      </h2>
      {total ? (
        <div className="dist">
          <div
            className="ring"
            style={{ background: "conic-gradient(" + stops + ")" }}
          >
            <b>
              {list.length}
              <small>{unit("kategori", list.length)}</small>
            </b>
          </div>
          <section>
            {list.map(([k, v], i) => (
              <div className="line" key={k}>
                <i className="dot" style={{ background: palette[i % 6] }} />
                <span className="grow">{tr(k)}</span>
                <b>{format(v)}</b>
              </div>
            ))}
          </section>
        </div>
      ) : (
        <small>{tr("Ortak kayıt yok.")}</small>
      )}
    </article>
  );
}
function Quick({ s, save, me }) {
  return (
    <article>
      <h2>
        <Star /> {tr("Hızlı kayıt")}
      </h2>
      <strong>
        {s.people[me].avatar} {s.people[me].name}
      </strong>
      <div className="pair quick">
        {s.jobs
          .filter((j) => j.fav)
          .map((j) => (
            <button
              key={j.name}
              onClick={() =>
                save({
                  ...s,
                  rows: [
                    {
                      ...j,
                      date: today(),
                      type: "work",
                      id: id(),
                      note: "",
                      who: me,
                      wait: 0,
                      personal: false,
                    },
                    ...s.rows,
                  ],
                })
              }
            >
              <Plus />
              {tr(j.name)} <small>{time(j.minutes)}</small>
            </button>
          ))}
      </div>
      <small>
        {tr("Tek dokunuşla bugün için ekle. Favorileri profilden düzenle.")}
      </small>
    </article>
  );
}
export function Extra(ctx) {
  const { s, m, rows, slot, st, go } = ctx;
  const [all, A] = useState(false);
  if (slot === "header") return <Alerts {...ctx} />;
  if (slot === "history")
    return (
      <>
        <button onClick={() => A(true)}>
          {tr("Tümü")} <ChevronRight />
        </button>
        {all && (
          <Modal close={() => A(false)}>
            <Timeline
              {...ctx}
              open={(r) => {
                A(false);
                ctx.open(r);
              }}
            />
          </Modal>
        )}
      </>
    );
  const last = stats(s.rows.filter((r) => r.date.startsWith(month(m, -1))));
  const previousTotal = last.total + fixedMonth(s, month(m, -1)).pending;
  if (slot === "delta")
    return (
      <small>
        {previousTotal
          ? tr("Geçen aya göre") +
            " " +
            change(st.total + ctx.fixed.pending, previousTotal) +
            " · "
          : ""}
        {time(st.minutes)} {tr("emek")}
      </small>
    );
  if (slot === "expense")
    return (
      <>
        <ExpenseBars s={s} m={m} open={ctx.open} />
        <article>
          <h2>{tr("Devreden bakiye dahil")}</h2>
          <Balance
            s={s}
            st={stats(s.rows.filter((r) => r.date.slice(0, 7) <= m))}
          />
          <small>
            {tr(
              "Üstteki hesap yalnızca seçili ayı kapsar. Ödemeyi borçlu kişiden alacaklıya kaydedin.",
            )}
          </small>
        </article>
      </>
    );
  if (slot === "work")
    return (
      <>
        {m === month(today(), 0) && <Quick {...ctx} />}
        <Planner {...ctx} />
        <Breakdown data={st.labor} format={time} />
      </>
    );
  return (
    <>
      {m === month(today(), 0) && <Quick {...ctx} />}
      <Planner {...ctx} compact />
      <Review {...ctx} />
      <MonthBadges s={s} m={m} go={go} />
      {!!(st.total || st.minutes || ctx.fixed.pending) && (
        <>
          <ExpenseBars s={s} m={m} open={ctx.open} />
          <Breakdown data={st.labor} format={time} />
          <Trend mode={2} rows={rows.filter((r) => !r.personal)} />
        </>
      )}
    </>
  );
}
function MonthBadges({ s, m, go }) {
  return (
    <article>
      <h2>
        <Trophy /> {tr("Ayın rozetleri")}
      </h2>
      {s.people.map((p, i) => (
        <div key={i}>
          {p.avatar} {p.name}
          <small>
            {badges(s, today())
              .filter((b) => b.date.startsWith(m) && b.who === i)
              .map((b) => "🏅 " + tr(b.name))
              .join(" · ") || tr("Henüz yeni rozet yok")}
          </small>
        </div>
      ))}
      {go && (
        <button className="active" onClick={() => go(3)}>
          {tr("Grafikleri incele")} <ChevronRight />
        </button>
      )}
    </article>
  );
}

function Timeline({ s, open }) {
  const [date, D] = useState(""),
    [who, W] = useState(""),
    [type, T] = useState(""),
    [cat, C] = useState("");
  const rows = [...s.rows, ...badges(s, today())].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const filtered = rows.filter(
    (r) =>
      (!who || r.who === +who) &&
      (!type || r.type === type) &&
      (!date || r.date === date) &&
      (!cat || categoryKey(r.cat) === cat),
  );
  const [limit, L] = useState(40);
  return (
    <section className="timeline">
      <h2>{tr("Tüm hareketler")}</h2>
      <div className="pair">
        <Field
          label={tr("Tarih")}
          type="date"
          value={date}
          onChange={(e) => D(e.target.value)}
        />
        <Select
          label={tr("Kişi")}
          list={[
            { label: tr("Herkes"), value: "" },
            ...s.people.map((p, i) => ({ label: p.name, value: i })),
          ]}
          onChange={(e) => W(e.target.value)}
        />
        <Select
          label={tr("İşlem")}
          list={[
            tr("Tümü"),
            tr("Harcama"),
            tr("Ev işi"),
            tr("Ödeme"),
            tr("Rozet"),
          ].map((label, i) => ({
            label,
            value: ["", "expense", "work", "transfer", "badge"][i],
          }))}
          onChange={(e) => T(e.target.value)}
        />
        <Select
          label={tr("Kategori")}
          list={[
            { value: "", label: tr("Tümü") },
            ...[
              ...new Set(rows.map((r) => categoryKey(r.cat)).filter(Boolean)),
            ].map((value) => ({ value, label: tr(value) })),
          ]}
          onChange={(e) => C(e.target.value)}
        />
      </div>
      {filtered.slice(0, limit).map((r) =>
        r.type === "badge" ? (
          <small key={r.id}>
            🏅 {tr(r.name)} · {s.people[r.who].name} · {r.date}
          </small>
        ) : (
          <History key={r.id} s={s} rows={[r]} open={open} />
        ),
      )}
      {!filtered.length && <small>{tr("Sonuç yok.")}</small>}
      {filtered.length > limit && (
        <button onClick={() => L(limit + 40)}>{tr("Daha fazla")}</button>
      )}
    </section>
  );
}
function ranges(mode, date, rows) {
  const m = date.slice(0, 7),
    year = date.slice(0, 4);
  const monday = day(date, -((new Date(date).getUTCDay() + 6) % 7));
  return [
    [date, date],
    [monday, day(monday, 6)],
    [m + "-01", day(month(m, 1) + "-01", -1)],
    [year + "-01-01", year + "-12-31"],
    [rows.map((r) => r.date).sort()[0] || today(), today()],
  ][mode];
}
function Trend({ rows, mode }) {
  const groups = Object.groupBy(rows, (r) =>
    r.date.slice(0, mode >= 3 ? 7 : 10),
  );
  const list = Object.keys(groups)
    .sort()
    .map((k) => [k, stats(groups[k])]);
  const max = (key) => Math.max(1, ...list.map(([, st]) => st[key]));
  const [money, mins] = [max("total"), max("minutes")];
  return (
    <article className="wide">
      <h2>{tr("Katkı trendi")}</h2>
      <small>
        {tr("Mor · Harcama / Turuncu · Aktif süre / Ayrı ölçekler")}
      </small>
      <div className="trend">
        {list.map(([k, st]) => (
          <div key={k}>
            <small>{cash(st.total)}</small>
            <div>
              <i style={{ height: (st.total * 100) / money + "%" }} />
              <i style={{ height: (st.minutes * 100) / mins + "%" }} />
            </div>
            <small>{time(st.minutes)}</small>
            <b>{k.length === 7 ? k : fmt(k)}</b>
          </div>
        ))}
      </div>
      {!list.length && <small>{tr("Veri yok.")}</small>}
    </article>
  );
}
export function Insights({ s, open, save, m, toast, tab, setTab }) {
  const [mode, M] = useState(2),
    [date, D] = useState(m === today().slice(0, 7) ? today() : m + "-01");
  const [trendEnd, setTrendEnd] = useState(null);
  const [start, end] = ranges(mode, date, s.rows);
  const rows = s.rows
      .filter((r) => !r.personal && r.date >= start && r.date <= end)
      .sort((a, b) => a.date.localeCompare(b.date)),
    st = stats(rows);
  const days =
    1 +
    (Date.parse(end > today() ? today() : end) - Date.parse(start)) / 86400000;
  const works = rows.filter((r) => r.type === "work");
  const prev = stats(s.rows.filter((r) => r.date.startsWith(month(date, -1))));
  const current = stats(
    s.rows.filter((r) => r.date.startsWith(month(date, 0))),
  );
  const budgetUsed = current.total + fixedMonth(s, month(date, 0)).pending;
  const through = end > today() ? today() : end;
  const months =
    (+through.slice(0, 4) - start.slice(0, 4)) * 12 +
    Number(through.slice(5, 7)) -
    Number(start.slice(5, 7)) +
    1;
  let balance = stats(s.rows.filter((r) => r.date < start)).net;
  return (
    <>
      <div className="segments insight-tabs">
        {["Genel", "Harcamalar", "Emek analizi"].map((label, i) => (
          <button
            key={label}
            aria-pressed={tab === i}
            onClick={() => {
              setTrendEnd(null);
              setTab(i);
            }}
          >
            {tr(label)}
          </button>
        ))}
      </div>
      {tab === 1 ? (
        <Finance
          s={s}
          open={open}
          save={save}
          m={month(date, 0)}
          select={(period) =>
            D(period === today().slice(0, 7) ? today() : period + "-01")
          }
        />
      ) : (
        <>
          <article className="pair">
            <Select
              label={tr("Dönem")}
              list={[
                tr("Günlük"),
                tr("Haftalık"),
                tr("Aylık"),
                tr("Yıllık"),
                tr("Tüm zamanlar"),
              ].map((label, value) => ({ label, value }))}
              value={mode}
              onChange={(e) => {
                setTrendEnd(null);
                M(+e.target.value);
              }}
            />
            <Field
              label={tr("Referans tarihi")}
              type="date"
              value={date}
              max={today()}
              disabled={mode === 4}
              onChange={(e) => {
                setTrendEnd(null);
                if (e.target.value && e.target.value <= today())
                  D(e.target.value);
              }}
            />
          </article>
          <div className="grid">
            {tab === 0 ? (
              <>
                {mode === 2 && (
                  <Review
                    rows={rows}
                    s={s}
                    m={month(date, 0)}
                    st={st}
                    toast={toast}
                  />
                )}
                <article>
                  <h2>
                    {tr("Ödemeler")} <b>{cash(st.total)}</b>
                  </h2>
                  <Split s={s} st={st} />
                  <Balance s={s} st={st} />
                  <small>
                    {tr("Aylık ortalama")} {cash(Math.round(st.total / months))}{" "}
                    · {months} {unit("ay", months)}
                  </small>
                  {s.people.map((p, i) => (
                    <small key={i}>
                      {p.name} ·{" "}
                      {st.paid[i] >= st.due[i] ? tr("Fazla") : tr("Eksik")}{" "}
                      {cash(Math.abs(st.paid[i] - st.due[i]))}{" "}
                      {tr("· Gönderilen")} {cash(st.sent[i])}
                    </small>
                  ))}
                </article>
                {mode === 2 && <MonthBadges s={s} m={month(date, 0)} />}
                <Trend rows={rows} mode={mode} />
                <article>
                  <h2>{fmt(date, { month: "long", year: "numeric" })}</h2>
                  <small>
                    {tr("Önceki aya göre harcama")}{" "}
                    {change(
                      budgetUsed,
                      prev.total + fixedMonth(s, month(date, -1)).pending,
                    )}{" "}
                    {tr("· Emek")} {change(current.minutes, prev.minutes)}
                  </small>
                  <b>
                    {tr("Bütçe:")} {cash(budgetUsed)} /{" "}
                    {s.budget ? cash(s.budget) : tr("Belirlenmedi")}
                  </b>
                  {!!s.budget && (
                    <>
                      <progress max={s.budget} value={budgetUsed} />
                      <small>
                        {budgetUsed > s.budget ? tr("Aşım") : tr("Kalan")}{" "}
                        {cash(Math.abs(s.budget - budgetUsed))}
                      </small>
                    </>
                  )}
                </article>
                <article>
                  <h2>{tr("Bakiye geçmişi")}</h2>
                  <small>{tr("Önceki dönemler dahil · Alacaklı")}</small>
                  <div className="scroll">
                    {rows
                      .filter((r) => r.type !== "work")
                      .map((r) => {
                        balance += stats([r]).net;
                        return (
                          <small key={r.id}>
                            {r.date} ·{" "}
                            {balance
                              ? s.people[Number(balance < 0)].name +
                                " " +
                                cash(Math.abs(balance))
                              : tr("Dengede")}
                          </small>
                        );
                      })}
                  </div>
                </article>
                <article>
                  <Timeline s={s} open={open} />
                </article>
              </>
            ) : (
              <WorkReport
                s={s}
                rows={works}
                open={open}
                days={days}
                period={mode === 2 ? month(date, 0) : null}
                trendEnd={trendEnd}
                selectMonth={(key) => {
                  setTrendEnd(trendEnd ?? month(date, 0));
                  D(key === month(today(), 0) ? today() : key + "-01");
                  document
                    .querySelector(".labor-detail")
                    ?.scrollIntoView({ block: "start" });
                }}
              />
            )}
          </div>
        </>
      )}
    </>
  );
}
function download(text, ext) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], {
      type: ext === "csv" ? "text/csv;charset=utf-8" : "application/json",
    }),
  );
  a.download = "household-" + today() + "." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function Backup({ cloud, s, me, save, toast }) {
  function csv() {
    const keys = [
      "date",
      "type",
      "who",
      "cat",
      "name",
      "amount",
      "split",
      "minutes",
      "wait",
      "factor",
      "points",
      "personal",
      "note",
    ];
    const rows = s.rows.map((r) => ({
      ...r,
      who: s.people[r.who].name,
      amount: r.amount ? (r.amount / 100).toFixed(2) : "",
      points: r.minutes ? points(r) : "",
    }));
    const cell = (x) =>
      '"' +
      String(x ?? "")
        .replace(/^\s*[=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    download(
      "\ufeff" +
        [
          keys.join(";"),
          ...rows.map((r) => keys.map((k) => cell(r[k])).join(";")),
        ].join("\r\n"),
      "csv",
    );
  }
  return (
    <article>
      <h2>
        <Download /> {tr("Veriler")}
      </h2>
      <div className="pair">
        <button onClick={csv}>{tr("CSV indir")}</button>
        <button
          onClick={() =>
            cloud
              ? cloud.backup(s).catch(() => toast(tr("Yedek alınamadı.")))
              : location.assign("/api/backup")
          }
        >
          {tr("JSON yedek")}
        </button>
      </div>
      <small>
        {tr("JSON tüm kayıt ve ekleri içerir. Güvenli bir yerde saklayın.")}
      </small>
      <label>
        {tr("JSON yedeğini geri yükle")}
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files[0];
            e.target.value = "";
            if (!file) return;
            try {
              const state = JSON.parse(await file.text());
              validate(state);
              state.people[1 - me] = s.people[1 - me];
              const own = state.rows.filter((r) => r.who === me);
              state.rows = [...own, ...s.rows.filter((r) => r.who !== me)];
              validate(state);
              if (
                confirm(
                  own.length +
                    " " +
                    tr(
                      "kayıt geri yüklensin mi? Profiliniz, kendi kayıtlarınız, ortak planlar ve ayarlar değişir.",
                    ),
                )
              )
                await save(state);
            } catch {
              toast(tr("Geçersiz yedek."));
            }
          }}
        />
      </label>
    </article>
  );
}
export function Settings({ cloud, s, me, save, toast }) {
  const [index, I] = useState(0);
  const st = stats(s.rows),
    awards = badges(s, today()),
    j = s.jobs[index] || s.jobs[0];
  const [draft, U] = useState(null);
  const current = draft || j;
  function update(k, v) {
    U({ ...current, [k]: v });
  }
  return (
    <div className="grid">
      <article>
        <form
          key={JSON.stringify(s.people) + s.goal + s.split + s.fun + s.budget}
          onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.target));
            const budget = cents(f.budget);
            if (!Number.isFinite(budget))
              return toast(tr("Bütçe tutarını kontrol edin."));
            save({
              ...s,
              people: s.people.map((p, i) =>
                i !== me
                  ? p
                  : {
                      name: f["name" + i].trim(),
                      avatar: f["avatar" + i],
                      color: f["color" + i],
                    },
              ),
              budget,
              goal: +f.goal,
              split: +f.split,
              fun: !!f.fun,
            });
          }}
        >
          <h2>{tr("Ev halkı")}</h2>
          {s.people.map((p, i) =>
            i !== me ? (
              <small key={i}>
                {p.avatar} {p.name}
              </small>
            ) : (
              <section key={i}>
                <Field
                  name={"name" + i}
                  label={tr("Adım")}
                  maxLength={30}
                  required
                  defaultValue={p.name}
                />
                <div className="pair">
                  <Field
                    label="Avatar"
                    required
                    name={"avatar" + i}
                    maxLength={12}
                    defaultValue={p.avatar}
                  />
                  <Field
                    label={tr("Renk")}
                    name={"color" + i}
                    type="color"
                    defaultValue={p.color}
                  />
                </div>
              </section>
            ),
          )}
          <Field
            label={tr("Aylık bütçe (₺) · 0 ile kapat")}
            required
            inputMode="decimal"
            name="budget"
            defaultValue={s.budget / 100}
          />
          <small>
            {tr(
              "İlk kişinin yüzdesini girin. Kalan pay ikinci kişiye ayrılır.",
            )}
          </small>
          <div className="pair">
            <Field
              label={tr("Yeni harcama (%)")}
              name="split"
              type="number"
              required
              min="0"
              max="100"
              defaultValue={s.split}
            />
            <Field
              label={tr("Emek hedefi (%)")}
              name="goal"
              type="number"
              required
              min="0"
              max="100"
              defaultValue={s.goal}
            />
          </div>
          <label>
            <input type="checkbox" name="fun" defaultChecked={s.fun} />{" "}
            {tr("Rekabetçi mizah")}
          </label>
          <button className="primary">{tr("Profili kaydet")}</button>
        </form>
      </article>
      <article>
        <h2>{tr("Aktivite ayarları")}</h2>
        <Select
          label={tr("Aktivite seç")}
          list={[
            ...s.jobs.map((item, i) => ({
              value: i,
              label: (item.fav ? "★ " : "") + tr(item.name),
            })),
            { value: -1, label: tr("+ Yeni aktivite") },
          ]}
          value={index}
          onChange={(e) => {
            I(+e.target.value);
            U(
              +e.target.value === -1
                ? {
                    name: "",
                    cat: "",
                    minutes: 15,
                    factor: 1,
                    fav: false,
                    mental: false,
                  }
                : null,
            );
          }}
        />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const { categoryInput, ...activity } = current;
            const jobs =
              index < 0
                ? [...s.jobs, activity]
                : s.jobs.map((item, i) => (index === i ? activity : item));
            if (await save({ ...s, jobs })) {
              I(index < 0 ? jobs.length - 1 : index);
              U(null);
            }
          }}
        >
          <Field
            label={tr("İş adı")}
            required
            value={index < 0 ? current.name : tr(current.name)}
            readOnly={index >= 0}
            onChange={(e) => update("name", e.target.value)}
          />
          <Field
            label={tr("Kategori seç veya yaz")}
            list="cats"
            required
            value={draft?.categoryInput ?? tr(current.cat)}
            onChange={(e) => {
              const value = e.target.value;
              U({
                ...current,
                categoryInput: value,
                cat: s.jobs.find((job) => tr(job.cat) === value)?.cat ?? value,
              });
            }}
          />
          <datalist id="cats">
            {[...new Set(s.jobs.map((j) => j.cat))].map((k) => (
              <option key={k}>{tr(k)}</option>
            ))}
          </datalist>
          <Field
            label={tr("Varsayılan dakika")}
            type="number"
            required
            min="1"
            max="1440"
            value={current.minutes || ""}
            onChange={(e) => update("minutes", +e.target.value)}
          />
          <Select
            label={tr("Efor")}
            list={labels.map((label, i) => ({
              label: tr(label),
              value: effort[i],
            }))}
            value={current.factor}
            onChange={(e) => update("factor", +e.target.value)}
          />
          <label>
            <input
              type="checkbox"
              checked={current.fav}
              onChange={(e) => update("fav", e.target.checked)}
            />{" "}
            {tr("Favori")}
          </label>
          <label>
            <input
              type="checkbox"
              checked={current.mental}
              onChange={(e) => update("mental", e.target.checked)}
            />{" "}
            {tr("Zihinsel emek")}
          </label>
          <button className="primary">{tr("Aktiviteyi kaydet")}</button>
        </form>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.target;
            const category = categoryKey(form.category.value.trim());
            if (
              [...builtins, ...s.categories].some(
                (cat) => categoryKey(cat) === category || tr(cat) === category,
              )
            )
              return toast(tr("Kategori zaten var."));
            if (
              await save({
                ...s,
                categories: [...s.categories, form.category.value.trim()],
              })
            )
              form.reset();
          }}
        >
          <Field
            name="category"
            label={tr("Yeni harcama kategorisi")}
            required
          />
          <button className="active">{tr("Kategori ekle")}</button>
        </form>
      </article>
      <article>
        <h2>
          <Trophy /> {tr("Başarılar")}
        </h2>
        {s.people.map((p, i) => (
          <section key={i}>
            <b>
              {p.avatar} {p.name} · {tr(levels[level(st.score[i])])}
            </b>
            <small>
              {cash(st.paid[i])} · {time(st.mins[i])} · {num(st.score[i])}{" "}
              {unit("puan", st.score[i])}
            </small>
            <small>
              {awards
                .filter((a) => a.who === i)
                .map((a) => "🏅 " + tr(a.name))
                .join(" · ") || tr("Henüz rozet yok")}
            </small>
          </section>
        ))}
        <details>
          <summary>{tr("Seviye ve rozet koşulları")}</summary>
          {levels.map((name, i) => (
            <p key={name}>
              {limits[i]} {tr("puan ·")} {tr(name)}
            </p>
          ))}
          {Object.entries(rules).map(([k, v]) => (
            <small key={k}>
              {tr(k)} · {tr(v)}
            </small>
          ))}
        </details>
      </article>
      {cloud && <PushSettings push={cloud.push} />}
      <Backup me={me} cloud={cloud} s={s} save={save} toast={toast} />
    </div>
  );
}
