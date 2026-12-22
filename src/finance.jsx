import React, { useState, useMemo } from "react";
import {
  ChevronRight,
  ChartNoAxesColumn,
  CalendarDays,
  Wallet,
  Lightbulb,
  Tags,
} from "lucide-react";
import {
  cash,
  cents,
  month,
  spendingYears,
  day,
  pct,
  stats,
  spendingMonth,
  spendingRange,
  expenseKind,
} from "./model";
import { tr, percent, locale } from "./locale";
import { change } from "./rewards";
import { Field, fmt, Modal, History, Split, MemberShares } from "./shared";
import { categoryIcon, kinds } from "./categories";
import { CategoryPicker } from "./CategoryPicker";

const colors = { fixed: "#7953df", variable: "#f68c52", periodic: "#40b59e" };
const keys = Object.keys(kinds);
const monthLabel = (m) => fmt(m + "-01", { year: "numeric", month: "long" });
function Segments({ items, value, select }) {
  return (
    <div className="segments">
      {items.map(([key, label]) => (
        <button
          key={key}
          aria-pressed={value === key}
          onClick={() => select(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
function categoryColor(cat) {
  let hash = 0;
  for (const c of cat) hash = (hash * 31 + c.codePointAt(0)) % 360;
  if (cat === "Kira") return colors.fixed;
  if (cat === "Market") return "#28a77b";
  if (cat === "Akaryakıt") return "#3979dc";
  return "hsl(" + hash + " 63% 55%)";
}
function totalOf(entries) {
  return entries.reduce((sum, e) => sum + e.amount, 0);
}
function Line({ label, children }) {
  return (
    <span className="line">
      <span className="grow">{label}</span>
      <b>{children}</b>
    </span>
  );
}
function Detail({ s, open, close, title, entries, previous, series }) {
  const paid = entries
    .filter((e) => e.row)
    .map((e) => e.row)
    .sort((a, b) => b.date.localeCompare(a.date));
  const st = stats(paid);
  const total = totalOf(entries);
  const max = Math.max(1, ...(series ?? []).map((x) => x.amount));
  return (
    <Modal close={close}>
      <section className="report-detail">
        <h2>{title}</h2>
        <h1>{cash(total)}</h1>
        {previous !== undefined && (
          <Line label={tr("Geçen ay")}>
            {cash(previous)} · {change(total, previous)}
          </Line>
        )}
        {series && (
          <>
            <small>{tr("Son 6 ay")} · ₺</small>
            <div className="mini-series">
              {series.map(({ m, amount }) => (
                <div key={m}>
                  <small title={cash(amount)}>{compact(amount)}</small>
                  <i style={{ height: Math.max(1, (amount * 60) / max) }} />
                  <small>{fmt(m + "-01", { month: "short" })}</small>
                </div>
              ))}
            </div>
          </>
        )}
        {entries
          .filter((e) => e.bill)
          .map(({ bill }) => (
            <Line
              key={bill.key}
              label={bill.name + " · " + tr("Ödeme bekliyor")}
            >
              {cash(bill.amount)}
            </Line>
          ))}
        {!!paid.length && (
          <>
            <Line label={tr("İşlem sayısı")}>{paid.length}</Line>
            <Line label={tr("Ortalama ödeme")}>
              {cash(Math.round(st.total / paid.length))}
            </Line>
            <h2>{tr("Kim ödedi?")}</h2>
            <Split s={s} st={st} />
            <History
              s={s}
              rows={paid}
              open={(row) => {
                close();
                open(row);
              }}
            />
          </>
        )}
      </section>
    </Modal>
  );
}

export function ExpenseBars({ s, m, open, report, range }) {
  const [kind, setKind] = useState("all"),
    [selected, pick] = useState(null),
    [all, expand] = useState(false);
  const data = report ?? spendingMonth(s, m);
  const matches = (e) => kind === "all" || e.kind === kind;
  const entries = data.entries.filter(matches);
  const byCat = Object.groupBy(entries, (e) => e.cat);
  const list = Object.entries(byCat)
    .map(([cat, items]) => [cat, totalOf(items)])
    .sort((a, b) => b[1] - a[1]);
  const total = totalOf(entries);
  const series =
    selected && !range
      ? Array.from({ length: 6 }, (_, i) => {
          const period = month(m, i - 5);
          return {
            m: period,
            amount: totalOf(
              spendingMonth(s, period).entries.filter(
                (e) => matches(e) && e.cat === selected,
              ),
            ),
          };
        })
      : null;
  return (
    <article className="expense-bars">
      <h2>
        <Tags />
        {tr("Harcama kategorileri")}
      </h2>
      <Segments
        value={kind}
        select={setKind}
        items={[["all", tr("Tümü")], ...keys.map((k) => [k, tr(kinds[k])])]}
      />
      <Line label={range ? tr("Seçili dönem") : monthLabel(m)}>
        {cash(total)}
      </Line>
      {entries.some((e) => e.bill) && (
        <small>{tr("Bekleyen düzenli giderler dahil")}</small>
      )}
      {list.slice(0, all ? undefined : 5).map(([cat, amount]) => (
        <button key={cat} className="category-row" onClick={() => pick(cat)}>
          <span className="line">
            <span className="grow">
              {categoryIcon(cat)} {tr(cat)}
            </span>
            <b>{cash(amount)}</b>
            <ChevronRight size={15} />
          </span>
          <span className="line">
            <span className="bar grow">
              <i
                style={{
                  background: categoryColor(cat),
                  width: (100 * amount) / total + "%",
                }}
              />
            </span>
            <small>{percent(pct(amount, total))}</small>
          </span>
          {byCat[cat].some((e) => e.row) && (
            <MemberShares
              people={s.people}
              values={
                stats(byCat[cat].flatMap((e) => (e.row ? [e.row] : []))).paid
              }
              format={cash}
            />
          )}
          {byCat[cat].some((e) => e.bill) && (
            <small>
              {tr("Bekleyen")} ·{" "}
              {cash(totalOf(byCat[cat].filter((e) => e.bill)))}
            </small>
          )}
        </button>
      ))}
      {!list.length && <small>{tr("Ortak kayıt yok.")}</small>}
      {list.length > 5 && (
        <button className="active" onClick={() => expand(!all)}>
          {all
            ? tr("Daha az göster")
            : tr("Tüm kategorileri gör") + " (" + list.length + ")"}
        </button>
      )}
      {selected && (
        <Detail
          s={s}
          open={open}
          title={tr(selected)}
          entries={byCat[selected] ?? []}
          previous={series?.[4].amount}
          series={series}
          close={() => pick(null)}
        />
      )}
    </article>
  );
}

function Mix({ report }) {
  let pos = 0;
  const fill = keys.map((k) => {
    const start = pos;
    pos += (100 * report.totals[k]) / (report.total || 1);
    return colors[k] + " " + start + "% " + pos + "%";
  });
  return (
    <article>
      <h2>{tr("Gider dağılımı")}</h2>
      <div className="dist cost-mix">
        <div
          className="ring"
          aria-hidden="true"
          style={{
            background: report.total
              ? "conic-gradient(" + fill.join(",") + ")"
              : "var(--line)",
          }}
        >
          <b>
            {percent(pct(report.totals.fixed, report.total))}
            <small>{tr("Sabit")}</small>
          </b>
        </div>
        <section>
          {keys.map((k) => (
            <div key={k}>
              <Line
                label={
                  <>
                    <i className="dot" style={{ background: colors[k] }} />{" "}
                    {tr(kinds[k])}
                  </>
                }
              >
                {percent(pct(report.totals[k], report.total))}
              </Line>
              <small>{cash(report.totals[k])}</small>
            </div>
          ))}
        </section>
      </div>
    </article>
  );
}

function Highlights({ reports }) {
  const current = reports.at(-1),
    prev = reports.at(-2);
  const highest = [...current.categories]
    .filter(([cat]) => prev.categories.has(cat))
    .map(([cat, total]) => [cat, total - prev.categories.get(cat)])
    .sort((a, b) => b[1] - a[1])[0];
  const recent = reports.slice(-4, -1);
  const subscriptions = totalOf(
    current.entries.filter(
      (e) => e.kind === "fixed" && e.cat === "Abonelikler",
    ),
  );
  return (
    <article>
      <h2>
        <Lightbulb />
        {tr("Ayın öne çıkanları")}
      </h2>
      {prev.total > 0 ? (
        <Line label={tr("Sabit gider farkı")}>
          {current.totals.fixed >= prev.totals.fixed ? "+" : "−"}
          {cash(Math.abs(current.totals.fixed - prev.totals.fixed))}
        </Line>
      ) : (
        <small>{tr("Önceki ayda karşılaştırılacak gider yok.")}</small>
      )}
      {highest?.[1] > 0 && (
        <Line label={tr("En çok artan") + " · " + tr(highest[0])}>
          +{cash(highest[1])}
        </Line>
      )}
      {recent.every((x) => x.total > 0) && (
        <Line label={tr("Önceki 3 ayın ortalaması")}>
          {cash(Math.round(recent.reduce((v, x) => v + x.total, 0) / 3))}
        </Line>
      )}
      {!!subscriptions && (
        <Line label={tr("Sabit aboneliklerin yıllık karşılığı")}>
          {cash(subscriptions * 12)}
        </Line>
      )}
      {current.forecast !== null && (
        <>
          <Line label={tr("Ay sonu tahmini")}>{cash(current.forecast)}</Line>
          <small>
            {tr(
              "Düzenli giderler bir kez sayılır. Yalnızca plansız değişken harcamaların günlük ortalaması ay sonuna kadar uzatılır.",
            )}
          </small>
        </>
      )}
    </article>
  );
}

function compact(amount) {
  return new Intl.NumberFormat(locale(), {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(amount / 100);
}
function Comparison({ s, reports, select }) {
  const [count, setCount] = useState(6);
  const annual = count === "year";
  const m = reports.at(-1).m;
  const list = annual ? spendingYears(s, m) : reports.slice(-count);
  const max = Math.max(1, ...list.map((r) => r.total));
  return (
    <article className="wide">
      <h2>
        <ChartNoAxesColumn />
        {tr("Aylık karşılaştırma")} · ₺
      </h2>
      <Segments
        items={[
          ...[3, 6, 12].map((n) => [n, n + " " + tr("ay")]),
          ["year", tr("Yıllık")],
        ]}
        value={count}
        select={setCount}
      />
      <div className="legend">
        {keys.map((k) => (
          <small key={k}>
            <i className="dot" style={{ background: colors[k] }} />{" "}
            {tr(kinds[k])}
          </small>
        ))}
      </div>
      <div
        className={"columns " + (count === 12 ? "rolling" : "")}
        key={count}
        ref={(node) => {
          if (node) node.scrollLeft = node.scrollWidth;
        }}
      >
        {list.map((r) => (
          <button
            key={r.m}
            disabled={annual}
            onClick={() => {
              select(r.m);
              document
                .querySelector(".report-month")
                ?.scrollIntoView({ block: "start" });
            }}
            aria-label={[
              annual ? r.m : monthLabel(r.m),
              cash(r.total),
              ...keys.map((k) => tr(kinds[k]) + " " + cash(r.totals[k])),
            ].join(", ")}
          >
            <small>{list.length <= 3 ? cash(r.total) : compact(r.total)}</small>
            <span>
              {keys.map((k) => (
                <i
                  key={k}
                  style={{
                    height: (100 * r.totals[k]) / max + "%",
                    background: colors[k],
                  }}
                />
              ))}
            </span>
            <b>{annual ? r.m : fmt(r.m + "-01", { month: "short" })}</b>
          </button>
        ))}
      </div>
      {annual ? (
        <>
          <small>
            {tr("Yıl başından seçilen ayın sonuna kadar")} ·{" "}
            {fmt(m + "-01", { month: "long" })}
          </small>
          {list.map((r) => (
            <div key={r.m}>
              <Line label={r.m}>{cash(r.total)}</Line>
              <small>
                {keys
                  .map((k) => tr(kinds[k]) + " " + cash(r.totals[k]))
                  .join(" · ")}
              </small>
            </div>
          ))}
        </>
      ) : (
        <small>{tr("Bir ay seçerek ayrıntılarını görebilirsin.")}</small>
      )}
    </article>
  );
}

function SpendingCalendar({ report, s, open }) {
  const [hide, setHide] = useState(false),
    [date, pick] = useState("");
  const rows = report.rows.filter((r) => !hide || expenseKind(r) !== "fixed");
  const dates = Object.groupBy(rows, (r) => r.date);
  const totals = Object.entries(dates)
    .map(([key, items]) => [key, stats(items).total])
    .sort((a, b) => b[1] - a[1]);
  const start = report.m + "-01";
  const weekend = stats(
    rows.filter((r) => [6, 0].includes(new Date(r.date).getUTCDay())),
  ).total;
  return (
    <article>
      <h2>
        <CalendarDays />
        {tr("Harcama takvimi")}
      </h2>
      <label>
        <input
          type="checkbox"
          checked={hide}
          onChange={(e) => setHide(e.target.checked)}
        />{" "}
        {tr("Sabit giderleri gizle")}
      </label>
      <div className="spend-days">
        {Array.from({ length: 7 }, (_, i) => (
          <small key={i}>
            {fmt(day("2024-01-01", i), { weekday: "short" })}
          </small>
        ))}
        {Array.from({ length: report.days }, (_, i) => {
          const d = day(start, i),
            amount = stats(dates[d] ?? []).total;
          const level = amount
            ? Math.ceil(4 * Math.sqrt(amount / totals[0][1]))
            : 0;
          const name = fmt(d) + " · " + cash(amount);
          return (
            <button
              key={d}
              disabled={!amount}
              title={name}
              aria-label={name}
              data-level={level}
              style={
                i
                  ? {}
                  : {
                      gridColumnStart:
                        ((new Date(start).getUTCDay() + 6) % 7) + 1,
                    }
              }
              onClick={() => pick(d)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <small>{tr("Koyu günlerde daha çok ödeme yapıldı.")}</small>
      <Line label={tr("Harcamasız gün")}>{report.elapsed - totals.length}</Line>
      {!!totals.length && (
        <Line label={tr("En yüksek gün") + " · " + fmt(totals[0][0])}>
          {cash(totals[0][1])}
        </Line>
      )}
      <Line label={tr("Hafta sonu")}>{cash(weekend)}</Line>
      {date && (
        <Detail
          title={fmt(date)}
          s={s}
          open={open}
          entries={(dates[date] ?? []).map((row) => ({
            row,
            amount: row.amount,
          }))}
          close={() => pick("")}
        />
      )}
    </article>
  );
}

function Limits({ s, save, report }) {
  const limits = s.categoryLimits ?? {};
  const [editing, edit] = useState(""),
    [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    const amount = cents(new FormData(e.currentTarget).get("limit"));
    if (!Number.isInteger(amount))
      return setError(tr("Geçerli bir tutar girin. Örnek: 125,50"));
    const next = { ...limits };
    if (amount) next[editing] = amount;
    else delete next[editing];
    if (await save({ ...s, categoryLimits: next })) edit("");
    else setError(tr("Kaydedilemedi. Alanları kontrol edin."));
  }
  return (
    <article id="category-limits">
      <h2>{tr("Kategori bütçeleri")}</h2>
      {Object.entries(limits).map(([cat, limit]) => {
        const amount = report.categories.get(cat) ?? 0;
        return (
          <button
            className="limit-row"
            key={cat}
            onClick={() => {
              setError("");
              edit(cat);
            }}
          >
            <Line label={tr(cat)}>{percent(pct(amount, limit))}</Line>
            <progress value={amount} max={limit} />
            <small>
              {cash(amount)} / {cash(limit)} ·{" "}
              {amount > limit ? tr("Aşım") : tr("Kalan")}{" "}
              {cash(Math.abs(limit - amount))}
            </small>
          </button>
        );
      })}
      <button
        className="active"
        onClick={() => {
          setError("");
          edit("Market");
        }}
      >
        {tr("Limit belirle")}
      </button>
      <small>{tr("Limitler ortaktır ve tüm aylar için geçerlidir.")}</small>
      {editing && (
        <Modal close={() => edit("")}>
          <form onSubmit={submit}>
            <h2>{tr("Kategori bütçesi")}</h2>
            <CategoryPicker s={s} value={editing} onChange={edit} />
            <Field
              key={editing}
              name="limit"
              inputMode="decimal"
              required
              label={tr("Aylık limit (₺) · 0 ile kaldır")}
              defaultValue={limits[editing] ? limits[editing] / 100 : ""}
            />
            {error && <small role="status">{error}</small>}
            <button className="primary">{tr("Kaydet")}</button>
          </form>
        </Modal>
      )}
    </article>
  );
}

export function Finance({ s, save, open, m, select, range }) {
  const reports = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => spendingMonth(s, month(m, i - 11))),
    [s, m],
  );
  const r = range ? spendingRange(s, ...range) : reports.at(-1),
    prev = reports.at(-2);
  return (
    <>
      <div className="grid finance">
        <article className="money-summary">
          <h2>
            <Wallet />
            {tr("Toplam ortak gider")}
          </h2>
          <h1>{cash(r.total)}</h1>
          {!range && (
            <small>
              {tr("Geçen ay")} · {cash(prev.total)}{" "}
              {prev.total > 0 && " · " + change(r.total, prev.total)}
            </small>
          )}
          <Line label={tr("Ödendi")}>{cash(r.total - r.pending)}</Line>
          <Line label={tr("Bekleyen düzenli giderler")}>{cash(r.pending)}</Line>
          {!range &&
            (s.budget > 0 ? (
              <>
                <progress value={r.total} max={s.budget} />
                <Line label={tr("Aylık bütçe")}>{cash(s.budget)}</Line>
                <Line label={r.remaining < 0 ? tr("Aşım") : tr("Kalan")}>
                  {cash(Math.abs(r.remaining))}
                </Line>
                {r.daily !== null && (
                  <Line label={tr("Günlük harcanabilir")}>{cash(r.daily)}</Line>
                )}
              </>
            ) : (
              <small>{tr("Profilde aylık bütçe belirleyebilirsin.")}</small>
            ))}
        </article>
        <Mix report={r} />
        <ExpenseBars s={s} m={m} open={open} report={r} range={range} />
        {!range && (
          <>
            <Highlights reports={reports} />
            <Comparison s={s} reports={reports} select={select} />
          </>
        )}
        <article>
          <h2>
            {tr("Kim ödedi?")}
            <b>{cash(r.total - r.pending)}</b>
          </h2>
          <Split s={s} st={stats(r.rows)} />
        </article>
        {!range && (
          <>
            <Limits s={s} report={r} save={save} />
            <SpendingCalendar key={m} report={r} s={s} open={open} />
          </>
        )}
        <article>
          <h2>{tr("En büyük ödemeler")}</h2>
          <History
            s={s}
            open={open}
            rows={[...r.rows].sort((a, b) => b.amount - a.amount).slice(0, 5)}
          />
        </article>
      </div>
    </>
  );
}
