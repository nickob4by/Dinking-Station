'use client';

import React from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import { Search, ShieldCheck, Sun, Moon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { siteConfig } from '@/lib/config';

interface NavbarProps {
  onOpenLookup: () => void;
}

export default function Navbar({ onOpenLookup }: NavbarProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-40 bg-[#0d253f] dark:bg-[#10263d] text-[#f7f4ec] border-b border-white/10 shadow-[0_8px_24px_-12px_rgba(8,21,35,0.45)] transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-15 sm:h-[68px] flex items-center justify-between gap-2.5">
        {/* Brand Identity */}
        <Link
          href="/"
          className="flex items-center gap-2.5 sm:gap-3 group focus-visible:rounded-lg min-w-0"
        >
          <motion.img
            src={siteConfig.logo}
            alt={siteConfig.brandName}
            whileHover={{ rotate: -6, scale: 1.05 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            className="w-9 h-9 sm:w-10 sm:h-10 object-contain flex-shrink-0 drop-shadow-[0_3px_10px_rgba(0,0,0,0.35)]"
          />
          <div className="min-w-0">
            <span className="font-display text-[20px] sm:text-[24px] font-extrabold uppercase tracking-[-0.015em] leading-none text-[#f7f4ec] block whitespace-nowrap">
              {siteConfig.brandName}
            </span>
            <span className="text-[11px] font-medium text-[#8ec7d4] tracking-wide hidden sm:block leading-tight mt-0.5">
              {siteConfig.brandTagline}
            </span>
          </div>
        </Link>

        {/* Single-line Navigation Actions */}
        <nav aria-label="Primary navigation" className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
          <a
            href="#club-info"
            className="hidden lg:inline-flex h-10 px-3.5 rounded-xl text-sm font-semibold text-[#cde0ec] hover:text-white hover:bg-white/10 transition-colors items-center"
          >
            Rates &amp; Info
          </a>

          <button
            type="button"
            onClick={onOpenLookup}
            className="h-10 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold text-[#f7f4ec] bg-white/10 border border-white/15 hover:bg-white/18 transition-colors flex items-center gap-1.5 sm:gap-2 cursor-pointer"
          >
            <Search className="w-4 h-4 text-[#f2c138] flex-shrink-0" />
            <span className="hidden sm:inline">Find Reservation</span>
            <span className="sm:hidden">Find</span>
          </button>

          <Link
            href="/admin"
            className="hidden md:flex h-10 px-3.5 rounded-xl text-sm font-semibold text-[#cde0ec] hover:text-white hover:bg-white/10 transition-colors items-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4 flex-shrink-0" />
            <span>Admin</span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 hover:bg-white/18 text-[#f7f4ec] flex items-center justify-center transition-colors cursor-pointer relative overflow-hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              {theme === 'dark' ? (
                <motion.span
                  key="sun"
                  initial={{ rotate: -90, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 90, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.18 }}
                >
                  <Sun className="w-4 h-4 text-[#f2c138]" />
                </motion.span>
              ) : (
                <motion.span
                  key="moon"
                  initial={{ rotate: 90, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: -90, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.18 }}
                >
                  <Moon className="w-4 h-4 text-[#9fd4e0]" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </nav>
      </div>
    </header>
  );
}
