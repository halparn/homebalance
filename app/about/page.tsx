export const metadata = {
  alternates: { canonical: "https://alesio.app/about" },
  title: "Alesio",
};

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
      <h1 className="wordmark">Alesio</h1>
      <section lang="tr">
        <h2>Ortak yaşam, dengeli paylaşım</h2>
        <p>
          Alesio ile ortak harcamaları ve bakiyeleri takip edin. Ev bütçesini
          birlikte planlayın, ev işlerini ve sorumlulukları paylaşın.
        </p>
        <p>
          Google ile giriş, kimlik doğrulama ve hesap tanımlama için kullanılır.
        </p>
        <p>
          <a href="/">Alesio uygulamasını aç</a>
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
          Use Alesio to track shared expenses and balances, plan household
          budgets, and share chores and responsibilities.
        </p>
        <p>
          Google Sign-In is used for authentication and account identification.
        </p>
        <p>
          <a href="/">Open Alesio</a>
        </p>
        <p>
          <a href="/privacy">Privacy Policy</a>
          {" · "}
          <a href="/terms">Terms of Service</a>
        </p>
      </section>
      <p>
        İletişim / Contact:{" "}
        <a href="mailto:halparn@gmail.com">halparn@gmail.com</a>
      </p>
    </main>
  );
}
