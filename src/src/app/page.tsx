'use client';

import Link from 'next/link';

export default function HomePage() {
  return (
    <div suppressHydrationWarning style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Hero Section */}
      <nav style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '20px 40px',
        borderBottom: '1px solid var(--border)',
        background: 'var(--bg-card)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #6366f1, #06b6d4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            fontWeight: 800,
            fontSize: '18px',
          }}>E</div>
          <span style={{ fontWeight: 700, fontSize: '22px' }}>
            <span className="gradient-text">EduFlow</span>
          </span>
        </div>
        <Link href="/login" className="btn btn-primary">
          Kirish / Войти
        </Link>
      </nav>

      <main style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '60px 40px',
        background: 'var(--bg)',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Background decorations */}
        <div style={{
          position: 'absolute',
          width: '600px',
          height: '600px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)',
          top: '-200px',
          right: '-200px',
        }} />
        <div style={{
          position: 'absolute',
          width: '400px',
          height: '400px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(6,182,212,0.08) 0%, transparent 70%)',
          bottom: '-150px',
          left: '-100px',
        }} />

        <div style={{ textAlign: 'center', maxWidth: '700px', position: 'relative', zIndex: 1 }} className="animate-fade-in">
          <div className="badge badge-primary" style={{ marginBottom: '16px', fontSize: '13px', padding: '6px 16px' }}>
            🎓 O&apos;quv Boshqaruv Tizimi
          </div>
          <h1 style={{
            fontSize: '56px',
            fontWeight: 800,
            lineHeight: 1.1,
            marginBottom: '20px',
            letterSpacing: '-0.02em',
          }}>
            Ta&apos;limni <span className="gradient-text">zamonaviy</span> usulda boshqaring
          </h1>
          <p style={{
            fontSize: '18px',
            color: 'var(--text-secondary)',
            lineHeight: 1.7,
            marginBottom: '40px',
          }}>
            Guruhlar, imtihonlar, materiallar va talabalar reytingini bir joydan boshqaring.
            Xavfsiz login va parol orqali kirish tizimi bilan.
          </p>
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href="/login" className="btn btn-primary btn-lg" style={{ minWidth: '180px' }}>
              🚀 Boshlash
            </Link>
            <Link href="/login" className="btn btn-secondary btn-lg" style={{ minWidth: '180px' }}>
              📖 Batafsil
            </Link>
          </div>

          {/* Feature cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            marginTop: '60px',
          }}>
            {[
              { icon: '🔐', title: 'Xavfsiz kirish', desc: 'Login va parol orqali xavfsiz kirish' },
              { icon: '📊', title: 'Tahlillar', desc: 'Real vaqtda statistika va grafiklar' },
              { icon: '📝', title: 'Imtihonlar', desc: 'Test va yozma imtihonlar tizimi' },
              { icon: '🏆', title: 'Reyting', desc: 'Yulduzlar va reyting tizimi' },
            ].map((f, i) => (
              <div key={i} className="card" style={{ padding: '24px', textAlign: 'left' }}>
                <div style={{ fontSize: '28px', marginBottom: '12px' }}>{f.icon}</div>
                <h3 style={{ fontWeight: 600, marginBottom: '6px' }}>{f.title}</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </main>

      <footer style={{
        padding: '20px 40px',
        borderTop: '1px solid var(--border)',
        textAlign: 'center',
        color: 'var(--text-muted)',
        fontSize: '13px',
      }}>
        © 2024 EduFlow LMS. Barcha huquqlar himoyalangan.
      </footer>
    </div>
  );
}
