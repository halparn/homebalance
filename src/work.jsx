import { ranked } from "./rewards";
import React, { useState } from "react";
import { CalendarDays, Clock3, Sparkles } from "lucide-react";
import {
  effort,
  labels,
  points,
  num,
  repeats,
  today,
  time,
  pct,
  laborReport,
  laborTrend,
  stats,
} from "./model";
import { tr, unit, percent } from "./locale";
import { Field, Select, History, fmt, MemberShares } from "./shared";

const score = (n) => num(n) + " " + unit("puan", n);

export function WorkFields({ jobs, job, choose, record, task, personal }) {
  const [minutes, setMinutes] = useState(job.minutes);
  const [factor, setFactor] = useState(job.factor);
  const [repeat, setRepeat] = useState(0);
  const options =
    record.id && !jobs.some((j) => j.name === record.name)
      ? [record, ...jobs]
      : jobs;
  const earned = points({ minutes: +minutes, factor });
  return (
    <>
      <Select
        name="job"
        label={tr("Aktivite")}
        list={options.map((j) => ({
          value: j.name,
          label: tr(j.cat) + " · " + tr(j.name),
        }))}
        value={job.name}
        onChange={(e) => {
          const next =
            e.target.value === record.name
              ? record
              : jobs.find((j) => j.name === e.target.value);
          choose(next);
          setMinutes(next.minutes);
          setFactor(next.factor);
        }}
      />
      <section className="work-time">
        <div className="heading">
          <strong>
            <Clock3 /> {tr(task ? "Tahmini süre" : "Aktif süre")}
          </strong>
          <small>{tr(job.mental ? "Zihinsel emek" : "Fiziksel")}</small>
        </div>
        <div className={task ? "" : "pair"}>
          <Field
            label={tr("Aktif (dk)")}
            type="number"
            inputMode="numeric"
            required
            min={1}
            max={1440}
            name="minutes"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
          <div hidden={task}>
            <Field
              label={tr("Bekleme (dk)")}
              type="number"
              inputMode="numeric"
              min={0}
              max={1440}
              name="wait"
              disabled={task}
              defaultValue={record.wait || 0}
            />
          </div>
        </div>
        <Select
          name="factor"
          label={tr("Efor")}
          list={effort.map((v, i) => ({
            value: v,
            label: tr(labels[i]) + " × " + num(v),
          }))}
          value={factor}
          onChange={(e) => setFactor(+e.target.value)}
        />
        <output className="heading">
          <small>{tr(task ? "Tamamlandığında" : "Ortak emek")}</small>
          <b>
            {personal
              ? score(0)
              : +minutes > 0 && +minutes <= 1440 && Number.isInteger(+minutes)
                ? num(+minutes) + " × " + num(factor) + " = " + score(earned)
                : "—"}
          </b>
        </output>
      </section>
      {!record.id && (
        <fieldset disabled={!task} hidden={!task} className="entry-fields">
          <section className="schedule-fields">
            <h3>
              <CalendarDays />
              {tr("Görev takvimi")}
            </h3>
            <Field
              label={tr("Görev tarihi")}
              type="date"
              required
              name="due"
              defaultValue={today()}
            />
            <Select
              name="repeat"
              label={tr("Tekrar")}
              list={repeats.map((label, value) => ({
                value,
                label: tr(label),
              }))}
              value={repeat}
              onChange={(e) => setRepeat(+e.target.value)}
            />
            {repeat > 0 && (
              <label>
                <input name="rotate" type="checkbox" />{" "}
                {tr("Her tekrarda kişiyi değiştir")}
              </label>
            )}
            <small>
              {tr("Görev tamamlanınca bu süre ve efor kaydedilir.")}
            </small>
          </section>
        </fieldset>
      )}
    </>
  );
}

