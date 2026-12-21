import React, { useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { tr } from "./locale";
import { cash, cents, payFixed, reviseFixed, today } from "./model";
import { Field, Select, id } from "./shared";

export function FixedExpenses({ s, m, fixed, open, save, me, st }) {
  const current = m === today().slice(0, 7);
  if (!current && !fixed.bills.length) return null;
  return (
    <article>
      <h2>
        <CalendarDays />
        {tr("Sabit giderler")}
      </h2>
      {fixed.bills.map((b) => (
        <section className="fixed-bill" key={b.id}>
          <div className="heading">
            <strong>{b.name}</strong>
            <b>{cash(b.payment?.amount ?? b.amount)}</b>
          </div>
          <small>
            {tr(b.payment?.cat ?? b.cat)} ·{" "}
            {b.payment
              ? tr("Ödendi") + " · " + s.people[b.payment.who].name
              : tr("Ödeme bekliyor")}
          </small>
          {b.payment &&
            (b.amount !== b.payment.amount ||
              b.name !== b.payment.note ||
              b.cat !== b.payment.cat) && (
              <small>
                {tr("Aylık tutar")} · {tr(b.cat)} · {cash(b.amount)}
              </small>
            )}
          <div className="pair">
            {current && (
              <button onClick={() => open({ type: "fixed", bill: b })}>
                {tr("Düzenle")}
              </button>
            )}
            {b.payment ? (
              <button onClick={() => open(b.payment)}>
                {tr("Kayıt ayrıntıları")}
              </button>
            ) : (
              <button
                className="active"
                onClick={() => {
                  if (
                    confirm(
                      b.name +
                        " · " +
                        cash(b.amount) +
                        "\n" +
                        tr("Ödeme sizin adınıza kaydedilsin mi?"),
                    )
                  ) {
                    const next = payFixed(s, m, b.id, me);
                    if (next) save(next);
                  }
                }}
              >
                {tr("Ben ödedim")}
              </button>
            )}
          </div>
        </section>
      ))}
      {fixed.pending > 0 && (
        <>
          <small>
            {tr("Bekleyen sabit giderler")} · {cash(fixed.pending)}
          </small>
          <strong>
            {tr("Aylık harcama")} · {cash(st.total + fixed.pending)}
          </strong>
        </>
      )}
      {current && (
        <button onClick={() => open({ type: "fixed" })}>
          <Plus />
          {tr("Sabit gider ekle")}
        </button>
      )}
      <small>
        {tr(
          "Sabit giderler her ay toplama eklenir. Ödeyen kişi kaydettiğinde bakiyeye yansır.",
        )}
      </small>
    </article>
  );
}

export function FixedEditor({ s, m, save, close, edit: { bill } }) {
  const [error, setError] = useState("");
  async function update(values) {
    if (await save(reviseFixed(s, m, bill?.id ?? id(), values))) close();
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        const amount = cents(f.amount);
        if (!amount)
          return setError(tr("Geçerli bir tutar girin. Örnek: 125,50"));
        if (!f.name.trim()) return setError(tr("Gider adını girin."));
        update({ name: f.name.trim(), cat: f.cat, amount, split: +f.split });
      }}
    >
      <h2>{bill ? tr("Sabit gideri düzenle") : tr("Sabit gider ekle")}</h2>
      <small>
        {tr(
          "Değişiklikler bu aydan itibaren geçerlidir. Kaydedilmiş ödemeler korunur.",
        )}
      </small>
      <Field
        label={tr("Gider adı")}
        name="name"
        required
        maxLength={120}
        defaultValue={bill?.name}
      />
      <Field
        label={tr("Tutar (₺)")}
        name="amount"
        required
        inputMode="decimal"
        defaultValue={bill ? bill.amount / 100 : ""}
      />
      <Select
        label={tr("Kategori")}
        name="cat"
        list={s.categories.map((value) => ({ value, label: tr(value) }))}
        defaultValue={bill?.cat ?? "Kira"}
      />
      <Field
        label={s.people[0].name + " " + tr("payı (%) · Kalan diğer kişiye")}
        name="split"
        type="number"
        required
        min={0}
        max={100}
        defaultValue={bill?.split ?? s.split}
      />
      {error && <small>{error}</small>}
      <button className="primary">{tr("Kaydet")}</button>
      {bill && (
        <button
          type="button"
          onClick={() => {
            if (confirm(tr("Sabit gider bu aydan itibaren kaldırılsın mı?")))
              update();
          }}
        >
          {tr("Sabit gideri kaldır")}
        </button>
      )}
    </form>
  );
}
