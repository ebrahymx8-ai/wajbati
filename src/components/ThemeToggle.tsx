'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
      title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--text)] transition-all hover:border-[#10B981]/60 active:scale-95 ${
        compact ? 'h-10 w-10' : 'px-3.5 py-2 text-sm font-semibold'
      }`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[#F59E0B]" />
      ) : (
        <Moon className="h-4 w-4 text-[#3B82F6]" />
      )}
      {!compact && <span>{isDark ? 'الوضع النهاري' : 'الوضع الليلي'}</span>}
    </button>
  );
}
