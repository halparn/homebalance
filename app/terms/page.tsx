export const metadata = {
  alternates: { canonical: "https://alesio.app/terms" },
  title: "Terms of Service | Alesio",
};

export default function TermsPage() {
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
        <h1>Kullanım Koşulları</h1>
        <p>Son güncelleme: 23 Aralık 2026</p>
        <p>
          <a href="#english">English version</a>
        </p>
        <p>
          Alesio ev harcamalarını, görevleri ve ortak bakiyeleri takip etmek
          için sunulur. Banka, ödeme hizmeti veya finansal danışmanlık hizmeti
          değildir.
        </p>
        <p>
          Kullanıcılar girdikleri bilgilerin doğruluğundan, hesap güvenliğinden
          ve paylaşmaya yetkili oldukları verileri kullanmaktan sorumludur.
          Yetkisiz erişim ve hizmetin kötüye kullanılması yasaktır.
        </p>
        <p>
          Hizmet olduğu gibi sunulur. Hesaplamaları ve kayıtları kontrol etmek
          kullanıcının sorumluluğundadır. Hizmet değişebilir veya kesintiye
          uğrayabilir. Kötüye kullanım durumunda erişim sınırlandırılabilir.
          Yasal tüketici hakları saklıdır.
        </p>
        <p>Kişisel verilerin işlenmesi için gizlilik politikasına bakınız.</p>
        <p>
          İletişim: <a href="mailto:halparn@gmail.com">halparn@gmail.com</a>
        </p>
        <a href="/privacy">Gizlilik Politikası</a>
      </section>
      <hr />
      <section lang="en" id="english">
        <h2>Terms of Service</h2>
        <p>Last updated: December 23, 2026</p>
        <p>
          Alesio is provided to track household expenses, tasks and shared
          balances. It is not a bank, payment service or financial advisory
          service.
        </p>
        <p>
          Users are responsible for accurate entries, account security and
          sharing only data they are authorized to share. Unauthorized access
          and misuse are prohibited.
        </p>
        <p>
          The service is provided as is. Users should verify calculations and
          records. The service may change or experience interruptions. Access
          may be restricted for misuse. Mandatory statutory rights remain
          unaffected.
        </p>
        <p>
          See our privacy policy for information about personal data processing.
        </p>
        <p>
          Contact: <a href="mailto:halparn@gmail.com">halparn@gmail.com</a>
        </p>
        <a href="/privacy">Privacy Policy</a>
      </section>
    </main>
  );
}
