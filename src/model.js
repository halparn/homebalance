import { locale, language } from "./locale.js";
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(
    new Date(),
  );
export const day = (d, n) =>
  new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
export function month(d, n) {
  const date = new Date(d.slice(0, 7) + "-01");
  date.setUTCMonth(date.getUTCMonth() + n);
  return date.toISOString().slice(0, 7);
}
export const effort = [0.75, 1, 1.25, 1.5, 2];
export const labels = ["Çok kolay", "Normal", "Orta", "Zor", "Çok zor"];
export const points = (r) => r.minutes * r.factor;
export const cash = (n) =>
  (n / 100).toLocaleString(locale(), {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: n % 100 ? 2 : 0,
  });
export const num = (n) =>
  n.toLocaleString(locale(), { maximumFractionDigits: 2 });
export const time = (n) =>
  [
    n >= 60 ? Math.floor(n / 60) + (language === "en" ? " hr" : " sa") : "",
    n % 60 || !n ? (n % 60) + (language === "en" ? " min" : " dk") : "",
  ]
    .filter(Boolean)
    .join(" ");
export const pct = (n, s) => (s ? Math.round((n * 100) / s) : 0);
export function cents(s) {
  const m = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(String(s).trim());
  return m ? Number(m[1]) * 100 + Number((m[2] || "").padEnd(2, "0")) : NaN;
}
export function initial() {
  const groups = {
    Mutfak: "Yemek,Bulaşık,Makine doldurma,Makine boşaltma,Mutfak temizliği",
    Temizlik: "Süpürme,Silme,Toz alma,Banyo,Tuvalet,Genel temizlik",
    Çamaşır: "Yıkama,Asma,Katlama,Ütü,Nevresim",
    "Evcil hayvan": "Kum,Mama ve su,Veteriner,Bakım",
    Alışveriş: "Market,Alışveriş planlama,İhtiyaç temini",
    "Bakım ve düzen": "Tamirat,Dolap,Çöp,Ev düzeni,Yatak,Buzdolabı",
    "Zihinsel emek":
      "Fatura takibi,İhtiyaç planlama,Yemek planlama,Randevu,Servis organizasyonu,Seyahat,Bütçe yönetimi",
  };
  const defaults = { Kum: 5, Bulaşık: 15, Yemek: 45, Süpürme: 30 };
  return {
    v: 1,
    people: [
      { name: "A", avatar: "🦊", color: "#7853df" },
      { name: "B", avatar: "🐼", color: "#ed8551" },
    ],
    split: 50,
    goal: 50,
    budget: 0,
    fun: true,
    categories:
      "Kira,Elektrik,Su,Doğalgaz,İnternet,Market,Ev ihtiyaçları,Evcil hayvan,Mobilya ve dekorasyon,Temizlik ürünleri,Bakım ve onarım,Dışarıda yemek,Eğlence,Seyahat,Abonelikler,Diğer".split(
        ",",
      ),
    jobs: Object.entries(groups).flatMap(([cat, list]) =>
      list.split(",").map((name) => ({
        cat,
        name,
        minutes: defaults[name] || 15,
        factor: 1,
        fav: !!defaults[name],
        mental: cat === "Zihinsel emek",
      })),
    ),
    rows: [],
    tasks: [],
    fixed: [],
  };
}
export function stats(rows) {
  const s = {
    total: 0,
    paid: [0, 0],
    due: [0, 0],
    sent: [0, 0],
    mins: [0, 0],
    score: [0, 0],
    count: [0, 0],
    mental: 0,
    expenses: {},
    labor: {},
  };
  for (const r of rows) {
    if (r.personal) continue;
    const i = r.who;
    if (r.type === "work") {
      s.mins[i] += r.minutes;
      s.score[i] += points(r);
      s.count[i]++;
      if (r.mental) s.mental += r.minutes;
      s.labor[r.cat] = (s.labor[r.cat] || 0) + r.minutes;
    } else if (r.type === "expense") {
      s.total += r.amount;
      s.paid[i] += r.amount;
      const a = Math.round((r.amount * r.split) / 100);
      s.due[0] += a;
      s.due[1] += r.amount - a;
      s.expenses[r.cat] = (s.expenses[r.cat] || 0) + r.amount;
    } else if (r.type === "transfer") s.sent[i] += r.amount;
  }
  s.net = s.paid[0] - s.due[0] + s.sent[0] - s.sent[1];
  s.minutes = s.mins[0] + s.mins[1];
  s.points = s.score[0] + s.score[1];
  s.leader = s.score[0] === s.score[1] ? -1 : Number(s.score[1] > s.score[0]);
  return s;
}
export const validDate = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  day(d, 0) === d;
export function validate(s) {
  const check = (x) => {
    if (!x) throw Error("invalid");
  };
  const int = (x, min = 0, max = 100) =>
    Number.isInteger(x) && x >= min && x <= max;
  const str = (x) =>
    typeof x === "string" &&
    x.trim() &&
    x.length <= 120 &&
    !Object.hasOwn(Object.prototype, x);
  const bool = (x) => typeof x === "boolean";
  const work = (r) =>
    int(r.minutes, 1, 1440) &&
    effort.includes(r.factor) &&
    str(r.name) &&
    str(r.cat) &&
    bool(r.mental);
  check(
    s.v === 1 &&
      int(s.split) &&
      int(s.goal) &&
      int(s.budget, 0, 99999999999) &&
      bool(s.fun),
  );
  check(
    s.people.length === 2 &&
      s.people.every(
        (p) =>
          str(p.name) &&
          p.name.length <= 30 &&
          str(p.avatar) &&
          p.avatar.length <= 12 &&
          /^#[a-f0-9]{6}$/i.test(p.color),
      ),
  );
  check(
    s.categories.length &&
      s.categories.every(str) &&
      s.jobs.length &&
      s.jobs.every((j) => work(j) && bool(j.fav)),
  );
  check(
    new Set(s.jobs.map((j) => j.name)).size === s.jobs.length &&
      new Set(s.categories).size === s.categories.length,
  );
  const validMonth = (m) => typeof m === "string" && validDate(m + "-01");
  check(s.fixed === undefined || Array.isArray(s.fixed));
  const ends = new Map();
  for (const b of s.fixed ?? []) {
    check(
      str(b.id) &&
        /^[a-zA-Z0-9-]{1,80}$/.test(b.id) &&
        str(b.name) &&
        str(b.cat) &&
        int(b.amount, 1, 99999999999) &&
        int(b.split) &&
        validMonth(b.start) &&
        (b.end === undefined || (validMonth(b.end) && b.start < b.end)),
    );
    check(!ends.has(b.id) || ends.get(b.id) <= b.start);
    ends.set(b.id, b.end);
  }
  const ids = new Set();
  check(
    Array.isArray(s.rows) && Array.isArray(s.tasks) && s.rows.length <= 50000,
  );
  const now = today();
  const tasks = new Set(s.tasks);
  for (const r of [...s.rows, ...s.tasks]) {
    check(
      str(r.id) &&
        !ids.has(r.id) &&
        int(r.who, 0, 1) &&
        validDate(r.date) &&
        typeof r.note === "string" &&
        r.note.length <= 500,
    );
    ids.add(r.id);
    if (r.id.startsWith("fixed:"))
      check(
        !tasks.has(r) &&
          r.type === "expense" &&
          !r.personal &&
          r.id.endsWith("@" + r.date.slice(0, 7)),
      );
    if (tasks.has(r)) {
      checkTask(r, check);
      continue;
    }
    check(bool(r.personal) && r.date <= now);
    if (r.type === "work") check(work(r) && int(r.wait, 0, 1440));
    else {
      check(int(r.amount, 1, 99999999999));
      check(
        r.type === "transfer"
          ? !r.personal
          : r.type === "expense" && str(r.cat) && int(r.split),
      );
    }
    if (r.receiptRef !== undefined)
      check(
        r.type === "expense" &&
          typeof r.receiptRef === "string" &&
          /^[a-f0-9]{64}$/.test(r.receiptRef),
      );
    if (r.receipt !== undefined)
      check(
        r.type === "expense" &&
          typeof r.receipt === "string" &&
          r.receipt.length < 3000000 &&
          /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(
            r.receipt,
          ),
      );
  }
}

