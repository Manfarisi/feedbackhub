import { Suspense } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { AuthHeading } from "@/features/auth/auth-heading";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { AcceptInvitationButton } from "@/features/members/accept-invitation-button";
import { getInvitationPreview } from "@/server/members";
import { getSession } from "@/server/session";

type Props = { params: Promise<{ token: string }> };

async function InviteContent({ params }: Props) {
  const { token } = await params;

  const invitation = await getInvitationPreview(token);

  if (!invitation) {
    return (
      <>
        <AuthHeading
          title="Invitation not available"
          description="This link is invalid, has expired, or was already used."
        />
        <Link
          href="/dashboard"
          className="text-sm font-medium underline underline-offset-4 hover:text-brand-pink"
        >
          Go to dashboard
        </Link>
      </>
    );
  }

  const session = await getSession();
  const next = encodeURIComponent(`/invite/${token}`);

  if (!session) {
    return (
      <>
        <AuthHeading
          title={`Join ${invitation.workspaceName}`}
          description={`You've been invited as ${invitation.role}. Log in or create an account with ${invitation.email} to accept.`}
        />
        <div className="flex flex-col gap-3">
          <Link href={`/login?next=${next}`} className={buttonVariants()}>
            Log in
          </Link>
          <Link
            href={`/register?next=${next}`}
            className={buttonVariants({ variant: "outline" })}
          >
            Create account
          </Link>
        </div>
      </>
    );
  }

  if (session.user.email.toLowerCase() !== invitation.email) {
    return (
      <>
        <AuthHeading
          title="Wrong account"
          description={`This invitation was sent to ${invitation.email}, but you're logged in as ${session.user.email}. Log out and sign in with the invited email.`}
        />
        <SignOutButton />
      </>
    );
  }

  return (
    <>
      <AuthHeading
        title={`Join ${invitation.workspaceName}`}
        description={`You've been invited to join as ${invitation.role}.`}
      />
      <AcceptInvitationButton token={token} />
    </>
  );
}

export default function InvitePage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading...</p>}
    >
      <InviteContent params={params} />
    </Suspense>
  );
}