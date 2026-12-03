import React, { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  UserCheck,
  FileUp,
  FileSpreadsheet,
  Wallet,
  Calculator,
  Scale,
  FileCheck2,
  FolderClock,
  RefreshCw,
  Bell,
  Bot,
  MessageSquarePlus,
  Menu,
  X,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { useTaxYear, ASSESSMENT_YEARS } from '../context/TaxYearContext';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/profile', label: 'My Profile', icon: UserCheck },
  { to: '/form16', label: 'Upload Form 16', icon: FileUp },
  { to: '/ais', label: 'Form 26AS / AIS', icon: FileSpreadsheet },
  { to: '/income-deductions', label: 'Income & Deductions', icon: Wallet },
  { to: '/tax-calculator', label: 'Tax Calculator', icon: Calculator },
  { to: '/regime-comparison', label: 'Regime Comparison', icon: Scale },
  { to: '/file-itr', label: 'File Income Tax Return', icon: FileCheck2 },
  { to: '/filed-returns', label: 'My Filed Returns', icon: FolderClock },
  { to: '/refund-tracking', label: 'Refund Tracking', icon: RefreshCw },
  { to: '/notifications', label: 'Notifications', icon: Bell, showBadge: true },
  { to: '/assistant', label: 'Tax Assistant', icon: Bot },
  { to: '/feedback', label: 'Feedback', icon: MessageSquarePlus },
];

export default function Layout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { assessmentYear, setAssessmentYear, profile, unreadCount } = useTaxYear();
  const location = useLocation();

  const currentNav = NAV_ITEMS.find((item) => item.to === location.pathname);

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0f3d7a] text-white">
      {/* Brand */}
      <div className="px-5 py-4 border-b border-blue-800/70 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3" onClick={() => setMobileOpen(false)}>
          <div className="w-9 h-9 rounded-lg bg-white text-[#0f3d7a] flex items-center justify-center font-extrabold shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-base font-bold leading-tight tracking-tight">TaxEase</div>
            <div className="text-[11px] text-blue-200 font-medium">
              Online Income Tax Filing
            </div>
          </div>
        </Link>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-md text-blue-100 hover:bg-blue-800"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon, showBadge }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-white text-[#0f3d7a] shadow-sm font-semibold'
                  : 'text-blue-100 hover:bg-blue-800/60 hover:text-white'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </span>
            {showBadge && unreadCount > 0 && (
              <span className="ml-2 px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-400 text-slate-900">
                {unreadCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer note */}
      <div className="p-4 border-t border-blue-800/70 text-[11px] text-blue-200">
        <div className="font-semibold text-white mb-0.5">OITFS Academic Prototype</div>
        <div>Direct Taxpayer Workspace (No Login Required)</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Prototype Banner */}
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-xs text-amber-900 flex items-center justify-center gap-2">
          <Info className="w-3.5 h-3.5 shrink-0 text-amber-700" />
          <span>
            <strong>Prototype Demonstration Mode:</strong> Uses configurable demonstration tax rules and simulated government services (AIS/26AS, Aadhaar OTP, Net Banking). Not an official Income Tax Department portal.
          </span>
        </div>

        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                {currentNav ? currentNav.label : 'TaxEase Portal'}
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                TaxEase – Online Income Tax Filing System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Assessment Year Selector */}
            <div className="flex items-center gap-2">
              <label htmlFor="global-ay" className="text-xs font-semibold text-slate-500 hidden md:inline">
                Assessment Year:
              </label>
              <select
                id="global-ay"
                value={assessmentYear}
                onChange={(e) => setAssessmentYear(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs sm:text-sm font-semibold text-[#0f3d7a] focus:border-blue-600 focus:outline-none"
              >
                {ASSESSMENT_YEARS.map((ay) => (
                  <option key={ay.value} value={ay.value}>
                    {ay.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Notification Shortcut */}
            <Link
              to="/notifications"
              className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>

            {/* Taxpayer Badge */}
            <Link
              to="/profile"
              className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-slate-200"
            >
              <div className="w-8 h-8 rounded-full bg-blue-100 text-[#0f3d7a] font-bold text-xs flex items-center justify-center">
                {profile?.full_name
                  ? profile.full_name
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                  : 'AS'}
              </div>
              <div className="text-left">
                <div className="text-xs font-semibold text-slate-800 leading-tight">
                  {profile?.full_name || 'Aarav Sharma'}
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  PAN: {profile?.pan || 'ABCDE1234F'}
                </div>
              </div>
            </Link>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
