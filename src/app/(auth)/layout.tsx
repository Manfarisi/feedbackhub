import { Logo } from "@/components/ui/brand/logo";
import Link from "next/link";

async function CopyrightYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand-navy p-10 text-white lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-brand-pink/25 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-16 size-72 rounded-full bg-brand-pink/10 blur-3xl"
        />

        <Link href="/" className="relative">
          <Logo variant="light" />
        </Link>

        <div className="relative space-y-4">
          <h2 className="max-w-md text-4xl font-semibold leading-tight tracking-tight">
            Listen to your customers.{" "}
            <span className="text-brand-pink">Build what they actually want.</span>
          </h2>
          <p className="max-w-md text-white/70">
            Collect feedback, let users vote, and share a public roadmap that
            keeps everyone in the loop.
          </p>
        </div>

        <p className="relative text-sm text-white/50">
          &copy; <CopyrightYear /> FeedbackHub
        </p>
      </aside>

      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-8">
          <Link href="/" className="inline-block lg:hidden">
            <Logo />
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}