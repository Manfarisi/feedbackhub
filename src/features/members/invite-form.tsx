"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { FormError } from "@/features/auth/form-error";
import { inviteMemberAction } from "./actions";
import type { InviteState } from "./types";

const initialState: InviteState = {};

type InviteFormProps = {
  slug: string;
  canInviteAdmin: boolean;
};

export function InviteForm({ slug, canInviteAdmin }: InviteFormProps) {
  const [state, formAction, pending] = useActionState(
    inviteMemberAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="slug" value={slug} />

      <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
        <div className="space-y-2">
          <Label htmlFor="invite-email">Email</Label>
          <Input
            id="invite-email"
            name="email"
            type="email"
            placeholder="teammate@company.com"
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="invite-role">Role</Label>
          <NativeSelect id="invite-role" name="role" defaultValue="member">
            <option value="member">Member</option>
            {canInviteAdmin && <option value="admin">Admin</option>}
          </NativeSelect>
        </div>
      </div>

      <FormError message={state.error} />

      {state.success && (
        <p role="status" className="rounded-md bg-accent px-3 py-2 text-sm">
          {state.success}
        </p>
      )}

      {state.devLink && (
        <div className="space-y-1 rounded-md border border-dashed p-3 text-sm">
          <p className="font-medium">Dev only: invitation link</p>
          <p className="text-muted-foreground">
            Resend&apos;s sandbox can only email your own address, so share
            this link manually.
          </p>
          <code className="block break-all text-xs">{state.devLink}</code>
        </div>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Sending..." : "Send invitation"}
      </Button>
    </form>
  );
}