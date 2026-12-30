import type { ReactNode } from 'react';
import {
  ArrowDownLeft,
  BarChart3,
  Home,
  LogOut,
  Receipt,
  Wallet,
} from 'lucide-react';
import type { AppPage, AuthUser } from '../types/expense';

interface AppShellProps {
  user: AuthUser;
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: AppPage;
  label: string;
  mobileLabel: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
  { id: 'expenses', label: 'Expenses', mobileLabel: 'Expenses', icon: Receipt },
  { id: 'income', label: 'Income', mobileLabel: 'Income', icon: ArrowDownLeft },
  {
    id: 'visuals',
    label: 'Visualisation',
    mobileLabel: 'Visuals',
    icon: BarChart3,
  },
];

export function AppShell({
  user,
  activePage,
  onNavigate,
  onSignOut,
  children,
}: AppShellProps) {
  const userInitial = (
    user.name.trim()[0] ||
    user.username[0] ||
    'U'
  ).toUpperCase();

  return (
    <div className="workspace-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar-brand">
          <div
            className={`brand-icon ${activePage === 'income' ? 'is-income' : ''}`}
          >
            <Wallet size={20} />
          </div>
          <div>
            <h1>ExpensePulse</h1>
            <span>Personal Finance</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-link ${isActive ? 'is-active' : ''} ${
                  item.id === 'income' ? 'is-income-link' : ''
                }`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user" title={`@${user.username}`}>
            <span className="user-avatar">{userInitial}</span>
            <div className="sidebar-user-meta">
              <strong>{user.name}</strong>
              <span>@{user.username}</span>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-signout"
            onClick={onSignOut}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="mobile-topbar">
        <div className="brand">
          <div
            className={`brand-icon mobile-brand-icon ${activePage === 'income' ? 'is-income' : ''}`}
          >
            <Wallet size={18} />
          </div>
          <h1>ExpensePulse</h1>
        </div>

        <div className="mobile-topbar-actions">
          <div className="user-pill mobile-user-pill" title={`@${user.username}`}>
            <span className="user-avatar">{userInitial}</span>
            <span>{user.name}</span>
          </div>
          <button
            type="button"
            className="icon-btn logout-btn"
            onClick={onSignOut}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {/* Page Body */}
      <main className="workspace-main">
        <div className="workspace-content">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Bottom navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav-item ${isActive ? 'is-active' : ''} ${
                item.id === 'income' ? 'is-income-link' : ''
              }`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              <span className="bottom-nav-icon">
                <Icon size={20} />
              </span>
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
