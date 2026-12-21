import { unit, tr, percent } from "./locale.js";
import React, { useState } from "react";
import {
  Bell,
  CalendarDays,
  Plus,
  Check,
  Share2,
  PartyPopper,
  Trash2,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import {
  today,
  stats,
  cash,
  month,
  num,
  pct,
  time,
  schedule,
  complete,
  repeats,
  day,
} from "./model";
import { Modal, People, Select, Field, id, fmt } from "./shared";
import { badges, ranked, change, titles } from "./rewards";
function pending(s) {
  return s.tasks
    .filter((t) => !t.done)
    .sort((a, b) => a.date.localeCompare(b.date));
}
function Item({ t, s, save, me }) {
  const due = t.date <= today();
  return (
    <div className="line" id={"assignment-" + t.id}>
      <span>{s.people[t.who].avatar}</span>
      <div className="grow">
        {tr(t.name || t.cat)} ·{" "}
        {t.type === "work" ? time(t.minutes) : cash(t.amount)}
        <small className={t.date < today() && !t.done ? "danger" : ""}>
          {s.people[t.who].name} ·{" "}
          {t.done
            ? tr("Tamamlandı")
            : (t.date < today() ? tr("Gecikti ·") + " " : "") +
              fmt(t.date, { day: "numeric", month: "short", year: "numeric" })}
        </small>
        <small>
          {tr(repeats[t.repeat])}
          {t.rotate ? " " + tr("· Sırayla") : ""}
          {t.last ? " " + tr("· Son:") + " " + t.last : ""}
        </small>
      </div>
      {!t.done && t.who === me && (
        <button
          className="active"
          aria-label={t.type === "work" ? tr("Tamamla") : tr("Ödendi")}
          disabled={!due}
          onClick={() => {
            const next = complete(s, t);
            if (next) save(next);
          }}
        >
          {t.type === "expense" ? tr("Ödendi") : <Check />}
        </button>
      )}
      <button
        aria-label={tr("Planı kaldır")}
        onClick={() => {
          if (confirm(tr("Plan kaldırılsın mı? Önceki kayıtlar korunur.")))
            save({ ...s, tasks: s.tasks.filter((x) => x.id !== t.id) });
        }}
      >
        <Trash2 />
      </button>
    </div>
  );
}
export function Alerts({ s, save, me }) {
  const [open, O] = useState(false);
  const due = pending(s).filter((t) => t.date <= today());
  return (
    <>
      <button
        className="bell"
        onClick={() => O(true)}
        aria-label={tr("Bildirimler")}
      >
        <Bell />
        {!!due.length && <b>{due.length}</b>}
      </button>
      {open && (
        <Modal close={() => O(false)}>
          <section>
            <h2>{tr("Bildirimler")}</h2>
            {due.length ? (
              due.map((t) => <Item key={t.id} {...{ s, t, save, me }} />)
            ) : (
              <p>{tr("Bugün bekleyen bir iş veya ödeme yok.")}</p>
            )}
          </section>
        </Modal>
      )}
    </>
  );
}
export function Planner({ s, me, save, compact, expense = false, go }) {
  const [open, O] = useState(false),
    [who, W] = useState(me);
  const list = compact
    ? pending(s).slice(0, 3)
    : pending(s).filter((t) => (t.type === "expense") === expense);
  const done = s.tasks.filter(
    (t) => t.done && (t.type === "expense") === expense,
  );
  return (
    <article>
      <h2>
        <CalendarDays />
        {compact
          ? tr("Yaklaşanlar")
          : expense
            ? tr("Ödeme planı")
            : tr("Görevler")}
        {!expense && (
          <button className="active" onClick={() => O(true)}>
            <Plus /> {tr("Görev")}
          </button>
        )}
      </h2>
      {list.map((t) => (
        <Item key={t.id} {...{ t, s, save, me }} />
      ))}
      {!list.length && (
        <small>
          {expense
            ? tr(
                "Harcama eklerken tekrar seçin. Ödeme günü geldiğinde “Ödendi” ile kaydedin.",
              )
            : tr("Yeni bir görev ekleyip ev işlerini sırayla paylaşın.")}
        </small>
      )}
      {!compact && !!done.length && (
        <details>
          <summary>
            {tr("Tamamlananlar (")}
            {done.length})
          </summary>
          {done.map((t) => (
            <Item key={t.id} {...{ t, s, save, me }} />
          ))}
        </details>
      )}
      {compact && (
        <button onClick={() => go(2)}>
          {tr("Görevlere git")} <ChevronRight />
        </button>
      )}
      {open && (
        <Modal close={() => O(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.target));
              const job = s.jobs.find((j) => j.name === f.job);
              const t = schedule(
                {
                  ...job,
                  id: id(),
                  type: "work",
                  date: f.date,
                  who,
                  personal: false,
                  note: "",
                  wait: 0,
                },
                +f.repeat,
                !!f.rotate,
              );
              if (await save({ ...s, tasks: [t, ...s.tasks] })) O(false);
            }}
          >
            <h2>{tr("Görev ekle")}</h2>
            <People s={s} value={who} onChange={W} />
            <Select
              name="job"
              label={tr("Aktivite")}
              list={s.jobs.map((j) => ({ value: j.name, label: tr(j.name) }))}
            />
            <Field
              label={tr("İlk son tarih")}
              type="date"
              required
              name="date"
              defaultValue={today()}
            />
            <Select
              label={tr("Tekrar")}
              name="repeat"
              list={repeats.map((label, value) => ({
                value,
                label: tr(label),
              }))}
            />
            <label>
              <input name="rotate" type="checkbox" />{" "}
              {tr("Her tekrarda kişiyi değiştir")}
            </label>
            <small>
              {tr(
                "Tamamlandığında varsayılan süre ve eforla ortak iş kaydı oluşturulur.",
              )}
            </small>
            <button className="primary">{tr("Görevi kaydet")}</button>
          </form>
        </Modal>
      )}
    </article>
  );
}
export function Review({ rows, s, m, st, toast }) {
  const [index, I] = useState(-1);
  const label = fmt(m + "-01", { year: "numeric", month: "long" });
  const work = rows.filter((r) => !r.personal && r.type === "work");
  const best = ranked(work, (r) => r.name)[0];
  const top = Object.entries(st.expenses).sort((a, b) => b[1] - a[1])[0];
  const active = ranked(work, (r) => r.date)[0];
  const awards = badges(
    s,
    day(month(m, 1) + "-01", -1) > today()
      ? today()
      : day(month(m, 1) + "-01", -1),
  ).filter((r) => r.date.startsWith(m));
  const prev = stats(s.rows.filter((r) => r.date.startsWith(month(m, -1))));
  const names = titles(rows, s);
  const cards = [
    [
      "🏡",
      label,
      cash(st.total) + " " + tr("ortak harcama"),
      time(st.minutes) + " · " + work.length + " " + unit("iş", work.length),
    ],
    [
      "🏆",
      st.leader < 0
        ? st.minutes
          ? tr("Berabere!")
          : tr("Henüz lider yok")
        : s.people[st.leader].name + " " + tr("· Evin MVP’si"),
      s.fun && st.leader >= 0
        ? s.people[1 - st.leader].name + " " + tr("· Koltuk İmparatoru")
        : tr("Birlikte daha güzel"),
      s.fun && st.leader >= 0
        ? tr("Koltukla olan ilişkin giderek ciddileşiyor.")
        : tr("Her küçük katkı değerli."),
    ],
    ...s.people.map((p, i) => [
      p.avatar,
      p.name,
      num(st.score[i]) +
        " " +
        tr("puan ·") +
        " " +
        time(st.mins[i]) +
        " · " +
        cash(st.paid[i]),
      names[i].map(tr).join(" · ") || tr("Bu ay unvan yok"),
    ]),
    [
      "✨",
      tr("Ayın ritmi"),
      best
        ? tr(best[0]) + " · " + best[1] + " " + unit("kez", best[1])
        : tr("İş kaydı yok"),
      active
        ? tr("En aktif gün:") +
          " " +
          fmt(active[0]) +
          " · " +
          active[1] +
          " " +
          unit("iş", active[1])
        : "",
    ],
    [
      "💸",
      top ? tr(top[0]) : tr("Harcama yok"),
      top ? tr("En büyük kategori ·") + " " + cash(top[1]) : "—",
      tr("Geçen aya göre harcama") +
        " " +
        change(st.total, prev.total) +
        " " +
        tr("· Emek") +
        " " +
        change(st.minutes, prev.minutes),
    ],
    [
      "⚖️",
      tr("Denge"),
      ...s.people.map(
        (p, i) =>
          p.name +
          " " +
          tr("· Ödeme") +
          " " +
          (st.total ? percent(pct(st.paid[i], st.total)) : "—") +
          " " +
          tr("· Emek") +
          " " +
          (st.points ? percent(pct(st.score[i], st.points)) : "—"),
      ),
    ],
    [
      "🏅",
      awards.length + " " + unit("yeni rozet", awards.length),
      [...new Set(awards.map((a) => tr(a.name)))].join(" · ") ||
        tr("Yeni bir aya, yeni hedeflere!"),
      st.count.every(Boolean)
        ? tr("Takım başarısı: İkiniz de emek verdiniz!")
        : tr("Bir sonraki işi birlikte seçin."),
    ],
  ];
  async function share() {
    const text = [
      "Household · " + label,
      ...cards.map((c) => c.join(" ")),
    ].join("\n");
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        alert(tr("Karne kopyalandı."));
      }
    } catch (e) {
      if (e.name !== "AbortError") alert(tr("Paylaşım kullanılamıyor."));
    }
  }
  return (
    <article className="review">
      <h2>
        <PartyPopper /> Household Wrapped
      </h2>
      <h1>{label}</h1>
      <p>{tr("Birlikte neler başardınız?")}</p>
      <button onClick={() => I(0)}>
        {tr("Ayın karnesini aç")} <ChevronRight />
      </button>
      {index >= 0 && (
        <Modal close={() => I(-1)}>
          <section className="deck">
            <h2>
              {label} · {index + 1}/{cards.length}
            </h2>
            <div
              className="slides"
              onScroll={(e) =>
                I(
                  Math.round(
                    e.currentTarget.scrollLeft / e.currentTarget.clientWidth,
                  ),
                )
              }
            >
              {cards.map(([icon, title, v, detail], i) => (
                <div key={i} className={"slide c" + i}>
                  <span>{icon}</span>
                  <h1>{title}</h1>
                  <b>{v}</b>
                  <p>{detail}</p>
                </div>
              ))}
            </div>
            <div className="line">
              <button
                disabled={!index}
                aria-label={tr("Önceki")}
                onClick={() =>
                  document
                    .querySelector(".slides")
                    .children[index - 1].scrollIntoView({
                      inline: "center",
                      block: "nearest",
                    })
                }
              >
                <ChevronLeft />
              </button>
              <button className="primary grow" onClick={share}>
                <Share2 /> {tr("Karneyi paylaş")}
              </button>
              <button
                aria-label={tr("Sonraki")}
                disabled={index === cards.length - 1}
                onClick={() =>
                  document
                    .querySelector(".slides")
                    .children[index + 1].scrollIntoView({
                      inline: "center",
                      block: "nearest",
                    })
                }
              >
                <ChevronRight />
              </button>
            </div>
            <small>
              {tr("Paylaşım tüm kartların metnini ve tutarları içerir.")}
            </small>
          </section>
        </Modal>
      )}
    </article>
  );
}
