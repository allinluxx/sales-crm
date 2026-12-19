import { signIn } from "@/app/actions";
import { Problem } from "@/components/flash";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <main className="mx-auto mt-24 max-w-sm space-y-4 px-4">
      <Logo />
      <Problem message={(await searchParams).error} />
      <form action={signIn} className="card space-y-3">
        <input name="email" type="email" required placeholder="Email" aria-label="Email" autoComplete="username" className="field w-full" />
        <input name="password" type="password" required placeholder="Password" aria-label="Password" autoComplete="current-password" className="field w-full" />
        <Button className="w-full">Sign in</Button>
      </form>
    </main>
  );
}
