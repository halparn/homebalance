import React, { useState } from "react";
import { tr, locale } from "./locale";
import { builtins, groups, categoryKey, categoryIcon } from "./categories";

export function CategoryPicker({ s, value, onChange, disabled }) {
  const [selected, setSelected] = useState(categoryKey(value)),
    [search, setSearch] = useState("");
  const current = onChange ? value : selected;
  const custom = [
    ...new Set([...s.categories, current].map(categoryKey)),
  ].filter((cat) => !builtins.includes(cat));
  const count = new Map();
  for (const r of s.rows)
    if (r.type === "expense") {
      const cat = categoryKey(r.cat);
      count.set(cat, (count.get(cat) || 0) + 1);
    }
  const frequent = [...count]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([cat]) => cat);
  function choose(cat) {
    (onChange ?? setSelected)(cat);
    setSearch("");
  }
  const matches = (cat) =>
    tr(cat)
      .toLocaleLowerCase(locale())
      .includes(search.trim().toLocaleLowerCase(locale()));
  const results = [...builtins, ...custom].filter(matches);
  return (
    <div className="category-picker">
      <label>
        {tr("Kategori")}
        <select
          name="cat"
          value={current}
          onChange={(e) => choose(e.target.value)}
        >
          {[...groups, ["🏷️", "Özel kategoriler", custom]].map(
            ([icon, name, cats]) =>
              cats.length > 0 && (
                <optgroup key={name} label={icon + " " + tr(name)}>
                  {cats.map((cat) => (
                    <option key={cat} value={cat}>
                      {tr(cat)}
                    </option>
                  ))}
                </optgroup>
              ),
          )}
        </select>
      </label>
      {!disabled && (
        <details>
          <summary>{tr("Kategori ara ve sık kullanılanlar")}</summary>
          <input
            type="search"
            aria-label={tr("Kategori ara")}
            placeholder={tr("Kategori ara")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (search && results.length) choose(results[0]);
              }
            }}
          />
          <div className="quick-cats">
            {(search
              ? results
              : frequent.length
                ? frequent
                : builtins.slice(0, 5)
            ).map((cat) => (
              <button
                type="button"
                key={cat}
                className={current === cat ? "active" : ""}
                onClick={(e) => {
                  choose(cat);
                  e.currentTarget.closest("details").open = false;
                }}
              >
                {categoryIcon(cat)} {tr(cat)}
              </button>
            ))}
            {!results.length && <small>{tr("Sonuç yok.")}</small>}
          </div>
        </details>
      )}
    </div>
  );
}
