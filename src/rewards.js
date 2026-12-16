import { tr, locale } from "./locale.js";
import { stats, day, points, month } from "./model.js";
export const levels = [
  "Ev Stajyeri",
  "Ev Çırağı",
  "Ev Emekçisi",
  "Ev Uzmanı",
  "Household Hero",
  "Evin Efsanesi",
];
export const limits = [0, 100, 500, 1500, 5000, 10000];
export const level = (x) => limits.findLastIndex((n) => n <= x);
export const rules = {
  "İlk İş": "Bir ortak iş tamamla.",
  "100 Aktivite": "100 ortak iş tamamla.",
  "10 Saat": "600 aktif dakika biriktir.",
  "50 Saat": "3.000 aktif dakika biriktir.",
  "7 Günlük Seri": "Art arda 7 gün ortak iş yap.",
  "Mutfak Ustası": "10 mutfak işi yap.",
  "Hafta Sonu Kahramanı": "Cumartesi veya pazar günü iş yap.",
  "Büyük Temizlik": "Tek seferde 60 dakika temizlik yap.",
  "Bütçe Dostu": "Geçmiş bir ayda ortak harcamayı güncel bütçe içinde tutun.",
  "Kusursuz Denge": "Bir ayda aynı pozitif puana ulaşın.",
};
export function badges(s, until) {
  const rows = s.rows
    .filter((r) => !r.personal && r.date <= until)
    .sort((a, b) => a.date.localeCompare(b.date));
  const out = [];
  for (const who of [0, 1]) {
    const seen = new Set();
    function earn(name, date) {
      if (!seen.has(name)) {
        out.push({
          type: "badge",
          cat: "Rozet",
          name,
          date,
          who,
          id: "badge-" + who + name,
        });
        seen.add(name);
      }
    }
    let n = 0,
      min = 0,
      kitchen = 0,
      last,
      streak = 0;
    for (const r of rows) {
      if (r.type !== "work" || r.who !== who) continue;
      n++;
      min += r.minutes;
      earn("İlk İş", r.date);
      if (n >= 100) earn("100 Aktivite", r.date);
      if (min >= 600) earn("10 Saat", r.date);
      if (min >= 3000) earn("50 Saat", r.date);
      if (last !== r.date) {
        streak = last && day(last, 1) === r.date ? streak + 1 : 1;
        last = r.date;
      }
      if (streak >= 7) earn("7 Günlük Seri", r.date);
      if (r.cat === "Mutfak" && ++kitchen >= 10) earn("Mutfak Ustası", r.date);
      if ([0, 6].includes(new Date(r.date).getUTCDay()))
        earn("Hafta Sonu Kahramanı", r.date);
      if (r.cat === "Temizlik" && r.minutes >= 60)
        earn("Büyük Temizlik", r.date);
    }
    for (const [m, group] of Object.entries(
      Object.groupBy(rows, (r) => r.date.slice(0, 7)),
    )) {
      const t = stats(group),
        d = group.at(-1).date;
      if (t.total && t.total <= s.budget && m < until.slice(0, 7))
        earn("Bütçe Dostu", month(m, 1) + "-01");
      if (t.minutes && t.leader < 0) earn("Kusursuz Denge", d);
    }
  }
  return out;
}
export function titles(rows, s) {
  const t = stats(rows),
    out = [[], []];
  function best(label, pair) {
    if (pair[0] !== pair[1]) out[Number(pair[0] < pair[1])].push(label);
  }
  best("Evin MVP’si", t.score);
  if (s.fun) {
    best("Koltuk İmparatoru", [...t.score].reverse());
    const dates = [0, 1].map(
      (i) =>
        rows
          .filter((r) => !r.personal && r.type === "work" && r.who === i)
          .map((r) => r.date)
          .sort()[0],
    );
    if (dates.every(Boolean)) best("Ayın Yavaş Başlayanı", dates);
  }
  for (const [name, test] of [
    ["Temizlik Bakanı", (r) => r.cat === "Temizlik"],
    ["MasterChef", (r) => r.name === "Yemek"],
    ["Kum Lordu", (r) => r.name === "Kum"],
    ["Evin Proje Yöneticisi", (r) => r.mental],
    ["Görünmez Kahraman", (r) => r.minutes <= 10],
  ]) {
    best(name, stats(rows.filter(test)).score);
  }
  best("Hazine Bakanı", t.paid);
  best("Ayın Takım Oyuncusu", t.count);
  return out;
}
export function change(a, b) {
  return b
    ? (a > b ? "+" : "") + Math.round(((a - b) * 100) / b) + "%"
    : a
      ? tr("İlk kayıt")
      : "—";
}
export function ranked(rows, get) {
  const counts = new Map();
  for (const r of rows) {
    const key = get(r);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], locale()),
  );
}
