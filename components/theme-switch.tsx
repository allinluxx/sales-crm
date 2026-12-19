"use client";

import { Moon, Sun } from "lucide-react";

/** Light or dark, remembered on this device. The icons swap with the theme, so there is no state to keep. */
export function ThemeSwitch() {
  const flip = () => {
    const dark = document.documentElement.classList.toggle("dark");
    document.cookie = `theme=${dark ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <button type="button" onClick={flip} aria-label="Switch between light and dark" title="Light or dark" className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-brand-50 hover:text-ink max-sm:size-11">
      <Moon size={18} className="dark:hidden" />
      <Sun size={18} className="hidden dark:block" />
    </button>
  );
}
