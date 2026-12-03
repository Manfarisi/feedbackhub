"use client";

import { cn } from "cn";
import Link from "next/link";
import { usePathname } from "next/navigation";

type WorkspaceNavProps = {
  slug: string;
  canManage: boolean;
};

export function WorkspaceNav({ slug, canManage }: WorkspaceNavProps) {
  const pathname = usePathname();
  const base = `/w/${slug}`;

  const items = [
    {
      href: base,
      label: "Feedback",
      active: pathname === base || pathname.startsWith(`${base}/posts`),
    },
    {
      href: `${base}/changelog`,
      label: "Changelog",
      active: pathname.startsWith(`${base}/changelog`),
    },
    {
      href: `${base}/members`,
      label: "Members",
      active: pathname.startsWith(`${base}/members`),
    },
    // Settings hanya untuk owner dan admin
    ...(canManage
      ? [
          {
            href: `${base}/settings`,
            label: "Settings",
            active: pathname.startsWith(`${base}/settings`),
          },
        ]
      : []),
  ];

  return (
    <nav className="border-b bg-background">
      <div className="mx-auto flex max-w-5xl gap-6 px-6">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "-mb-px border-b-2 py-3 text-sm font-medium transition-colors",
              item.active
                ? "border-brand-pink text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}