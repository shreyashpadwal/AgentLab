/**
 * App Shell
 * Main application layout with sidebar, top navigation, and content area.
 * Hosts the global Command Palette (Cmd+K) and Notification Drawer.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Sidebar from './Sidebar';
import TopNavigation from './TopNavigation';
import { CommandPalette } from '@/components/CommandPalette';
import { NotificationDrawer } from '@/components/NotificationDrawer';
import { AgentDebugPanel } from '@/components/AgentDebugPanel';


export default function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const location = useLocation();

  /* Cmd+K / Ctrl+K listener */
  const handleGlobalKey = useCallback((e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      setCmdOpen(prev => !prev);
    }
    if (e.key === 'Escape') {
      setCmdOpen(false);
      setNotifOpen(false);
    }
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [handleGlobalKey]);

  /* Close sidebar on mobile when route changes */
  useEffect(() => {
    if (window.innerWidth < 768) setSidebarOpen(false);
  }, [location.pathname]);

  const pageVariants = {
    initial: { opacity: 0, y: 12 },
    enter: { opacity: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' } },
    exit: { opacity: 0, y: 8, transition: { duration: 0.15 } },
  };

  return (
    <>
      <div className="h-screen w-full flex overflow-hidden bg-slate-950">
        {/* Sidebar */}
        <AnimatePresence mode="wait">
          {sidebarOpen && (
            <Sidebar onClose={() => setSidebarOpen(false)} />
          )}
        </AnimatePresence>

        {/* Mobile sidebar backdrop */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="md:hidden fixed inset-0 z-20 bg-black/50"
              onClick={() => setSidebarOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          {/* Top Navigation */}
          <TopNavigation
            onMenuClick={() => setSidebarOpen(!sidebarOpen)}
            isSidebarOpen={sidebarOpen}
            onSearchClick={() => setCmdOpen(true)}
            onNotifClick={() => setNotifOpen(!notifOpen)}
          />

          {/* Page content */}
          <motion.main
            key={location.pathname}
            variants={pageVariants}
            initial="initial"
            animate="enter"
            exit="exit"
            className="flex-1 overflow-auto bg-slate-950"
          >
            <div className="min-h-full">
              <Outlet />
            </div>
          </motion.main>
        </div>
      </div>

      {/* Global Command Palette */}
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />

      {/* Notification Drawer */}
      <NotificationDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />

      {/* Agent Debug Panel — Ctrl+Shift+D to toggle */}
      <AgentDebugPanel />
    </>
  );
}