export function WorkReport({
  s,
  rows,
  open,
  days,
  period,
  trendEnd,
  selectMonth,
}) {
  const [person, setPerson] = useState(-1);
  const [kind, setKind] = useState("all");
  const [group, setGroup] = useState("cat");
  const { entries, summary, waiting, groups, activeDays } = laborReport(
    rows,
    person,
    kind,
    group,
  );
  const total = stats(rows);
  const trend = period
    ? laborTrend(s.rows, trendEnd ?? period, person, kind)
    : [];
  const max = Math.max(1, ...trend.map((t) => t.total));
  return (
    <>
      <article className="labor-summary">
        <h2>
          <Sparkles />
          {tr("Emek dağılımı")}
        </h2>
        <small>
          {tr("Ortak emek")} · {score(total.points)}
        </small>
        <small>{tr("Aktif süre payı")}</small>
        <MemberShares people={s.people} values={total.mins} format={time} />
        <small>{tr("Emek puanı payı")}</small>
        <MemberShares people={s.people} values={total.score} format={score} />
        <div className="pair">
          {s.people.map((p, i) => (
            <div key={i} className="labor-goal">
              <b>{p.name}</b>
              <small>
                {tr("Hedef")} {percent(i ? 100 - s.goal : s.goal)} ·{" "}
                {total.count[i]} {unit("iş", total.count[i])}
              </small>
              <small>
                {tr("En sık")} ·{" "}
                {tr(
                  ranked(
                    rows.filter((r) => r.who === i),
                    (r) => r.cat,
                  )[0]?.[0] ?? "—",
                )}
              </small>
              <small>
                {tr("Zihinsel emek")} ·{" "}
                {time(
                  rows.reduce(
                    (sum, r) =>
                      sum +
                      (r.type === "work" &&
                      !r.personal &&
                      r.who === i &&
                      r.mental
                        ? r.minutes
                        : 0),
                    0,
                  ),
                )}
              </small>
            </div>
          ))}
        </div>
      </article>
      <article className="labor-detail">
        <h2>
          <Clock3 />
          {tr("Emek ayrıntıları")}
        </h2>
        {period && (
          <small>
            {fmt(period + "-01", { month: "long", year: "numeric" })}
          </small>
        )}
        <div className="segments">
          {[-1, 0, 1].map((i) => (
            <button
              key={i}
              aria-pressed={person === i}
              onClick={() => setPerson(i)}
            >
              {i < 0 ? tr("Tümü") : s.people[i].name}
            </button>
          ))}
        </div>
        <div className="segments">
          {["all", "physical", "mental"].map((v, i) => (
            <button
              key={v}
              aria-pressed={kind === v}
              onClick={() => setKind(v)}
            >
              {tr(["Tümü", "Fiziksel", "Zihinsel"][i])}
            </button>
          ))}
        </div>
        <div className="labor-totals">
          <small>
            {tr("Aktif süre")} · {entries.length} {unit("iş", entries.length)}
          </small>
          <h1>{time(summary.minutes)}</h1>
          <strong>
            {score(summary.points)} · {activeDays}{" "}
            {unit("aktif gün", activeDays)}
          </strong>
          <small>
            {tr("Bekleme")} · {time(waiting)}
          </small>
        </div>
        <div className="pair">
          <small>
            {tr("Fiziksel")} · {time(summary.minutes - summary.mental)}
          </small>
          <small>
            {tr("Zihinsel")} · {time(summary.mental)}
          </small>
        </div>
        <small>
          {tr("Günlük")} {num(summary.minutes / days)} {tr("dk · Haftalık")}{" "}
          {num((summary.minutes * 7) / days)} {tr("dk")}
        </small>
      </article>
      <article
        className={"labor-groups" + (period ? "" : " wide")}
        key={person + kind + group}
      >
        <h2>{tr("Aktif süre dağılımı")}</h2>
        <div className="segments">
          {["cat", "name", "date"].map((v, i) => (
            <button
              key={v}
              aria-pressed={v === group}
              onClick={() => setGroup(v)}
            >
              {tr(["Kategori", "Aktivite", "Gün"][i])}
            </button>
          ))}
        </div>
        {!groups.length && <small>{tr("İş kaydı yok")}</small>}
        {groups.map(({ key, items, minutes, points }) => (
          <details key={key}>
            <summary>
              <span className="heading">
                <strong>
                  {group === "date"
                    ? fmt(key, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : tr(key)}
                </strong>
                <b>{time(minutes)}</b>
              </span>
              <span className="bar">
                <i style={{ width: (minutes * 100) / summary.minutes + "%" }} />
              </span>
              <MemberShares
                people={s.people}
                values={stats(items).mins}
                format={time}
              />
              <small>
                {items.length} {unit("iş", items.length)} · {score(points)} ·{" "}
                {percent(pct(minutes, summary.minutes))}
              </small>
            </summary>
            <History s={s} rows={items} open={open} />
          </details>
        ))}
      </article>
      {period && (
        <article className="labor-trend">
          <h2>
            <CalendarDays />
            {tr("Son 6 ay")}
          </h2>
          <small>
            {tr("Aktif süre")} · {tr("Ayı seçerek ayrıntıları incele.")}
          </small>
          <div className="heading">
            {s.people.map(
              (p, i) =>
                (person === -1 || person === i) && (
                  <small key={i}>
                    <i style={{ background: p.color }} />
                    {p.name}
                  </small>
                ),
            )}
          </div>
          {trend.map((t) => (
            <button
              type="button"
              key={t.key}
              aria-pressed={period === t.key}
              onClick={() => selectMonth(t.key)}
            >
              <span className="heading">
                <b>{fmt(t.key + "-01", { month: "short", year: "numeric" })}</b>
                <span>{time(t.total)}</span>
              </span>
              <span className="bar">
                {t.minutes.map(
                  (n, i) =>
                    n > 0 && (
                      <i
                        key={i}
                        style={{
                          width: (n * 100) / max + "%",
                          background: s.people[i].color,
                        }}
                      />
                    ),
                )}
              </span>
              {person === -1 && t.total > 0 && (
                <small>
                  {s.people
                    .map((p, i) => p.name + " " + time(t.minutes[i]))
                    .join(" · ")}
                </small>
              )}
            </button>
          ))}
        </article>
      )}
    </>
  );
}

export function LaborCategories({ s, rows, open }) {
  const { groups } = laborReport(rows);
  const [expanded, setExpanded] = useState(null);
  return (
    <article className="labor-groups">
      <h2>
        <Sparkles /> {tr("Emek kategorileri")}
      </h2>
      <small>{tr("Aktif süre payı")}</small>
      {groups.length === 0 && <small>{tr("Ortak kayıt yok.")}</small>}
      {groups.map(({ key, items, minutes }) => (
        <details
          key={key}
          open={expanded === key}
          onToggle={(e) => {
            if (e.currentTarget.open) setExpanded(key);
            else setExpanded((current) => (current === key ? null : current));
          }}
        >
          <summary>
            <span className="heading">
              <strong>{tr(key)}</strong>
              <b>{time(minutes)}</b>
            </span>
            <MemberShares
              people={s.people}
              values={stats(items).mins}
              format={time}
            />
          </summary>
          {expanded === key && <History s={s} rows={items} open={open} />}
        </details>
      ))}
    </article>
  );
}
