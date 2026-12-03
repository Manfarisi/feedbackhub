"use client";

import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { removeMemberAction, updateMemberRoleAction } from "./actions";

type Role = "owner" | "admin" | "member";

type MemberActionsProps = {
  slug: string;
  membershipId: string;
  role: Role;
  canChangeRole: boolean;
  canRemove: boolean;
};

export function MemberActions({
  slug,
  membershipId,
  role,
  canChangeRole,
  canRemove,
}: MemberActionsProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState<"admin" | "member">(
    role === "admin" ? "admin" : "member"
  );

  function changeRole(next: "admin" | "member") {
    setError(null);
    setValue(next);

    startTransition(async () => {
      const res = await updateMemberRoleAction({
        slug,
        membershipId,
        role: next,
      });
      if (res.error) {
        setError(res.error);
        setValue(role === "admin" ? "admin" : "member");
      }
    });
  }

  function remove() {
    if (!window.confirm("Remove this member from the workspace?")) return;
    setError(null);

    startTransition(async () => {
      const res = await removeMemberAction({ slug, membershipId });
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        {canChangeRole ? (
          <NativeSelect
            aria-label="Change role"
            className="h-8 w-28"
            value={value}
            disabled={pending}
            onChange={(e) => changeRole(e.target.value as "admin" | "member")}
          >
            <option value="admin">Admin</option>
            <option value="member">Member</option>
          </NativeSelect>
        ) : (
          <Badge variant="secondary" className="capitalize">
            {role}
          </Badge>
        )}

        {canRemove && (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={remove}
          >
            Remove
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}