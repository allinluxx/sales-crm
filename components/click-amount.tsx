"use client";

import { useState } from "react";
import { cn, money } from "@/lib/utils";

/** Reads as plain text. Clicking turns it into a box; leaving the box or pressing Enter saves, Escape cancels. */
export function ClickAmount({ value, label, onSave }: { value: number; label: string; onSave: (value: number) => void }) {
  const [editing, setEditing] = useState(false);
  if (!editing)
    return (
      <button type="button" onClick={() => setEditing(true)} aria-label={`${label}: ${money(value)}. Click to change`} title="Click to change" className={cn("rounded px-1 text-left tabular-nums hover:bg-brand-50 max-sm:min-h-11")}>
        {money(value)}
      </button>
    );
  const finish = (text: string) => {
    setEditing(false);
    if (text !== "" && Number(text) !== value) onSave(Number(text));
  };
  return (
    <input
      autoFocus
      type="number"
      min="0"
      step="1"
      defaultValue={value}
      aria-label={label}
      onFocus={(e) => e.target.select()}
      onBlur={(e) => finish(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setEditing(false);
      }}
      className="field w-24 py-1 tabular-nums max-sm:w-28"
    />
  );
}
