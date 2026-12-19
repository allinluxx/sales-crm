"use client";

import { Button } from "@/components/ui/button";

/** For actions worth a second thought. */
export function ConfirmButton({ question, children, variant = "destructive" }: { question: string; children: React.ReactNode; variant?: "destructive" | "secondary" | "primary" | "quiet" }) {
  return <Button variant={variant} onClick={(e) => { if (!window.confirm(question)) e.preventDefault(); }}>{children}</Button>;
}
