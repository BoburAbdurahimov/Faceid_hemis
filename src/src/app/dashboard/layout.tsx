'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/store/auth-store';
import { useAppStore } from '@/store/app-store';
import { useNotificationStore } from '@/store/notification-store';
import { t } from '@/lib/i18n';

const adminNav = [
  { href: '/dashboard',                 icon: '▣',  labelKey: 'nav.dashboard' },
  { href: '/dashboard/admin',           icon: '🔑', labelKey: 'Admin Panel' },
  { href: '/dashboard/students',        icon: '◎',  labelKey: 'nav.students' },
  { href: '/dashboard/groups',          icon: '⊡',  labelKey: 'nav.groups' },
  { href: '/dashboard/subjects',        icon: '◆',  labelKey: 'nav.subjects' },
  { href: '/dashboard/calendar',        icon: '📅', labelKey: 'Taqvim' },
  { href: '/dashboard/library',         icon: '≡',  labelKey: 'nav.library' },
];

const teacherNav = [
  { href: '/dashboard',                 icon: '▣',  labelKey: 'nav.dashboard' },
  { href: '/dashboard/subjects',        icon: '◆',  labelKey: 'nav.subjects' },
  { href: '/dashboard/calendar',        icon: '📅', labelKey: 'Taqvim' },
  { href: '/dashboard/library',         icon: '≡',  labelKey: 'nav.library' },
  { href: '/dashboard/exams',           icon: '✎',  labelKey: 'nav.exams' },
  { href: '/dashboard/exercises',       icon: '◈',  labelKey: 'nav.exercises' },
  { href: '/dashboard/analytics',       icon: '↗',  labelKey: 'nav.analytics' },
];

const studentNav = [
  { href: '/dashboard',                 icon: '▣',  labelKey: 'nav.dashboard' },
  { href: '/dashboard/subjects',        icon: '◆',  labelKey: 'nav.subjects' },
  { href: '/dashboard/calendar',        icon: '📅', labelKey: 'Taqvim' },
  { href: '/dashboard/library',         icon: '≡',  labelKey: 'nav.library' },
  { href: '/dashboard/exams',           icon: '✎',  labelKey: 'nav.exams' },
  { href: '/dashboard/exercises',       icon: '◈',  labelKey: 'nav.exercises' },
  { href: '/dashboard/ranking',         icon: '◉',  labelKey: 'nav.ranking' },
];