export const repeats = [
  "Tek sefer",
  "Her gün",
  "Her hafta",
  "İki haftada bir",
  "Her ay",
];
function checkTask(r, check) {
  check(
    Number.isInteger(r.repeat) &&
      repeats[r.repeat] &&
      typeof r.rotate === "boolean" &&
      typeof r.done === "boolean" &&
      Number.isInteger(r.anchor) &&
      r.anchor >= 1 &&
      r.anchor <= 31,
  );
  check(!r.last || validDate(r.last));
  check(r.type === "work" || r.type === "expense");
  check(!r.receipt && !r.receiptRef);
  const row = { ...r, date: today(), personal: r.personal ?? false, wait: 0 };
  validate({ ...initial(), rows: [row] });
}
export function schedule(row, repeat, rotate = false) {
  const { receipt, receiptRef, ...rest } = row;
  return {
    ...rest,
    repeat,
    rotate,
    done: false,
    anchor: Number(row.date.slice(-2)),
  };
}
export function advance(t) {
  let date = t.date;
  if (t.repeat === 4) {
    const m = month(date, 1),
      max = Number(day(month(m, 1) + "-01", -1).slice(-2));
    date = m + "-" + String(Math.min(max, t.anchor)).padStart(2, "0");
  } else if (t.repeat) date = day(date, [0, 1, 7, 14][t.repeat]);
  return {
    ...t,
    date,
    who: t.rotate && t.repeat ? 1 - t.who : t.who,
    last: today(),
    done: !t.repeat,
  };
}
export function complete(s, t) {
  const current = s.tasks.find((x) => x.id === t.id);
  if (!current || current.done || current.date !== t.date || t.date > today())
    return null;
  const key = t.id + "@" + t.date;
  if (s.rows.some((r) => r.id === key)) return null;
  const { repeat, rotate, anchor, last, done, ...r } = current;
  return {
    ...s,
    rows: [{ ...r, id: key, date: today() }, ...s.rows],
    tasks: s.tasks.map((x) => (x.id === t.id ? advance(current) : x)),
  };
}

