export const groups = [
  ["🏠", "Konut", ["Kira", "Aidat", "Ortak kredi", "Ev ihtiyaçları"]],
  ["💡", "Faturalar", ["Elektrik", "Su", "Doğalgaz", "İnternet", "Telefon"]],
  [
    "🛒",
    "Gıda",
    ["Market", "Dışarıda yemek", "Yemek siparişi", "Kafe ve kahve"],
  ],
  [
    "🧹",
    "Ev ve temizlik",
    ["Temizlik ürünleri", "Mobilya ve dekorasyon", "Bakım ve onarım"],
  ],
  [
    "🚗",
    "Ulaşım",
    [
      "Akaryakıt",
      "Toplu taşıma",
      "Taksi",
      "Otopark ve geçiş",
      "Araç bakım ve onarım",
    ],
  ],
  [
    "🐾",
    "Evcil hayvan",
    ["Evcil hayvan", "Mama ve kum", "Veteriner", "Evcil hayvan ihtiyaçları"],
  ],
  ["🎬", "Yaşam", ["Eğlence", "Seyahat", "Abonelikler", "Spor"]],
  ["🩺", "Sağlık", ["Sağlık", "Eczane", "Kişisel bakım"]],
  ["📦", "Diğer", ["Sigorta", "Vergi", "Hediye", "Diğer"]],
];
export const builtins = groups.flatMap(([, , cats]) => cats);
export const categoryKey = (cat) =>
  cat === "Temizlik ve Temizlik ürünleri" ? "Temizlik ürünleri" : cat;
export const kinds = {
  fixed: "Sabit",
  variable: "Değişken",
  periodic: "Dönemsel",
};
export const categoryIcon = (cat) =>
  groups.find(([, , cats]) => cats.includes(cat))?.[0] ?? "🏷️";
