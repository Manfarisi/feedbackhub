import { cn } from "cn";
import Link from "next/link";

type PublicShellProps = {
  name: string;
  slug: string;
  active: "roadmap" | "changelog";
  children: React.ReactNode;
};

export function PublicShell({
  name,
  slug,
  active,
  children,
}: PublicShellProps) {
  const tabs = [
    { key: "roadmap", href: `/r/${slug}`, label: "Roadmap" },
    { key: "changelog", href: `/r/${slug}/changelog`, label: "Changelog" },
  ] as const;

  return (
    <div className="flex min-h-screen flex-col bg-muted/40">
      <header className="border-b bg-background">
        <div className="mx-auto max-w-5xl px-6 pt-8">
          <p className="text-sm text-muted-foreground">Product updates from</p>
          <h1 className="text-3xl font-semibold tracking-tight">{name}</h1>

          <nav className="mt-6 flex gap-6">
            {tabs.map((tab) => (
              <Link
                key={tab.key}
                href={tab.href}
                className={cn(
                  "-mb-px border-b-2 py-3 text-sm font-medium transition-colors",
                  active === tab.key
                    ? "border-brand-pink text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        {children}
      </main>

      <footer className="border-t bg-background">
        <div className="mx-auto max-w-5xl px-6 py-4 text-sm text-muted-foreground">
          Powered by{" "}
          <Link
            href="/"
            className="font-medium text-foreground underline underline-offset-4 hover:text-brand-pink"
          >
            FeedbackHub
          </Link>
        </div>
      </footer>
    </div>
  );
}