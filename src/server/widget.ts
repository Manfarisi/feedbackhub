import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { feedbackPosts, workspaces } from "@/db/schema";
import { parseOrigin } from "@/lib/origins";
import { widgetFeedbackSchema } from "@/lib/validators/widget";
import { AppError } from "@/server/error";
import { assertCan } from "@/server/permissions";
import type { WorkspaceContext } from "@/server/tenant";
import { parseInput } from "@/server/validation";

export const WIDGET_KEY_PATTERN = /^fh_pk_[A-Za-z0-9_-]{24}$/;
const MAX_ORIGINS = 10;

function generatePublicKey() {
  // 18 byte acak = tepat 24 karakter base64url
  return `fh_pk_${randomBytes(18).toString("base64url")}`;
}

// ---------- Untuk anggota workspace (owner/admin) ----------

export async function getWidgetSettings(ctx: WorkspaceContext) {
  assertCan(ctx.role, "workspace:update");

  const [row] = await db
    .select({
      enabled: workspaces.widgetEnabled,
      publicKey: workspaces.widgetPublicKey,
      allowedOrigins: workspaces.widgetAllowedOrigins,
    })
    .from(workspaces)
    .where(eq(workspaces.id, ctx.workspaceId))
    .limit(1);

  if (!row) throw new AppError("Workspace not found");
  return row;
}

export async function setWidgetEnabled(
  ctx: WorkspaceContext,
  enabled: boolean
) {
  assertCan(ctx.role, "workspace:update");
  if (typeof enabled !== "boolean") throw new AppError("Invalid value");

  const current = await getWidgetSettings(ctx);

  await db
    .update(workspaces)
    .set({
      widgetEnabled: enabled,
      // Key dibuat saat pertama kali diaktifkan, lalu dipertahankan
      widgetPublicKey: current.publicKey ?? generatePublicKey(),
    })
    .where(eq(workspaces.id, ctx.workspaceId));
}

// Key lama langsung tidak berlaku. Dipakai kalau key disalahgunakan.
export async function rotateWidgetKey(ctx: WorkspaceContext) {
  assertCan(ctx.role, "workspace:update");

  const publicKey = generatePublicKey();

  await db
    .update(workspaces)
    .set({ widgetPublicKey: publicKey })
    .where(eq(workspaces.id, ctx.workspaceId));

  return { publicKey };
}

export async function setAllowedOrigins(
  ctx: WorkspaceContext,
  inputs: string[]
) {
  assertCan(ctx.role, "workspace:update");

  if (!Array.isArray(inputs)) throw new AppError("Invalid value");
  if (inputs.length > MAX_ORIGINS) {
    throw new AppError(`At most ${MAX_ORIGINS} origins are allowed`);
  }

  const origins: string[] = [];
  for (const input of inputs) {
    const origin = typeof input === "string" ? parseOrigin(input) : null;
    if (!origin) {
      throw new AppError(
        `Invalid origin: ${String(input).slice(0, 60)}. Use just the origin, e.g. https://example.com`
      );
    }
    if (!origins.includes(origin)) origins.push(origin);
  }

  await db
    .update(workspaces)
    .set({ widgetAllowedOrigins: origins })
    .where(eq(workspaces.id, ctx.workspaceId));

  return { origins };
}

// ---------- Untuk pengunjung ANONIM ----------

// Mengembalikan null untuk key yang tidak ada, formatnya salah, atau widget-nya mati
// (ketiganya tidak bisa dibedakan dari luar).
export async function getWidgetByKey(key: string) {
  if (!WIDGET_KEY_PATTERN.test(key)) return null;

  const [widget] = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      allowedOrigins: workspaces.widgetAllowedOrigins,
    })
    .from(workspaces)
    .where(
      and(
        eq(workspaces.widgetPublicKey, key),
        eq(workspaces.widgetEnabled, true)
      )
    )
    .limit(1);

  return widget ?? null;
}

export type PublicWidget = NonNullable<
  Awaited<ReturnType<typeof getWidgetByKey>>
>;

// Parameter pertama HARUS hasil getWidgetByKey (bukan ID mentah dari input).
// Satu-satunya hal yang bisa dilakukan pengunjung: membuat post berstatus Open.
export async function submitWidgetFeedback(
  widget: PublicWidget,
  input: unknown
) {
  const data = parseInput(widgetFeedbackSchema, input);

  const [post] = await db
    .insert(feedbackPosts)
    .values({
      workspaceId: widget.id,
      authorId: null,
      title: data.title,
      body: data.body,
      source: "widget",
      submitterName: data.name || "Anonymous",
      submitterEmail: data.email || null,
      voteCount: 0,
    })
    .returning({ id: feedbackPosts.id });

  return post;
}