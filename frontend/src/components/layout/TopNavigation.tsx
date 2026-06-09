/**
 * Top Navigation Bar
 * Modern header with Cmd+K search trigger, notifications, user menu, and theme toggle.
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu, X, Search, Bell, Settings, LogOut,
  Moon, Sun, Monitor, Command, User,
} from 'lucide-react';
import { useTheme } from '../../theme/ThemeProvider';
import { useAuthStore } from '../../stores/authStore';

interface TopNavigationProps {
  onMenuClick: () => void;
  isSidebarOpen: boolean;
  onSearchClick?: () => void;
  onNotifClick?: () => void;
}

const UNREAD_COUNT = 3; // mock

export default function TopNavigation({
  onMenuClick,
  isSidebarOpen,
  onSearchClick,
  onNotifClick,
}: TopNavigationProps) {
  const { theme, setTheme, effectiveTheme } = useTheme();
  const { user, logout } = useAuthStore();
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const themeOptions = [
    { value: 'dark' as const, label: 'Dark', icon: Moon },
    { value: 'light' as const, label: 'Light', icon: Sun },
    { value: 'system' as const, label: 'System', icon: Monitor },
  ];

  const closeMenus = () => setUserMenuOpen(false);

  const avatarInitial = user?.fullName?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U';

  return (
    <header className="h-14 bg-slate-900/95 backdrop-blur border-b border-slate-800/80 flex items-center justify-between px-4 gap-3 flex-shrink-0 z-30 relative">
      {/* Left: Menu + Search */}
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {/* Menu toggle */}
        <button
          onClick={onMenuClick}
          className="p-2 hover:bg-slate-800 rounded-lg transition-colors text-slate-400 hover:text-slate-200 flex-shrink-0"
          aria-label="Toggle sidebar"
        >
          {isSidebarOpen
            ? <X className="w-4 h-4" />
            : <Menu className="w-4 h-4" />
          }
        </button>

        {/* Search bar — clicking opens command palette */}
        <button
          onClick={onSearchClick}
          className="hidden sm:flex flex-1 max-w-xs items-center gap-2.5 px-3.5 py-2 bg-slate-800/60 border border-slate-700/60 rounded-xl text-slate-500 hover:bg-slate-800 hover:border-slate-600 hover:text-slate-400 transition-all text-sm group"
        >
          <Search className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="flex-1 text-left truncate">Search anything...</span>
          <div className="hidden md:flex items-center gap-0.5 flex-shrink-0">
            <kbd className="flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono bg-slate-700/60 border border-slate-600/60 rounded text-slate-500 group-hover:text-slate-400">
              <Command className="w-2.5 h-2.5" />K
            </kbd>
          </div>
        </button>
      </div>

      {/* Right: Icons */}
      <div className="flex items-center gap-1 flex-shrink-0">
        {/* Mobile search */}
        <button
          onClick={onSearchClick}
          className="sm:hidden p-2 hover:bg-slate-800 rounded-lg transition-colors text-slate-400 hover:text-slate-200"
          aria-label="Open search"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Theme toggle (cycles through modes) */}
        <button
          onClick={() => {
            const order: typeof theme[] = ['dark', 'light', 'system'];
            const next = order[(order.indexOf(theme) + 1) % order.length];
            setTheme(next);
          }}
          className="p-2 hover:bg-slate-800 rounded-lg transition-colors text-slate-400 hover:text-slate-200"
          aria-label={`Theme: ${theme}`}
          title={`Theme: ${theme} (click to change)`}
        >
          {effectiveTheme === 'dark'
            ? <Moon className="w-4 h-4" />
            : <Sun className="w-4 h-4" />
          }
        </button>

        {/* Notification bell */}
        <button
          onClick={onNotifClick}
          className="relative p-2 hover:bg-slate-800 rounded-lg transition-colors text-slate-400 hover:text-slate-200"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
          {UNREAD_COUNT > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="absolute top-1 right-1 w-2 h-2 bg-violet-500 rounded-full border-2 border-slate-900"
            />
          )}
        </button>

        {/* User avatar + dropdown */}
        <div className="relative ml-1">
          <button
            onClick={() => setUserMenuOpen(v => !v)}
            className="flex items-center gap-2 p-1 rounded-lg hover:bg-slate-800 transition-colors"
            aria-label="User menu"
          >
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
              {avatarInitial}
            </div>
            <span className="hidden md:block text-sm font-medium text-slate-300 max-w-[100px] truncate">
              {user?.fullName?.split(' ')[0] || 'Account'}
            </span>
          </button>

          <AnimatePresence>
            {userMenuOpen && (
              <>
                {/* Click-away backdrop */}
                <div className="fixed inset-0 z-40" onClick={closeMenus} />

                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -6 }}
                  transition={{ duration: 0.12, ease: 'easeOut' }}
                  className="absolute right-0 top-full mt-2 w-60 bg-slate-900 border border-slate-700/80 rounded-xl shadow-2xl z-50 overflow-hidden"
                >
                  {/* User info */}
                  <div className="px-4 py-3.5 border-b border-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                        {avatarInitial}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-50 truncate">
                          {user?.fullName || 'User'}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{user?.email || 'user@example.com'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Menu items */}
                  <div className="p-1.5">
                    <Link to="/profile" onClick={closeMenus} className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-300 hover:text-slate-50 text-sm">
                      <User className="w-4 h-4" />
                      View Profile
                    </Link>
                    <Link to="/settings" onClick={closeMenus} className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-300 hover:text-slate-50 text-sm">
                      <Settings className="w-4 h-4" />
                      Settings
                    </Link>

                    {/* Theme sub-section */}
                    <div className="my-1 border-t border-slate-800" />
                    <p className="px-3 py-1.5 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Appearance</p>
                    <div className="flex gap-1 px-3 pb-1.5">
                      {themeOptions.map(({ value, icon: Icon }) => (
                        <button
                          key={value}
                          onClick={() => { setTheme(value); closeMenus(); }}
                          className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs transition-colors ${
                            theme === value
                              ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30'
                              : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300'
                          }`}
                          title={value.charAt(0).toUpperCase() + value.slice(1)}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>

                    <div className="my-1 border-t border-slate-800" />
                    <button
                      onClick={() => { logout(); closeMenus(); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-red-500/10 transition-colors text-red-400 hover:text-red-300 text-sm"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
