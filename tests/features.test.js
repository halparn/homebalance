import test from "node:test";
import assert from "node:assert/strict";
import { badges, titles, level } from "../src/rewards.js";
import {
  stats,
  laborReport,
  laborTrend,
  initial,
  day,
  today,
  validate,
  schedule,
  advance,
  complete,
} from "../src/model.js";
const s = initial();
const job = {
  ...s.jobs[0],
  id: "job",
  note: "",
  type: "work",
  personal: false,
  wait: 0,
  who: 0,
  date: "2024-01-31",
};
test("rotation, month-end clamping, one entry per occurrence", () => {
  const t = schedule(job, 4, true);
  const active = { ...s, tasks: [t] };
  validate(active);
  const done = complete(active, t);
  validate(done);
  assert.equal(done.tasks[0].date, "2024-02-29");
  assert.equal(done.tasks[0].who, 1);
  assert.equal(advance(done.tasks[0]).date, "2024-03-31");
  assert.equal(done.rows.length, 1);
  assert.equal(complete(done, t), null);
  for (const [i, n] of [
    [1, 1],
    [2, 7],
    [3, 14],
  ])
    assert.equal(advance(schedule(job, i)).date, day(job.date, n));
  const single = schedule(job, 0);
  assert.equal(
    complete(complete({ ...s, tasks: [single] }, single), single),
    null,
  );
});
test("expense plan and backup", () => {
  const t = schedule({ ...job, type: "expense", amount: 100, split: 40 }, 1);
  const next = complete({ ...s, tasks: [t] }, t);
  const restored = JSON.parse(JSON.stringify(next));
  validate(restored);
  assert.equal(stats(restored.rows).net, 60);
  assert.throws(() => validate({ ...s, people: [] }));
});
test("streaks, ties, level thresholds and recomputation", () => {
  const rows = Array.from({ length: 7 }, (_, i) => ({
    ...job,
    id: "w" + i,
    date: day(today(), -i),
  }));
  const streak = (rows) =>
    badges({ ...s, rows }, today()).some((b) => b.name === "7 Günlük Seri");
  assert.ok(streak(rows));
  assert.ok(!streak(rows.slice(1)));
  assert.deepEqual(titles([], s), [[], []]);
  assert.deepEqual(titles([job, { ...job, who: 1 }], s), [[], []]);
  assert.equal(level(100), 1);
});

import { setLanguage, tr, percent } from "../src/locale.js";
import { cash, time, labels, repeats } from "../src/model.js";
import { rules, levels } from "../src/rewards.js";

test("localization covers built-ins without changing stored identifiers", () => {
  const original = initial();
  try {
    setLanguage("en");
    const catalog = [
      ...original.categories,
      ...original.jobs.flatMap((j) => [j.name, j.cat]),
      ...labels,
      ...repeats,
      ...Object.keys(rules),
      ...Object.values(rules),
      ...levels,
    ];
    for (const term of catalog)
      if (!["Normal", "Household Hero"].includes(term))
        assert.notEqual(tr(term), term, term);
    assert.equal(percent(75), "75%");
    assert.equal(time(75), "1 hr 15 min");
    assert.match(cash(123456), /1,234\.56/);
    assert.deepEqual(initial(), original);
  } finally {
    setLanguage("tr");
  }
  assert.equal(tr("Giriş yap"), "Giriş yap");
  assert.equal(time(75), "1 sa 15 dk");
});

test("labor details reconcile shared effort by member, type and completion date", () => {
  const physical = { ...job, minutes: 45, wait: 30, factor: 1.5 };
  const mental = {
    ...job,
    who: 1,
    mental: true,
    cat: "Planning",
    minutes: 17,
    factor: 1.25,
    date: "2024-02-01",
  };
  const rows = [
    physical,
    mental,
    { ...mental, personal: true },
    { type: "expense", date: mental.date },
  ];
  const trend = laborTrend(rows, "2024-02");
  assert.equal(trend.length, 6);
  assert.equal(trend[0].key, "2023-09");
  assert.deepEqual(trend[4].minutes, [45, 0]);
  assert.equal(trend[5].total, 17);
  assert.equal(laborTrend(rows, "2024-02", 0, "mental")[5].total, 0);
  const all = laborReport(rows);
  assert.equal(all.summary.minutes, 62);
  assert.deepEqual(all.summary.score, [67.5, 21.25]);
  assert.equal(all.waiting, 30);
  assert.equal(all.activeDays, 2);
  assert.equal(
    all.groups.reduce((sum, g) => sum + g.points, 0),
    all.summary.points,
  );
  assert.equal(laborReport(rows, 0, "mental").entries.length, 0);
  const selected = laborReport(rows, 1, "mental", "date");
  assert.deepEqual(selected.groups[0].items, [mental]);
  assert.equal(selected.groups[0].key, mental.date);
  assert.equal(selected.waiting, 0);
});
