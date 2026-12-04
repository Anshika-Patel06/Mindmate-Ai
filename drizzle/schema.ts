import {
  int,
  json,
  longtext,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const workspaceConversations = mysqlTable("workspace_conversations", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const workspaceMessages = mysqlTable("workspace_messages", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: int("userId").notNull(),
  conversationId: varchar("conversationId", { length: 36 }).notNull(),
  role: mysqlEnum("role", ["user", "assistant"]).notNull(),
  content: longtext("content").notNull(),
  sources: json("sources"),
  attachments: json("attachments"),
  createdAt: timestamp("createdAt", { fsp: 3 }).defaultNow().notNull(),
});

export const workspaceMemories = mysqlTable("workspace_memories", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: int("userId").notNull(),
  content: longtext("content").notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const workspaceDocuments = mysqlTable("workspace_documents", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  type: varchar("type", { length: 120 }).notNull(),
  size: int("size").notNull(),
  pages: int("pages"),
  summary: longtext("summary"),
  extractedText: longtext("extractedText").notNull(),
  // Base64 keeps the original private bytes in the managed DB, which makes
  // ownership-scoped deletion reliable without a second storage deletion API.
  originalBytes: longtext("originalBytes").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const workspaceReminders = mysqlTable("workspace_reminders", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 500 }).notNull(),
  dueAt: timestamp("dueAt").notNull(),
  recurrence: mysqlEnum("recurrence", ["none", "daily", "weekly"]).notNull().default("none"),
  completed: int("completed").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const workspaceNotifications = mysqlTable("workspace_notifications", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  body: longtext("body").notNull(),
  read: int("read").notNull().default(0),
  dedupeKey: varchar("dedupeKey", { length: 180 }).notNull().unique(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const workspacePreferences = mysqlTable("workspace_preferences", {
  userId: int("userId").primaryKey(),
  name: varchar("name", { length: 200 }),
  memoryEnabled: int("memoryEnabled").notNull().default(1),
  voiceEnabled: int("voiceEnabled").notNull().default(1),
  schedulerTaskUid: varchar("schedulerTaskUid", { length: 200 }),
  schedulerEnabled: int("schedulerEnabled").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type WorkspaceSource = { title: string; url?: string; type: string; id?: string };
export type WorkspaceAttachment = {
  id: string;
  name: string;
  type: string;
  mimeType: string;
  size: number;
  pages: number | null;
  isImage: boolean;
};
