"use client";

import { useRef } from "react";

/** A drop-down that saves the moment a choice is made. `fields` are the hidden values the action needs. */
export function AutoSelect({ action, fields, name, value, options, label }: {
  action: (form: FormData) => void | Promise<void>; fields: Record<string, string>; name: string; value: string; options: readonly (readonly [string, string])[]; label: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={action}>
      {Object.entries(fields).map(([key, v]) => <input key={key} type="hidden" name={key} value={v} />)}
      <select name={name} defaultValue={value} aria-label={label} onChange={() => form.current?.requestSubmit()} className="field h-8 py-0 text-xs">
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </form>
  );
}