// Each revision covers [start, end). Payments keep their own snapshot.
export function fixedMonth(s, m) {
  const records = new Map(s.rows.map((r) => [r.id, r]));
  const bills = (s.fixed ?? [])
    .filter((b) => b.start <= m && (!b.end || m < b.end))
    .map((b) => {
      const key = "fixed:" + b.id + "@" + m;
      return { ...b, key, payment: records.get(key) };
    });
  const pending = bills.reduce((sum, b) => sum + (b.payment ? 0 : b.amount), 0);
  return { bills, pending };
}

export function reviseFixed(s, m, id, values) {
  const fixed = (s.fixed ?? []).flatMap((b) => {
    if (b.id !== id || b.end) return [b];
    return b.start === m ? [] : [{ ...b, end: m }];
  });
  if (values) fixed.push({ ...values, id, start: m });
  return { ...s, fixed };
}

export function payFixed(s, m, id, who) {
  const bill = fixedMonth(s, m).bills.find((b) => b.id === id);
  if (!bill || bill.payment || m > today().slice(0, 7)) return null;
  const { amount, split, cat, name, key } = bill;
  const row = {
    id: key,
    type: "expense",
    who,
    amount,
    split,
    cat,
    note: name,
    personal: false,
    date: today().startsWith(m) ? today() : m + "-01",
  };
  return { ...s, rows: [row, ...s.rows] };
}
