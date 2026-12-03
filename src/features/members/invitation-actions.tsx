"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { revokeInvitationAction } from "./actions";

type InvitationActionsProps = {
  slug: string;
  invitationId: string;
};

export function InvitationActions({
  slug,
  invitationId,
}: InvitationActionsProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function revoke() {
    setError(null);

    startTransition(async () => {
      const res = await revokeInvitationAction({ slug, invitationId });
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="outline" size="sm" disabled={pending} onClick={revoke}>
        {pending ? "Revoking..." : "Revoke"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}