import { Suspense } from "react";
import Link from "next/link";
import { requireWorkspace } from "@/server/tenant";

type Props = { params: Promise<{ slug: string }> };

async function WorkspaceContent({ params }: Props) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 p-6">
      <Link href="/dashboard" className="text-sm underline">
        &larr; Semua workspace
      </Link>
      <h1 className="text-2xl font-semibold">{ctx.workspaceName}</h1>
      <p className="text-sm text-neutral-600">
        Role kamu: <strong>{ctx.role}</strong>
      </p>
    </main>
  );
}

export default function WorkspacePage({ params }: Props) {
  return (
    <Suspense fallback={<p className="p-6">Memuat...</p>}>
      <WorkspaceContent params={params} />
    </Suspense>
  );
}