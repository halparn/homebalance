import React, { useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { day, month, today } from "./model";
import { fmt, Field, Modal } from "./shared";
import { tr } from "./locale";

export function reportDates(mode, date, custom) {
  const first = month(date, 0) + "-01";
  const monday = day(date, -((new Date(date).getUTCDay() + 6) % 7));
  if (mode === "custom") return custom;
  if (mode === "week") return [monday, day(monday, 6)];
  if (mode === "year")
    return [date.slice(0, 4) + "-01-01", date.slice(0, 4) + "-12-31"];
  return [first, day(month(date, 1) + "-01", -1)];
}

export function ReportPeriod({
  mode,
  date,
  dates,
  setMode,
  setDate,
  setCustom,
}) {
  const [editing, edit] = useState(false);
  const [start, end] = dates;
  const label =
    mode === "month"
      ? fmt(start, { month: "long", year: "numeric" })
      : mode === "year"
        ? start.slice(0, 4)
        : fmt(start, { day: "numeric", month: "short", year: "numeric" }) +
          " – " +
          fmt(end, { day: "numeric", month: "short", year: "numeric" });
  function shift(direction) {
    if (mode === "week") return day(start, 7 * direction);
    return month(date, (mode === "year" ? 12 : 1) * direction) + "-01";
  }
  return (
    <section className="report-period">
      <div className="month report-month">
        {mode !== "custom" && (
          <button
            aria-label={tr("Önceki dönem")}
            onClick={() => setDate(shift(-1))}
          >
            <ChevronLeft />
          </button>
        )}
        <button className="period-label" onClick={() => edit(true)}>
          <CalendarDays /> {label}
        </button>
        {mode !== "custom" && (
          <button
            aria-label={tr("Sonraki dönem")}
            disabled={shift(1) > today()}
            onClick={() => setDate(shift(1))}
          >
            <ChevronRight />
          </button>
        )}
      </div>
      <div className="segments">
        {[
          ["week", "Haftalık"],
          ["month", "Aylık"],
          ["year", "Yıllık"],
          ["custom", "Özel aralık"],
        ].map(([key, name]) => (
          <button
            key={key}
            aria-pressed={mode === key}
            onClick={() => (key === "custom" ? edit("custom") : setMode(key))}
          >
            {tr(name)}
          </button>
        ))}
      </div>
      {editing && (
        <Modal close={() => edit(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              const first = fields.get("start");
              const last = fields.get("end");
              if (last && first > last) {
                e.currentTarget.elements.end.setCustomValidity(
                  tr("Bitiş tarihi başlangıçtan önce olamaz."),
                );
                e.currentTarget.reportValidity();
                return;
              }
              if (last) setCustom([first, last]);
              else setDate(first);
              edit(false);
            }}
          >
            <h2>{tr("Dönem seç")}</h2>
            <Field
              label={tr(
                mode === "custom" || editing === "custom"
                  ? "Başlangıç tarihi"
                  : "Tarih",
              )}
              type="date"
              name="start"
              required
              defaultValue={
                mode === "custom" || editing === "custom" ? start : date
              }
              max={today()}
              onChange={(e) =>
                e.currentTarget.form.elements.end?.setCustomValidity("")
              }
            />
            {(mode === "custom" || editing === "custom") && (
              <Field
                label={tr("Bitiş tarihi")}
                type="date"
                name="end"
                required
                defaultValue={end > today() ? today() : end}
                max={today()}
                onChange={(e) => e.currentTarget.setCustomValidity("")}
              />
            )}
            <button className="primary">{tr("Uygula")}</button>
          </form>
        </Modal>
      )}
    </section>
  );
}
