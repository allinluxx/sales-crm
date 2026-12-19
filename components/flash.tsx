"use client";

import { useSearchParams } from "next/navigation";

/** What just happened, or what went wrong, taken from the address. One place for every page. */
export function Flash() {
  const params = useSearchParams();
  const error = params.get("error");
  const done = params.get("done");
  if (error) return <Problem message={error} />;
  if (done) return <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{done}</p>;
  return null;
}

export function Problem({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{message}</p>;
}
