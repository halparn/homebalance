import React, { useEffect, useState } from "react";
import { language, setLanguage, tr } from "./locale.js";

export function useLanguage() {
  const [active, activate] = useState(language);
  useEffect(() => {
    document.documentElement.lang = active;
    document.title =
      active === "en" ? "Household · Our home" : "Household · Evimiz";
  }, [active]);
  return (next) => {
    setLanguage(next);
    activate(language);
  };
}
export function Language({ onChange }) {
  return (
    <div role="group" className="language" aria-label={tr("Dil")}>
      {["tr", "en"].map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={language === code}
          onClick={() => onChange(code)}
        >
          {code === "tr" ? "Türkçe" : "English"}
        </button>
      ))}
    </div>
  );
}
