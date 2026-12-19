import Link from "next/link";
import { Suspense } from "react";
import { Settings } from "lucide-react";
import { Flash } from "@/components/flash";
import { Logo } from "@/components/logo";
import { Notifications } from "@/components/notifications";
import { CompanySearch, MobileNav, TopNav } from "@/components/nav";
import { ThemeSwitch } from "@/components/theme-switch";
import { session } from "@/lib/store";
import { isDemo } from "@/lib/supabase";
import { today } from "@/lib/utils";

// Every page shows live data for the signed-in person, so none are built ahead of time.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { store, me } = await session();
  const [tasks, deals, companies] = await Promise.all([store.list("tasks"), store.list("deals"), store.list("companies")]);
  const counts = {
    due: tasks.filter((t) => !t.done && t.owner_id === me.id && t.due <= today()).length,
    unclaimed: deals.filter((d) => !d.owner_id && d.stage !== "lost").length,
  };
  return (
    <div className="min-h-screen">
        <header data-chrome className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur-sm max-sm:h-16 sm:px-6">
          <Link href="/" aria-label="home"><Logo /></Link>
          <TopNav counts={counts} />
          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-3 text-sm">
            <CompanySearch names={companies.map((c) => c.name)} />
            <div className="flex shrink-0 items-center gap-1">
              <span className="max-sm:hidden"><ThemeSwitch /></span>
              <Suspense><Notifications /></Suspense>
              <Link href="/settings" aria-label="Settings" title="Settings" className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-brand-50 hover:text-ink max-sm:size-11"><Settings size={18} /></Link>
            </div>
            <span className="text-muted max-sm:hidden">{me.name}</span>
          </div>
        </header>
        <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-28 sm:px-6 lg:pb-10">
          {isDemo && <p className="text-[13px] text-amber-800">Practice data. Changes are kept until the app restarts, and nothing is sent.</p>}
          <Flash />
          {children}
        </main>
      <MobileNav counts={counts} />
    </div>
  );
}
