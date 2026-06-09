/**
 * Theme Provider
 * Manages light/dark/system theme with smooth transitions
 * No flickering, proper hydration, and persistence
 */

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';

export type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  effectiveTheme: 'light' | 'dark';
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}

interface ThemeProviderProps {
  children: ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
}

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  storageKey = 'app-theme',
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(defaultTheme);
  const [effectiveTheme, setEffectiveTheme] = useState<'light' | 'dark'>('dark');
  const [mounted, setMounted] = useState(false);

  // Get the effective theme (resolves 'system' to actual theme)
  const getEffectiveTheme = (theme: Theme): 'light' | 'dark' => {
    if (theme === 'system') {
      if (typeof window === 'undefined') return 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return theme;
  };

  // Initialize theme from localStorage and system preference
  useEffect(() => {
    // Prevent hydration issues by checking if stored theme exists
    const storedTheme = localStorage.getItem(storageKey) as Theme | null;
    const initialTheme = storedTheme || defaultTheme;

    setThemeState(initialTheme);
    const effective = getEffectiveTheme(initialTheme);
    setEffectiveTheme(effective);
    applyTheme(effective);
    setMounted(true);
  }, []);

  // Listen to system theme changes when set to 'system'
  useEffect(() => {
    if (theme !== 'system') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      const newTheme = e.matches ? 'dark' : 'light';
      setEffectiveTheme(newTheme);
      applyTheme(newTheme);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme]);

  const applyTheme = (newTheme: 'light' | 'dark') => {
    const root = document.documentElement;

    // Remove old theme class
    root.classList.remove('light', 'dark');

    // Add smooth transition
    root.style.colorScheme = newTheme;
    root.classList.add(newTheme);

    // Update CSS variables for theme-specific colors
    if (newTheme === 'dark') {
      root.style.setProperty('--bg-primary', '#020617'); // slate-950
      root.style.setProperty('--bg-secondary', '#0f172a'); // slate-900
      root.style.setProperty('--bg-tertiary', '#1e293b'); // slate-800
      root.style.setProperty('--text-primary', '#f8fafc'); // slate-50
      root.style.setProperty('--text-secondary', '#cbd5e1'); // slate-300
      root.style.setProperty('--border-primary', '#334155'); // slate-700
    } else {
      root.style.setProperty('--bg-primary', '#ffffff');
      root.style.setProperty('--bg-secondary', '#f8fafc'); // slate-50
      root.style.setProperty('--bg-tertiary', '#f1f5f9'); // slate-100
      root.style.setProperty('--text-primary', '#0f172a'); // slate-900
      root.style.setProperty('--text-secondary', '#64748b'); // slate-500
      root.style.setProperty('--border-primary', '#cbd5e1'); // slate-300
    }
  };

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    localStorage.setItem(storageKey, newTheme);

    const effective = getEffectiveTheme(newTheme);
    setEffectiveTheme(effective);
    applyTheme(effective);
  };

  // Prevent rendering until mounted to avoid hydration mismatch
  if (!mounted) {
    return <>{children}</>;
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, effectiveTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

// Hook to get just the effective theme
export function useEffectiveTheme() {
  const { effectiveTheme } = useTheme();
  return effectiveTheme;
}
