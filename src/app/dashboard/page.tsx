import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/server/session";
import { listUserWorkspaces } from "@/server/workspaces";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { CreateWorkspaceForm } from "@/features/workspaces/create-workspace-form";

async function DashboardContent() {
  const user = await requireUser();
  const list = await listUserWorkspaces(user.id);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <SignOutButton />
      </div>

      <p className="text-sm">
        Halo, <strong>{user.name}</strong> ({user.email})
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Workspace kamu</h2>
        {list.length === 0 ? (
          <p className="text-sm text-neutral-600">
            Kamu belum punya workspace. Buat yang pertama di bawah.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {list.map((w) => (
              <li key={w.id}>
                <Link
                  href={`/w/${w.slug}`}
                  className="flex items-center justify-between rounded border p-3 hover:bg-neutral-50"
                >
                  <span>{w.name}</span>
                  <span className="text-xs uppercase text-neutral-500">
                    {w.role}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Buat workspace baru</h2>
        <CreateWorkspaceForm />
      </section>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="p-6">Memuat...</p>}>
      <DashboardContent />
    </Suspense>
  );
}