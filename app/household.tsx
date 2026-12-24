"use client";
import { tr } from "../src/locale.js";
import { Language, useLanguage } from "../src/Language";
import App from "../src/main";
import { connect } from "./supabase";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const cloud = url && key ? connect(url, key) : null;
export default function Household() {
  const choose = useLanguage();
  if (!cloud)
    return (
      <main className="login">
        <article>
          <h1 className="wordmark">Alesio</h1>
          <Language onChange={choose} />
          <p>{tr("Güvenli bağlantı henüz yapılandırılmadı.")}</p>
        </article>
      </main>
    );
  return <App cloud={cloud} />;
}
