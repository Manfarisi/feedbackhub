import Link from "next/link";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { Logo } from "./ui/brand/logo";

type AppHeaderProps = {
  userEmail: string;
  children?: React.ReactNode;
};

export function AppHeader({ userEmail, children }: AppHeaderProps) {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link href="/dashboard" aria-label="Go to dashboard">
            <Logo />
          </Link>
          {children}
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-muted-foreground sm:inline">
            {userEmail}
          </span>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}