const bottomNav = [
  { href: '/dashboard/notifications',   icon: '⊙',  labelKey: 'nav.notifications' },
  { href: '/dashboard/profile',         icon: '○',  labelKey: 'nav.profile' },
  { href: '/dashboard/settings',        icon: '⊕',  labelKey: 'nav.settings' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, fetchUser, logout } = useAuthStore();
  const { locale, setLocale, theme, toggleTheme } = useAppStore();
  const { unreadCount, startPolling, stopPolling } = useNotificationStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      fetchUser().then(() => {
        if (!useAuthStore.getState().isAuthenticated) {
           router.push('/login');
        }
      });
    }
    
    startPolling();
    return () => stopPolling();
  }, [isAuthenticated, fetchUser, router, startPolling, stopPolling]);

  // Auto close sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  // Default to student if user is unavailable during hydration
  const navItems = user?.role === 'ADMIN' ? adminNav : user?.role === 'TEACHER' ? teacherNav : studentNav;

  const NavLink = ({ href, icon, labelKey }: { href: string; icon: string; labelKey: string }) => {
    const isActive = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
    return (
      <Link
        href={href}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '9px',
          padding: '9px 10px',
          borderRadius: '8px',
          fontSize: '13.5px',
          fontWeight: isActive ? 500 : 400,
          color: isActive ? 'var(--white)' : 'var(--muted)',
          background: isActive ? 'var(--text)' : 'transparent',
          textDecoration: 'none',
          transition: 'all 0.15s ease',
          marginBottom: '2px',
        }}
        onMouseEnter={(e) => {
          if (!isActive) {
            (e.currentTarget as HTMLElement).style.background = 'var(--bg)';
            (e.currentTarget as HTMLElement).style.color = 'var(--text)';
          }
        }}
        onMouseLeave={(e) => {
          if (!isActive) {
            (e.currentTarget as HTMLElement).style.background = 'transparent';
            (e.currentTarget as HTMLElement).style.color = 'var(--muted)';
          }
        }}
      >
        <span style={{ fontSize: '14px', lineHeight: 1, opacity: 0.8 }}>{icon}</span>
        {t(labelKey, locale)}
      </Link>
    );
  };

  if (!mounted) return null;

  return (
    <div suppressHydrationWarning style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div 
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(0,0,0,0.4)',
            zIndex: 35,
            backdropFilter: 'blur(2px)',
          }}
        />
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        {/* Logo */}
        <div style={{ marginBottom: '28px', paddingLeft: '10px' }}>
          <div style={{
            fontFamily: "'DM Serif Display', serif",
            fontSize: '20px',
            color: 'var(--text)',
            letterSpacing: '-0.3px',
          }}>
            EduFlow
          </div>
          {user && (
            <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '2px' }}>
              {user.role === 'ADMIN' ? 'Administrator' : user.role === 'TEACHER' ? "O'qituvchi" : 'Talaba'} · {user.name.split(' ')[0]}
            </div>
          )}
        </div>

        {/* Main Nav */}
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '10px', fontWeight: 500, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '12px 8px 4px' }}>
            Asosiy
          </div>
          {navItems.map((item) => <NavLink key={item.href} {...item} />)}
        </div>

        {/* Bottom Nav */}
        <div>
          <div style={{ height: '1px', background: 'var(--border)', margin: '16px 0' }} />
          <div style={{ fontSize: '10px', fontWeight: 500, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '0 8px 4px' }}>
            Tizim
          </div>
          {bottomNav.map((item) => {
            const isNotif = item.href.includes('notifications');
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 10px',
                  borderRadius: '8px',
                  fontSize: '13.5px',
                  color: pathname === item.href ? 'var(--white)' : 'var(--muted)',
                  background: pathname === item.href ? 'var(--text)' : 'transparent',
                  textDecoration: 'none',
                  transition: 'all 0.15s ease',
                  marginBottom: '2px',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                  <span style={{ fontSize: '14px' }}>{item.icon}</span>
                  {t(item.labelKey, locale)}
                </span>
                {isNotif && unreadCount > 0 && (
                  <span style={{
                    background: '#ef4444',
                    color: 'white',
                    borderRadius: '99px',
                    fontSize: '10px',
                    fontWeight: 600,
                    padding: '1px 6px',
                    minWidth: '18px',
                    textAlign: 'center',
                  }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}

          {/* User Footer */}
          <div style={{ height: '1px', background: 'var(--border)', margin: '16px 0 12px' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{
                width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
                background: user?.role === 'TEACHER' ? '#dcfce7' : '#dbeafe',
                color: user?.role === 'TEACHER' ? '#166534' : '#1e40af',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '11px', fontWeight: 600,
              }}>
                {user?.name?.charAt(0).toUpperCase()}
              </div>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text)', lineHeight: 1.2 }}>
                  {user?.name?.split(' ')[0]}
                </div>
                <div style={{ fontSize: '10px', color: 'var(--muted)' }}>
                  {user?.studentProfile?.stars ? `⭐ ${user.studentProfile.stars}` : ''}
                </div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--muted)', fontSize: '13px', padding: '4px',
                borderRadius: '6px', transition: 'all 0.15s',
              }}
              title="Chiqish"
            >
              ↪
            </button>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <div className="main-content" style={{ display: 'flex', flexDirection: 'column' }}>
        {/* Topbar */}
        <header style={{
          background: 'var(--white)',
          borderBottom: '1px solid var(--border)',
          padding: '14px 28px',
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          position: 'sticky',
          top: 0,
          zIndex: 30,
        }}>
          {/* Mobile Sidebar Toggle */}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="btn btn-icon mobile-only"
            style={{ borderRadius: '8px', width: '34px', height: '34px', fontSize: '18px', display: 'none' }}
            title="Menu"
          >
            ☰
          </button>

          {/* Page title from pathname */}
          <div style={{ flex: 1, fontSize: '13px', color: 'var(--muted)' }} className="page-title-breadcrumbs">
            {pathname.split('/').filter(Boolean).map((seg, i, arr) => (
              <span key={i}>
                <span style={{ color: i === arr.length - 1 ? 'var(--text)' : 'var(--muted)', fontWeight: i === arr.length - 1 ? 500 : 400 }}>
                  {seg.charAt(0).toUpperCase() + seg.slice(1)}
                </span>
                {i < arr.length - 1 && <span style={{ margin: '0 4px', opacity: 0.4 }}>/</span>}
              </span>
            ))}
          </div>

          <button
            onClick={toggleTheme}
            className="btn btn-icon"
            style={{ borderRadius: '8px', width: '34px', height: '34px', fontSize: '15px' }}
            title={theme === 'dark' ? "Yorug' rejim" : 'Tungi rejim'}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>

          {/* Locale switcher */}
          <div style={{ display: 'flex', gap: '2px' }}>
            {(['uz', 'ru'] as const).map((lng) => (
              <button
                key={lng}
                onClick={() => setLocale(lng)}
                className="filter-pill"
                style={{
                  background: locale === lng ? 'var(--text)' : 'var(--bg)',
                  color: locale === lng ? 'var(--white)' : 'var(--muted)',
                  borderColor: locale === lng ? 'var(--text)' : 'var(--border)',
                  padding: '4px 10px',
                  fontSize: '11px',
                }}
              >
                {lng.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Notification bell */}
          <Link href="/dashboard/notifications" style={{
            position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: '34px', height: '34px', borderRadius: '8px',
            border: '1px solid var(--border)', background: 'var(--bg)',
            color: 'var(--muted)', textDecoration: 'none', fontSize: '15px',
            transition: 'all 0.15s',
          }}>
            ⊙
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute', top: '-4px', right: '-4px',
                background: '#ef4444', color: 'white',
                borderRadius: '99px', fontSize: '9px', fontWeight: 700,
                padding: '1px 4px', minWidth: '16px', textAlign: 'center',
                border: '1.5px solid white',
              }}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>
        </header>

        {/* Page content */}
        <main style={{ flex: 1, padding: '28px' }}>
          {children}
        </main>
      </div>
    </div>
  );
}
