import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const summariesTable = pgTable("summaries", {
  id: serial("id").primaryKey(),
  summary: text("summary").notNull(),
  format: text("format").notNull().default("paragraph"),
  inputType: text("input_type").notNull().default("text"),
  originalContent: text("original_content"),
  originalWordCount: integer("original_word_count").notNull().default(0),
  summaryWordCount: integer("summary_word_count").notNull().default(0),
  reductionPercent: integer("reduction_percent").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSummarySchema = createInsertSchema(summariesTable).omit({
  id: true,
  createdAt: true,
});

export type InsertSummary = z.infer<typeof insertSummarySchema>;
export type Summary = typeof summariesTable.$inferSelect;
