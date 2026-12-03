import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
// Import relatif (bukan alias @/) karena drizzle-kit tidak mengenali alias
import { feedbackStatuses } from "../lib/feedback-status";
import { user } from "./auth-schema";

export * from "./auth-schema";

export const workspaceRole = pgEnum("workspace_role", [
  "owner",
  "admin",
  "member",
]);

export type WorkspaceRole = (typeof workspaceRole.enumValues)[number];

export const workspaces = pgTable("workspaces", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  // Halaman publik (roadmap + changelog). Default PRIVAT.
  isPublic: boolean("is_public").notNull().default(false),
  // Widget embed. Default MATI.
  widgetEnabled: boolean("widget_enabled").notNull().default(false),
  // Public key bukan rahasia (terlihat di source situs pelanggan), dan hanya
  // memberi kemampuan mengirim feedback. Bisa di-rotate.
  widgetPublicKey: text("widget_public_key").unique(),
  // Daftar origin yang boleh meng-embed widget dan memanggil API-nya.
  widgetAllowedOrigins: text("widget_allowed_origins")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: workspaceRole("role").notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("memberships_workspace_user_idx").on(t.workspaceId, t.userId),
    index("memberships_user_idx").on(t.userId),
  ]
);

export const invitations = pgTable(
  "invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    // Selalu disimpan lowercase
    email: text("email").notNull(),
    role: workspaceRole("role").notNull().default("member"),
    // Yang disimpan HASH dari token, bukan token aslinya
    tokenHash: text("token_hash").notNull().unique(),
    invitedBy: text("invited_by").references(() => user.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("invitations_workspace_idx").on(t.workspaceId),
    // Satu workspace hanya boleh punya SATU undangan pending per email
    uniqueIndex("invitations_pending_email_idx")
      .on(t.workspaceId, t.email)
      .where(sql`accepted_at is null`),
  ]
);

// ---------- Feedback ----------
// Catatan: SEMUA tabel tenant punya kolom workspace_id (termasuk votes & comments).
// Ini menyederhanakan filter tenant, dan jadi syarat untuk RLS Postgres di Fase 8.

export const feedbackStatus = pgEnum("feedback_status", feedbackStatuses);

// Dari mana post berasal: aplikasi (anggota login) atau widget (pengunjung anonim)
export const feedbackSource = pgEnum("feedback_source", ["app", "widget"]);

export const feedbackPosts = pgTable(
  "feedback_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    status: feedbackStatus("status").notNull().default("open"),
    source: feedbackSource("source").notNull().default("app"),
    // Hanya terisi untuk post dari widget. Email adalah data pribadi:
    // tidak pernah tampil publik, dan disimpan untuk notifikasi di Fase 7.
    submitterName: text("submitter_name"),
    submitterEmail: text("submitter_email"),
    // Moderator bisa menyembunyikan post dari roadmap publik
    hiddenFromRoadmap: boolean("hidden_from_roadmap").notNull().default(false),
    // Denormalisasi: dipakai untuk sorting cepat. Selalu diubah dalam transaksi
    // yang sama dengan penambahan/penghapusan baris di feedback_votes.
    voteCount: integer("vote_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("feedback_posts_workspace_created_idx").on(
      t.workspaceId,
      t.createdAt
    ),
    index("feedback_posts_workspace_status_idx").on(t.workspaceId, t.status),
    index("feedback_posts_workspace_votes_idx").on(t.workspaceId, t.voteCount),
    check("feedback_posts_vote_count_check", sql`vote_count >= 0`),
  ]
);

export const feedbackVotes = pgTable(
  "feedback_votes",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => feedbackPosts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Primary key gabungan: satu user hanya bisa vote SEKALI per post
    primaryKey({ columns: [t.postId, t.userId] }),
    index("feedback_votes_user_idx").on(t.userId),
  ]
);

export const feedbackComments = pgTable(
  "feedback_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    postId: uuid("post_id")
      .notNull()
      .references(() => feedbackPosts.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, {
      onDelete: "set null",
    }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("feedback_comments_post_idx").on(t.postId, t.createdAt)]
);

// ---------- Changelog ----------

export const changelogEntries = pgTable(
  "changelog_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    // NULL = draft (tidak pernah tampil publik)
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("changelog_workspace_published_idx").on(
      t.workspaceId,
      t.publishedAt
    ),
  ]
);

// ---------- Rate limiting ----------
// Fixed-window counter di Postgres. Satu baris per (key, jendela waktu).
// Key berisi hash, bukan IP asli.

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })]
);