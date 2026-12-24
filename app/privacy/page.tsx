export const metadata = {
  alternates: { canonical: "https://alesio.app/privacy" },
  title: "Privacy Policy | Alesio",
};

export default function PrivacyPage() {
  return (
    <main
      style={{
        maxWidth: 760,
        margin: "0 auto",
        padding: "32px 24px",
        lineHeight: 1.8,
      }}
    >
      <a className="wordmark" href="/">
        Alesio
      </a>
      <section lang="tr">
        <h1>Gizlilik Politikası</h1>
        <p>Son güncelleme: 23 Aralık 2026</p>
        <p>
          <a href="#english">English version</a>
        </p>
        <p>
          Alesio, kimlik doğrulama ve erişim yönetimi için e-posta, hesap
          kimliği ve Google temel profil bilgilerini işler. Kullanıcıların
          girdiği harcamalar, transferler, görevler, bütçeler, fişler, tercihler
          ve bildirim cihaz bilgileri de işlenebilir.
        </p>
        <p>
          Google ile giriş yalnızca kimlik doğrulama içindir. Gmail, Drive veya
          kişilere erişim talep edilmez. Google kullanıcı verileri satılmaz veya
          reklam amacıyla kullanılmaz.
        </p>
        <p>
          Veriler ev yönetimi, bakiye hesaplama, üyelik ve bildirimler için
          kullanılır. Supabase kimlik doğrulama, veritabanı ve depolama; Vercel
          barındırma sağlar. Yetkili ev üyeleri ortak kayıtlara erişebilir.
        </p>
        <p>
          Veriler hizmet için gerekli olduğu sürece saklanabilir. Erişim,
          düzeltme ve silme talepleri aşağıdaki adrese iletilebilir. Diğer
          üyeleri etkileyen ortak kayıtlar ayrıca değerlendirilir.
        </p>
        <p>
          İletişim: <a href="mailto:halparn@gmail.com">halparn@gmail.com</a>
        </p>
        <a href="/terms">Kullanım Koşulları</a>
      </section>
      <hr />
      <section lang="en" id="english">
        <h2>Privacy Policy</h2>
        <p>Last updated: December 23, 2026</p>
        <p>
          Alesio processes email addresses, account identifiers and basic Google
          profile information for authentication and access management.
          User-submitted expenses, transfers, tasks, budgets, receipts,
          preferences and notification device information may also be processed.
        </p>
        <p>
          Google Sign-In is used only for authentication. We do not request
          access to Gmail, Drive or contacts. Google user data is not sold or
          used for advertising.
        </p>
        <p>
          Data supports household management, balance calculations, memberships
          and notifications. Supabase provides authentication, database and
          storage services; Vercel provides hosting. Authorized household
          members can access shared records.
        </p>
        <p>
          Data may be retained as needed to provide the service. Contact us to
          request access, correction or deletion. Shared records affecting other
          members may require additional review.
        </p>
        <p>
          Contact: <a href="mailto:halparn@gmail.com">halparn@gmail.com</a>
        </p>
        <a href="/terms">Terms of Service</a>
      </section>
    </main>
  );
}
