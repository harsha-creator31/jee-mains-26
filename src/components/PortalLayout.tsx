import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Compass,
  FilePlus2,
  Gamepad2,
  Globe,
  GraduationCap,
  History,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  X,
  Youtube,
} from 'lucide-react';
import { AppNotification, LoginRecord, UserAccount } from '../types';

export type ActiveTab =
  | 'overview'
  | 'profile'
  | 'faculty'
  | 'syllabus'
  | 'tutor'
  | 'quiz'
  | 'games'
  | 'planner'
  | 'calendar'
  | 'youtube'
  | 'research'
  | 'teacher-resources'
  | 'admin-users'
  | 'admin-resources'
  | 'admin-syllabus'
  | 'admin-audit';

interface PortalLayoutProps {
  currentUser: UserAccount;
  loginHistory: LoginRecord[];
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onLogout: () => void;
  notifications: AppNotification[];
  onMarkNotificationsRead: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  children: React.ReactNode;
}

export function PortalLayout({
  currentUser,
  loginHistory,
  activeTab,
  onSelectTab,
  onLogout,
  notifications,
  onMarkNotificationsRead,
  theme,
  onToggleTheme,
  children,
}: PortalLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const visibleNotifications = notifications.filter(
    (n) => n.targetRole === 'all' || n.targetRole === currentUser.role
  );
  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const studentNav: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <Compass className="w-4 h-4" /> },
    { id: 'profile', label: 'My Resume & Profile', icon: <User className="w-4 h-4" /> },
    { id: 'faculty', label: 'Teachers & Mentors', icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'syllabus', label: 'Syllabus & Resources', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'tutor', label: 'AI STEM Tutor', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'quiz', label: 'AI Practice Quiz', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'games', label: 'Study Games & QR', icon: <Gamepad2 className="w-4 h-4" /> },
    { id: 'planner', label: 'Study Planner', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'calendar', label: 'Study Calendar', icon: <Calendar className="w-4 h-4" /> },
    { id: 'youtube', label: 'YouTube Lectures', icon: <Youtube className="w-4 h-4" /> },
    { id: 'research', label: 'Web Research', icon: <Globe className="w-4 h-4" /> },
  ];

  const teacherNav: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'teacher-resources', label: 'Quiz Rooms & Resources', icon: <FilePlus2 className="w-4 h-4" /> },
    { id: 'profile', label: 'My Resume & CV', icon: <User className="w-4 h-4" /> },
    { id: 'syllabus', label: 'Syllabus Reference', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'games', label: 'Study Games & QR', icon: <Gamepad2 className="w-4 h-4" /> },
    { id: 'youtube', label: 'YouTube Lectures', icon: <Youtube className="w-4 h-4" /> },
    { id: 'research', label: 'Web Research', icon: <Globe className="w-4 h-4" /> },
    { id: 'tutor', label: 'AI STEM Tutor', icon: <Sparkles className="w-4 h-4" /> },
  ];

  const adminNav: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'admin-users', label: 'Teachers & Users', icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'admin-resources', label: 'Resource Review', icon: <CheckCircle2 className="w-4 h-4" /> },
    { id: 'admin-syllabus', label: 'Syllabus & Concepts', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'admin-audit', label: 'Audit Log', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  const navItems =
    currentUser.role === 'admin'
      ? adminNav
      : currentUser.role === 'teacher'
        ? teacherNav
        : studentNav;

  const userLoginHistory = loginHistory.filter((item) => item.userId === currentUser.id);

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <div className="px-2 pt-1">
          <div className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
            JEEVERSE AI
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 capitalize">
            {currentUser.role} Portal · JEE Main 2027
          </p>
        </div>

        <nav className="space-y-1" aria-label="Portal Navigation">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-50'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            {currentUser.name}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {currentUser.email}
          </div>
          <div className="text-[11px] text-blue-700 dark:text-blue-400 capitalize mt-0.5">
            {currentUser.role === 'student'
              ? currentUser.studentProfile?.classLevel || 'Student'
              : currentUser.role === 'teacher'
                ? currentUser.teacherProfile?.designation || 'Verified Faculty'
                : 'Portal Administrator'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setHistoryOpen(true)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <History className="w-3.5 h-3.5" />
          <span>Login History ({userLoginHistory.length})</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 z-10 overflow-y-auto">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3 right-3 p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Menu className="w-5 h-5" />
              </button>
              <span className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-50 truncate">
                {navItems.find((i) => i.id === activeTab)?.label || 'JEEVERSE AI'}
              </span>
            </div>

            <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {currentUser.name}
              </span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{currentUser.role} Portal</span>
              {currentUser.role === 'teacher' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{currentUser.teacherStatus || 'pending'}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  if (!notifOpen && unreadCount > 0) onMarkNotificationsRead();
                }}
                aria-label="Notifications"
                className="relative p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-4 z-40">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Notifications
                    </h3>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Close
                    </button>
                  </div>
                  {visibleNotifications.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                      No notifications right now.
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-72 overflow-y-auto">
                      {visibleNotifications.map((n) => (
                        <div
                          key={n.id}
                          className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {n.title}
                            </span>
                            <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                              {n.createdAt}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                            {n.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8">{children}</main>
      </div>

      {/* Login History Modal */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
                  Account Login History
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {currentUser.name} · {currentUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {userLoginHistory.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                  No sign-in events recorded yet for this account.
                </p>
              ) : (
                userLoginHistory.map((item) => (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-medium text-slate-900 dark:text-slate-100 capitalize">
                        {item.action === 'register'
                          ? 'Account Created'
                          : item.action === 'switch'
                            ? 'Account Switched'
                            : 'Signed In'}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 truncate">
                        {item.device}
                      </div>
                    </div>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {item.timestamp}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
