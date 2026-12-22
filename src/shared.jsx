import { unit, tr, locale, percent } from "./locale.js";
import React, { useEffect, useRef } from "react";
import {
  X,
  Scale,
  CalendarDays,
  Sparkles,
  ArrowRightLeft,
  ReceiptText,
  ChevronRight,
} from "lucide-react";
import { num, pct, time, cash } from "./model.js";
export const fmt = (date, opts = { day: "numeric", month: "short" }) =>
  new Date(date).toLocaleDateString(locale(), { ...opts, timeZone: "UTC" });
export const id = () => crypto.randomUUID();

export function People({ s, value, onChange }) {
  return (
    <div className="pair">
      {s.people.map((p, i) => (
        <button
          type="button"
          key={i}
          aria-pressed={value === i}
          className={value === i ? "active" : ""}
          onClick={() => onChange(i)}
        >
          {p.avatar} {p.name}
        </button>
      ))}
    </div>
  );
}
export function Field({ label, ...props }) {
  return (
    <label>
      {label}
      <input {...props} />
    </label>
  );
}
export function Select({ label, list, ...props }) {
  return (
    <label>
      {label}
      <select {...props}>
        {list.map((v, i) => (
          <option key={i} value={v.value ?? v}>
            {v.label ?? v}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Modal({ close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
    return () => ref.current?.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <button className="close" onClick={close} aria-label={tr("Kapat")}>
        <X />
      </button>
      {children}
    </dialog>
  );
}
export function Split({ s, st, work = false }) {
  const a = work ? st.score : st.paid,
    total = a[0] + a[1];
  return (
    <>
      <div className="bar">
        {!!total &&
          s.people.map((p, i) => (
            <i
              key={i}
              style={{ width: (a[i] * 100) / total + "%", background: p.color }}
            />
          ))}
      </div>
      {s.people.map((p, i) => (
        <div className="line" key={i}>
          <b className="avatar" style={{ background: p.color + "26" }}>
            {p.avatar}
          </b>
          <div className="grow">
            {p.name}
            <small>
              {work
                ? time(st.mins[i]) +
                  " · " +
                  percent(pct(st.mins[i], st.minutes))
                : tr("Pay") + " " + cash(st.due[i])}
            </small>
          </div>
          <strong>
            {work ? num(a[i]) + " " + unit("puan", a[i]) : cash(a[i])}
          </strong>
          <small style={{ color: p.color }}>
            {total
              ? percent(i ? 100 - pct(a[0], total) : pct(a[0], total))
              : "—"}
          </small>
        </div>
      ))}
    </>
  );
}
export function Balance({ s, st }) {
  const i = Number(st.net < 0);
  return (
    <div className="balance">
      <Scale />
      {st.net
        ? s.people[1 - i].name +
          " → " +
          s.people[i].name +
          " · " +
          cash(Math.abs(st.net))
        : tr("Hesap dengede")}
    </div>
  );
}
export function History({ s, rows, open }) {
  return rows.length ? (
    rows.map((r) => (
      <button className="line history" key={r.id} onClick={() => open(r)}>
        <span className={"badge " + r.type}>
          {r.type === "work" ? (
            <Sparkles />
          ) : r.type === "transfer" ? (
            <ArrowRightLeft />
          ) : (
            <ReceiptText />
          )}
        </span>
        <div className="grow">
          {tr(r.name || r.cat || "Borç ödemesi")}
          {r.personal ? " " + tr("· Kişisel") : ""}
          <small>
            {s.people[r.who].name} · {fmt(r.date)} {r.note}
          </small>
        </div>
        <b>{r.type === "work" ? time(r.minutes) : cash(r.amount)}</b>
        <ChevronRight />
      </button>
    ))
  ) : (
    <div className="empty">
      <CalendarDays /> {tr("Bu dönemde henüz kayıt yok.")}
    </div>
  );
}

export function MemberShares({ people, values, format }) {
  const total = values[0] + values[1];
  const first = pct(values[0], total);
  return (
    <span className="member-shares">
      <span className="share-track" aria-hidden="true">
        {people.map((p, i) => (
          <i
            key={i}
            style={{
              width: (total ? (values[i] * 100) / total : 0) + "%",
              background: p.color,
            }}
          />
        ))}
      </span>
      <span className="share-labels">
        {people.map((p, i) => (
          <small key={i}>
            <span className="share-dot" style={{ background: p.color }} />{" "}
            {p.name}
            <strong>
              <span>{format(values[i])}</span> ·{" "}
              {total ? percent(i ? 100 - first : first) : "—"}
            </strong>
          </small>
        ))}
      </span>
    </span>
  );
}
