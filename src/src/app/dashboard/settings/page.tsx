'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { t } from '@/lib/i18n';
import { formatDate } from '@/lib/format-date';

// Dynamic import for @simplewebauthn/browser (client-only)
let startRegistration: typeof import('@simplewebauthn/browser').startRegistration;
let browserSupportsWebAuthn: typeof import('@simplewebauthn/browser').browserSupportsWebAuthn;

if (typeof window !== 'undefined') {
  import('@simplewebauthn/browser').then((mod) => {
    startRegistration = mod.startRegistration;
    browserSupportsWebAuthn = mod.browserSupportsWebAuthn;
  });
}

interface WebAuthnDevice {
  id: string;
  deviceType: string;
  createdAt: string;
}

export default function SettingsPage() {
  const { locale, setLocale, theme, toggleTheme } = useAppStore();
  const { user } = useAuthStore();

  // WebAuthn state
  const [webauthnSupported, setWebauthnSupported] = useState(false);
  const [devices, setDevices] = useState<WebAuthnDevice[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const checkSupport = () => {
      if (browserSupportsWebAuthn) {
        setWebauthnSupported(browserSupportsWebAuthn());
      } else {
        setTimeout(checkSupport, 100);
      }
    };
    checkSupport();
  }, []);

  const fetchDevices = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/webauthn/credentials');
      const data = await res.json();
      if (data.success) setDevices(data.data || []);
    } catch {
      // silent
    } finally {
      setLoadingDevices(false);
    }
  }, []);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const handleRegisterDevice = async () => {
    setRegistering(true);
    try {
      // 1. Get challenge
      const challengeRes = await fetch('/api/auth/webauthn/register/challenge');
      const challengeData = await challengeRes.json();

      if (!challengeData.success) {
        showToast('error', challengeData.error || t('webauthn.error', locale));
        setRegistering(false);
        return;
      }

      // 2. Start registration ceremony
      const regResponse = await startRegistration({ optionsJSON: challengeData.data });

      // 3. Verify with server
      const verifyRes = await fetch('/api/auth/webauthn/register/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regResponse),
      });
      const verifyData = await verifyRes.json();

      if (verifyData.success) {
        showToast('success', t('webauthn.register.success', locale));
        fetchDevices(); // refresh list
      } else {
        showToast('error', verifyData.error || t('webauthn.error', locale));
      }
    } catch (err: unknown) {
      if (err instanceof Error && (err.name === 'NotAllowedError' || err.name === 'AbortError')) {
        showToast('error', t('webauthn.cancelled', locale));
      } else {
        showToast('error', t('webauthn.error', locale));
      }
    } finally {
      setRegistering(false);
    }
  };

  const handleDeleteDevice = async (deviceId: string) => {
    if (!confirm(t('webauthn.delete.confirm', locale))) return;

    try {
      const res = await fetch(`/api/auth/webauthn/credentials?id=${deviceId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setDevices((prev) => prev.filter((d) => d.id !== deviceId));
        showToast('success', 'Qurilma o\'chirildi');
      }
    } catch {
      showToast('error', t('webauthn.error', locale));
    }
  };

  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '24px' }}>⚙️ {t('nav.settings', locale)}</h1>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '600px' }}>
        {/* Profile */}
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ fontWeight: 600, marginBottom: '16px' }}>👤 {t('nav.profile', locale)}</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
            <div style={{
              width: '60px', height: '60px', borderRadius: '50%',
              background: 'var(--text)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'white', fontWeight: 600, fontSize: '24px',
            }}>
              {user?.name?.charAt(0) || '?'}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '18px' }}>{user?.name}</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                {user?.email || user?.username} · {user?.role === 'TEACHER' ? '👨‍🏫 O\'qituvchi' : '🎓 Talaba'}
              </div>
            </div>
          </div>
        </div>

        {/* WebAuthn / Biometric Login */}
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ fontWeight: 600, marginBottom: '16px' }}>
            🔐 {t('webauthn.section.title', locale)}
          </h3>

          {!webauthnSupported ? (
            <div style={{
              padding: '16px',
              borderRadius: '8px',
              background: 'var(--amber-bg)',
              color: 'var(--amber)',
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}>
              ⚠️ {t('webauthn.unsupported', locale)}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Register button */}
              <button
                className="btn btn-primary btn-lg"
                onClick={handleRegisterDevice}
                disabled={registering}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  color: '#fff',
                  border: 'none',
                  padding: '14px',
                  borderRadius: '10px',
                  fontWeight: 600,
                  fontSize: '14px',
                  cursor: registering ? 'not-allowed' : 'pointer',
                  opacity: registering ? 0.7 : 1,
                  transition: 'all 0.2s',
                }}
              >
                {registering ? (
                  <>
                    <span style={{
                      width: '16px',
                      height: '16px',
                      border: '2px solid rgba(255,255,255,0.3)',
                      borderTopColor: '#fff',
                      borderRadius: '50%',
                      animation: 'spin 0.6s linear infinite',
                      display: 'inline-block',
                    }} />
                    Ro&apos;yxatdan o&apos;tkazilmoqda...
                  </>
                ) : (
                  <>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/>
                      <path d="M12 8v8M8 12h8"/>
                    </svg>
                    {t('webauthn.register', locale)}
                  </>
                )}
              </button>

              {/* Device List */}
              <div>
                <div style={{
                  fontSize: '13px',
                  color: 'var(--text-muted)',
                  marginBottom: '8px',
                  fontWeight: 500,
                }}>
                  {t('webauthn.registered.devices', locale)} ({devices.length})
                </div>

                {loadingDevices ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {[1, 2].map((i) => (
                      <div key={i} className="skeleton" style={{ height: '52px', borderRadius: '8px' }} />
                    ))}
                  </div>
                ) : devices.length === 0 ? (
                  <div style={{
                    padding: '24px',
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    fontSize: '13px',
                    borderRadius: '8px',
                    border: '1px dashed var(--border)',
                  }}>
                    <div style={{ fontSize: '28px', marginBottom: '8px' }}>📱</div>
                    {t('webauthn.no.devices', locale)}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {devices.map((device, index) => (
                      <div
                        key={device.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '12px 14px',
                          borderRadius: '8px',
                          border: '1px solid var(--border)',
                          background: 'var(--bg)',
                          transition: 'all 0.15s',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontSize: '18px' }}>
                            {device.deviceType === 'multiDevice' ? '☁️' : '📱'}
                          </span>
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 500 }}>
                              {device.deviceType === 'multiDevice'
                                ? `Synced Passkey #${index + 1}`
                                : `Device Passkey #${index + 1}`}
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              {formatDate(device.createdAt, 'd MMM, yyyy', locale)}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeleteDevice(device.id)}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '6px',
                            border: '1px solid rgba(239,68,68,0.2)',
                            background: 'var(--red-bg)',
                            color: 'var(--red)',
                            fontSize: '12px',
                            cursor: 'pointer',
                            transition: 'all 0.15s',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--red)';
                            e.currentTarget.style.color = '#fff';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'var(--red-bg)';
                            e.currentTarget.style.color = 'var(--red)';
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Info text */}
              <div style={{
                fontSize: '12px',
                color: 'var(--text-muted)',
                lineHeight: '1.5',
                padding: '12px',
                borderRadius: '8px',
                background: 'var(--bg)',
              }}>
                💡 {locale === 'uz'
                  ? 'Face ID, Touch ID yoki Windows Hello orqali tezda tizimga kirishingiz mumkin. Biometrik ma\'lumotlar serverda saqlanmaydi.'
                  : 'Вы можете быстро войти в систему через Face ID, Touch ID или Windows Hello. Биометрические данные не хранятся на сервере.'}
              </div>
            </div>
          )}
        </div>

        {/* Theme */}
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ fontWeight: 600, marginBottom: '16px' }}>🎨 Mavzu</h3>
          <div style={{ display: 'flex', gap: '12px' }}>
            {(['light', 'dark'] as const).map((t_) => (
              <button key={t_} className={`btn ${theme === t_ ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => { if (theme !== t_) toggleTheme(); }} style={{ flex: 1 }}>
                {t_ === 'dark' ? '🌙 Qorong\'u' : '☀️ Yorug\''}
              </button>
            ))}
          </div>
        </div>

        {/* Language */}
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ fontWeight: 600, marginBottom: '16px' }}>🌐 {t('common.language', locale)}</h3>
          <div style={{ display: 'flex', gap: '12px' }}>
            {([{ code: 'uz' as const, label: '🇺🇿 O\'zbekcha' }, { code: 'ru' as const, label: '🇷🇺 Русский' }]).map((l) => (
              <button key={l.code}
                className={`btn ${locale === l.code ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setLocale(l.code)} style={{ flex: 1 }}>
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Toast notification */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.type === 'success' ? '✅' : '❌'} {toast.message}
        </div>
      )}

      {/* Spinner animation */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
