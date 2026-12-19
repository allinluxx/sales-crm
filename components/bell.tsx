"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Bell as Icon } from "lucide-react";
import { useDismiss } from "@/components/use-dismiss";
import type { Note } from "@/lib/notifications";

/** The number counts what has not been looked at yet on this device. */
export function Bell({ notes, seen }: { notes: Note[]; seen: string[] }) {
  const [open, setOpen] = useState(false);
  const [looked, setLooked] = useState(seen);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const unseen = notes.filter((n) => !looked.includes(n.id)).length;

  const toggle = () => {
    setOpen(!open);
    if (open) return;
    const ids = notes.map((n) => n.id);
    setLooked(ids);
    document.cookie = `seen_notes=${encodeURIComponent(ids.join(","))}; path=/; max-age=31536000; samesite=lax`;
  };

  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" onClick={toggle} aria-expanded={open} aria-label={unseen ? `Notifications, ${unseen} new` : "Notifications"} title="Notifications" className="relative flex size-9 items-center justify-center rounded-lg text-muted hover:bg-brand-50 hover:text-ink max-sm:size-11">
        <Icon size={18} />
        {unseen > 0 && <span className="absolute right-0 top-0 rounded-full bg-red-600 px-1.5 text-[11px] font-semibold tabular-nums leading-4 text-white">{unseen}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-1 max-h-[70dvh] w-80 overflow-y-auto rounded-xl border border-line bg-white text-ink shadow-lg max-sm:fixed max-sm:inset-x-2 max-sm:top-16 max-sm:w-auto">
          <h2 className="border-b border-line px-4 py-2 text-sm font-semibold">Notifications</h2>
          {notes.length === 0 && <p className="px-4 py-3 text-sm text-muted">Nothing needs you right now.</p>}
          {notes.map((n) => (
            <Link key={n.id} href={n.href} onClick={close} className="block border-b border-line px-4 py-2 last:border-0 hover:bg-brand-50">
              <span className="block text-sm font-medium">{n.title}</span>
              <span className="block text-[13px] text-muted">{n.detail}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
