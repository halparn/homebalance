export const metadata = { title: "HomeBalance" };

export default function AboutPage() {
  return (
    <main
      style={{
        maxWidth: 760,
        margin: "0 auto",
        padding: "32px 24px",
        lineHeight: 1.8,
      }}
    >
      <h1>HomeBalance</h1>
      <section lang="tr">
        <h2>Ortak yaşam, dengeli paylaşım</h2>
        <p>
          Ev harcamalarını, ortak bakiyeleri ve ev işlerini birlikte takip
          edin. Bütçelerinizi planlayın ve ev içindeki katkıları görün.
        </p>
        <p>
          Google ile giriş, kimlik doğrulama ve hesap tanımlama için
          kullanılır.
        </p>
        <p>
          <a href="/">HomeBalance uygulamasını aç</a>
        </p>
        <p>
          <a href="/privacy">Gizlilik Politikası</a>
          {" · "}
          <a href="/terms">Kullanım Koşulları</a>
        </p>
      </section>
      <hr />
      <section lang="en">
        <h2>A balanced home starts here</h2>
        <p>
          Track shared expenses, household balances and chores together.
          Plan budgets and understand each member's contributions.
        </p>
        <p>
          Google Sign-In is used for authentication and account
          identification.
        </p>
        <p>
          <a href="/">Open HomeBalance</a>
        </p>
        <p>
          <a href="/privacy">Privacy Policy</a>
          {" · "}
          <a href="/terms">Terms of Service</a>
        </p>
      </section>
      <p>
        Contact: <a href="mailto:halparn@gmail.com">halparn@gmail.com</a>
      </p>
    </main>
  );
}
