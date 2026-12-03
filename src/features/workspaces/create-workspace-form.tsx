"use client";

import { useActionState } from "react";
import { createWorkspaceAction } from "./actions";

export function CreateWorkspaceForm() {
  const [state, formAction, pending] = useActionState(
    createWorkspaceAction,
    {}
  );

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input
        name="name"
        placeholder="Nama workspace (mis. Acme Inc)"
        className="rounded border p-2"
      />

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded bg-black p-2 text-white disabled:opacity-50"
      >
        {pending ? "Membuat..." : "Buat workspace"}
      </button>
    </form>
  );
}