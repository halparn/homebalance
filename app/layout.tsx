import type { ReactNode } from "react";
import "@fontsource-variable/plus-jakarta-sans/index.css";
import "../src/style.css";
export const metadata = {
  title: "Household · Evimiz",
  verification: {
    google: "gDDzXK23mHL6YDDoU-U9UWEDzrY606Wmm4EXU4I_sKU",
  },
  manifest: "/home.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
  robots: { index: false, follow: false },
};
export const viewport = { themeColor: "#6541cf", viewportFit: "cover" };
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
