"use client";

import { buttonClass } from "@/components/ui/button-class";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="card space-y-3">
      <p className="font-medium">That did not work, and nothing was changed.</p>
      <button onClick={reset} className={buttonClass("secondary")}>Try again</button>
    </div>
  );
}
