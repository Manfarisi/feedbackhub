import Link from "next/link";
import { Inbox, ListChecks, ThumbsUp } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/ui/brand/logo";

const features = [
  {
    icon: Inbox,
    title: "Collect feedback",
    text: "One place for every idea and request, so nothing gets lost in email or chat.",
  },
  {
    icon: ThumbsUp,
    title: "Let users vote",
    text: "See what your customers care about most, backed by real votes instead of guesses.",
  },
  {
    icon: ListChecks,
    title: "Share your roadmap",
    text: "Keep everyone in the loop with a public roadmap and changelog.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
            Log in
          </Link>
          <Link href="/register" className={buttonVariants()}>
            Get started
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 py-20 text-center md:py-28">
          <span className="inline-block rounded-full bg-accent px-3 py-1 text-sm font-medium">
            Feedback · Roadmap · Changelog
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-tight md:text-6xl">
            Build what your customers{" "}
            <span className="text-brand-pink">actually want</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
            Collect feedback, prioritize with votes, and keep your users updated
            with a public roadmap.
          </p>
          <div className="mt-8 flex items-center justify-center gap-3">
            <Link
              href="/register"
              className={buttonVariants({ size: "lg" })}
            >
              Start for free
            </Link>
            <Link
              href="/login"
              className={buttonVariants({ size: "lg", variant: "outline" })}
            >
              Log in
            </Link>
          </div>
        </section>

        <section className="bg-brand-navy py-20 text-white">
          <div className="mx-auto grid max-w-6xl gap-8 px-6 md:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="space-y-3">
                <span className="flex size-10 items-center justify-center rounded-lg bg-brand-pink text-brand-navy">
                  <f.icon className="size-5" aria-hidden />
                </span>
                <h2 className="text-xl font-semibold">{f.title}</h2>
                <p className="text-white/70">{f.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-6 py-8 text-sm text-muted-foreground">
        &copy; 2026 FeedbackHub
      </footer>
    </div>
  );
}