"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/features/auth/form-error";
import { acceptInvitationAction } from "./actions";

export function AcceptInvitationButton({ token }: { token: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function accept() {
    setError(null);

    startTransition(async () => {
      const res = await acceptInvitationAction(token);
      // Kalau sukses, action melakukan redirect, jadi baris ini hanya jalan saat gagal
      if (res?.error) setError(res.error);
    });
  }

  return (
    <div className="space-y-3">
      <FormError message={error} />
      <Button className="w-full" disabled={pending} onClick={accept}>
        {pending ? "Joining..." : "Accept invitation"}
      </Button>
    </div>
  );
}