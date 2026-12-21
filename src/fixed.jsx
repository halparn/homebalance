import React, { useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Plus,
  Repeat2,
} from "lucide-react";
import { tr } from "./locale";
import { cash, cadences, today, month } from "./model";
import { Field, Select, fmt } from "./shared";
import { LegacyPayments } from "./planner";

export function ScheduleFields({ plan, locked }) {
  const [cadence, setCadence] = useState(plan?.cadence ?? "monthly");
  const [due, setDue] = useState(plan?.dueDay ?? "");
  return (
    <section className="schedule-fields">
      <h3>
        <Repeat2 />
        {tr("Ödeme takvimi")}
      </h3>
      <Select
        name="cadence"
        label={tr("Tekrar sıklığı")}
        value={cadence}
        disabled={locked}
        onChange={(e) => setCadence(e.target.value)}
        list={Object.entries(cadences).map(([value, label]) => ({
          value,
          label: tr(label),
        }))}
      />
      {locked && <input type="hidden" name="cadence" value={cadence} />}
      {cadence === "monthly" ? (
        <Field
          label={tr("Ödeme günü (1–31, isteğe bağlı)")}
          type="number"
          min={1}
          max={31}
          name="dueDay"
          value={due}
          onChange={(e) => setDue(e.target.value)}
        />
      ) : (
        <Field
          label={tr("İlk ödeme tarihi")}
          name="first"
          type="date"
          required
          readOnly={locked}
          defaultValue={plan?.first ?? today()}
          min={plan?.first ? undefined : month(today(), 0) + "-01"}
        />
      )}
      {(cadence !== "monthly" || due) && (
        <Select
          name="remind"
          label={tr("Hatırlatma")}
          defaultValue={plan?.remind ?? 0}
          list={[
            { value: 0, label: tr("Ödeme günü") },
            { value: 1, label: tr("1 gün önce") },
            { value: -1, label: tr("Kapalı") },
          ]}
        />
      )}
      {locked && (
        <small>
          {tr("Bu ay ödeme yapıldığı için tekrar sıklığı korunur.")}
        </small>
      )}
    </section>
  );
}

export function FixedExpenses({ s, m, fixed, open, save, me }) {
  const current = m === today().slice(0, 7);
  const { bills, plans, pending } = fixed;
  const paid = bills.filter((b) => b.payment).length;
  const dormant = plans.filter((p) => !bills.some((b) => b.id === p.id));
  if (!current && !bills.length) return null;
  const edit = (plan) =>
    open({
      type: "expense",
      planning: true,
      plan,
      amount: plan.amount,
      split: plan.split,
      cat: plan.cat,
      expenseKind: plan.expenseKind ?? "fixed",
    });
  return (
    <article className="regular-list">
      <h2>
        <CalendarDays />
        {tr("Düzenli giderler")}
        {current && (
          <button
            className="active"
            aria-label={tr("Düzenli gider ekle")}
            onClick={() => open({ type: "expense", planning: true })}
          >
            <Plus />
          </button>
        )}
      </h2>
      {!!bills.length && (
        <div className="bill-overview">
          <div className="heading">
            <small>
              {paid}/{bills.length} {tr("ödendi")}
            </small>
            <strong>
              {tr("Bekleyen")} · {cash(pending)}
            </strong>
          </div>
          <progress max={bills.length} value={paid} />
        </div>
      )}
      {!bills.length && (
        <small>{tr("Bu ay için planlanmış düzenli gider yok.")}</small>
      )}
      {bills.map((b) => {
        const overdue = !b.payment && b.dueDate && b.dueDate < today();
        return (
          <section className="fixed-bill" key={b.key}>
            <div className="heading">
              <strong>{b.name}</strong>
              <b>
                {!b.payment && b.estimated ? "≈ " : ""}
                {cash(b.payment?.amount ?? b.amount)}
              </b>
            </div>
            <small>
              {tr(b.payment?.cat ?? b.cat)} · {tr(cadences[b.cadence])}
              {b.dueDate && " · " + fmt(b.dueDate)}
            </small>
            <small
              className={
                "bill-status " +
                (overdue ? "danger" : b.payment ? "settled" : "")
              }
            >
              {b.payment ? <CheckCircle2 /> : <Clock3 />}
              {b.payment
                ? tr("Ödendi") + " · " + s.people[b.payment.who].name
                : overdue
                  ? tr("Gecikti")
                  : tr("Ödeme bekliyor")}
            </small>
            <div className="pair">
              {current && (
                <button onClick={() => edit(b)}>{tr("Düzenle")}</button>
              )}
              {b.payment ? (
                <button onClick={() => open(b.payment)}>
                  {tr("Kayıt ayrıntıları")}
                </button>
              ) : (
                <button
                  className="active"
                  onClick={() =>
                    open({
                      type: "expense",
                      payment: b,
                      amount: b.amount,
                      split: b.split,
                      cat: b.cat,
                      note: b.name,
                      expenseKind: b.expenseKind ?? "fixed",
                      date: current ? today() : (b.dueDate ?? m + "-01"),
                    })
                  }
                >
                  {tr("Ben ödedim")}
                </button>
              )}
            </div>
          </section>
        );
      })}
      {current &&
        dormant.map((p) => (
          <button className="heading" key={p.id} onClick={() => edit(p)}>
            <span>
              {p.name}
              <small>
                {tr(cadences[p.cadence])} · {cash(p.amount)}
              </small>
            </span>
            {tr("Düzenle")}
          </button>
        ))}
      {current && <LegacyPayments s={s} me={me} save={save} />}
    </article>
  );
}
