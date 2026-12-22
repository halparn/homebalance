import english from "./en.json" with { type: "json" };

const preference = "household.language";
export let language =
  typeof window !== "undefined" &&
  window.localStorage.getItem(preference) === "en"
    ? "en"
    : "tr";
export const locale = () => (language === "en" ? "en-GB" : "tr-TR");
export const tr = (text) =>
  language === "en" && Object.hasOwn(english, text)
    ? english[text]
    : text === "Temizlik ürünleri"
      ? "Temizlik ve Temizlik ürünleri"
      : text;
export const percent = (value) =>
  language === "en" ? value + "%" : "%" + value;
export function setLanguage(next) {
  language = next === "en" ? "en" : "tr";
  if (typeof window !== "undefined")
    window.localStorage.setItem(preference, language);
}

const singular = {
  iş: "chore",
  "aktif gün": "active day",
  "iş ·": "chore ·",
  "iş · Uzmanlık:": "chore · Specialty:",
  kategori: "category",
  ay: "month",
  "yeni rozet": "new badge",
  puan: "point",
  kez: "time",
};
export function unit(key, count) {
  return language === "en" && count === 1 && Object.hasOwn(singular, key)
    ? singular[key]
    : tr(key);
}
