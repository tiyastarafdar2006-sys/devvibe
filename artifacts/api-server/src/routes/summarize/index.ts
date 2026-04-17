import { Router, type IRouter } from "express";
import { desc, eq, sql, count } from "drizzle-orm";
import { db, summariesTable } from "@workspace/db";
import {
  SummarizeTextBody,
  ListSummariesQueryParams,
  GetSummaryParams,
  DeleteSummaryParams,
} from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { logger } from "../../lib/logger";

const router: IRouter = Router();

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

async function fetchUrlContent(url: string): Promise<string> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; TextSummarizer/1.0; +https://replit.com)",
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    const html = await response.text();
    const stripped = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s{2,}/g, " ")
      .trim();
    return stripped;
  } catch (err) {
    throw new Error(`Failed to fetch URL content: ${err}`);
  }
}

function buildSummarizePrompt(
  content: string,
  format: string,
  length: string,
): string {
  const lengthInstructions: Record<string, string> = {
    short: "3-4 sentences",
    medium: "5-7 sentences or 5-7 bullet points",
    detailed: "8-12 sentences or 8-12 bullet points covering all key aspects",
  };

  const formatInstructions =
    format === "bullets"
      ? `Return the summary as a bullet point list. Each bullet should start with "- " and be a complete, standalone point.`
      : `Return the summary as clear, flowing prose paragraphs. Do not use bullet points.`;

  const detail = lengthInstructions[length] || lengthInstructions["medium"];

  return `You are a professional summarizer. Summarize the following text into ${detail}.

${formatInstructions}

Requirements:
- Preserve the most important facts, arguments, and conclusions
- Be accurate and objective — do not add information not present in the original
- Write clearly and concisely
- Do not mention that this is a summary or refer to the original text

Text to summarize:
---
${content}
---

Summary:`;
}

router.post("/summarize", async (req, res): Promise<void> => {
  const parsed = SummarizeTextBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { inputType, content, format = "paragraph", length = "medium" } = parsed.data;

  let textContent = content;

  if (inputType === "url") {
    try {
      textContent = await fetchUrlContent(content);
    } catch (err) {
      req.log.warn({ err, url: content }, "Failed to fetch URL");
      res.status(400).json({ error: `Could not fetch URL: ${err instanceof Error ? err.message : String(err)}` });
      return;
    }
  }

  if (!textContent || textContent.trim().length < 50) {
    res.status(400).json({ error: "Content is too short to summarize. Please provide at least 50 characters." });
    return;
  }

  const originalWordCount = countWords(textContent);
  const prompt = buildSummarizePrompt(textContent, format, length);

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const summaryText = completion.choices[0]?.message?.content?.trim();
    if (!summaryText) {
      res.status(500).json({ error: "AI returned an empty summary. Please try again." });
      return;
    }

    const summaryWordCount = countWords(summaryText);
    const reductionPercent =
      originalWordCount > 0
        ? Math.round(((originalWordCount - summaryWordCount) / originalWordCount) * 100)
        : 0;

    const contentSnippet = textContent.slice(0, 300);

    const [inserted] = await db
      .insert(summariesTable)
      .values({
        summary: summaryText,
        format,
        inputType,
        originalContent: contentSnippet,
        originalWordCount,
        summaryWordCount,
        reductionPercent: Math.max(0, reductionPercent),
      })
      .returning();

    res.json({
      id: inserted.id,
      summary: inserted.summary,
      format: inserted.format,
      inputType: inserted.inputType,
      originalWordCount: inserted.originalWordCount,
      summaryWordCount: inserted.summaryWordCount,
      reductionPercent: inserted.reductionPercent,
      createdAt: inserted.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to generate summary");
    res.status(500).json({ error: "Failed to generate summary. Please try again." });
  }
});

router.get("/summaries/stats", async (req, res): Promise<void> => {
  try {
    const [totals] = await db
      .select({
        totalSummaries: count(),
        avgReductionPercent: sql<number>`COALESCE(AVG(${summariesTable.reductionPercent}), 0)::int`,
        totalWordsProcessed: sql<number>`COALESCE(SUM(${summariesTable.originalWordCount}), 0)::int`,
      })
      .from(summariesTable);

    const inputBreakdown = await db
      .select({
        inputType: summariesTable.inputType,
        cnt: count(),
      })
      .from(summariesTable)
      .groupBy(summariesTable.inputType);

    const formatBreakdown = await db
      .select({
        format: summariesTable.format,
        cnt: count(),
      })
      .from(summariesTable)
      .groupBy(summariesTable.format);

    const inputTypeBreakdown = { text: 0, url: 0 };
    for (const row of inputBreakdown) {
      if (row.inputType === "text") inputTypeBreakdown.text = row.cnt;
      if (row.inputType === "url") inputTypeBreakdown.url = row.cnt;
    }

    const formatBrkdwn = { paragraph: 0, bullets: 0 };
    for (const row of formatBreakdown) {
      if (row.format === "paragraph") formatBrkdwn.paragraph = row.cnt;
      if (row.format === "bullets") formatBrkdwn.bullets = row.cnt;
    }

    res.json({
      totalSummaries: totals?.totalSummaries ?? 0,
      avgReductionPercent: totals?.avgReductionPercent ?? 0,
      totalWordsProcessed: totals?.totalWordsProcessed ?? 0,
      inputTypeBreakdown,
      formatBreakdown: formatBrkdwn,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch stats");
    res.status(500).json({ error: "Failed to fetch stats" });
  }
});

router.get("/summaries", async (req, res): Promise<void> => {
  const parsed = ListSummariesQueryParams.safeParse(req.query);
  const limit = parsed.success ? (parsed.data.limit ?? 20) : 20;
  const offset = parsed.success ? (parsed.data.offset ?? 0) : 0;

  try {
    const [{ total }] = await db
      .select({ total: count() })
      .from(summariesTable);

    const summaries = await db
      .select()
      .from(summariesTable)
      .orderBy(desc(summariesTable.createdAt))
      .limit(limit)
      .offset(offset);

    res.json({
      summaries: summaries.map((s) => ({
        id: s.id,
        summary: s.summary,
        format: s.format,
        inputType: s.inputType,
        originalWordCount: s.originalWordCount,
        summaryWordCount: s.summaryWordCount,
        reductionPercent: s.reductionPercent,
        createdAt: s.createdAt.toISOString(),
        contentSnippet: s.originalContent ?? null,
      })),
      total,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to list summaries");
    res.status(500).json({ error: "Failed to list summaries" });
  }
});

router.get("/summaries/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const parsed = GetSummaryParams.safeParse({ id: raw });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid ID" });
    return;
  }

  try {
    const [summary] = await db
      .select()
      .from(summariesTable)
      .where(eq(summariesTable.id, parsed.data.id));

    if (!summary) {
      res.status(404).json({ error: "Summary not found" });
      return;
    }

    res.json({
      id: summary.id,
      summary: summary.summary,
      format: summary.format,
      inputType: summary.inputType,
      originalWordCount: summary.originalWordCount,
      summaryWordCount: summary.summaryWordCount,
      reductionPercent: summary.reductionPercent,
      createdAt: summary.createdAt.toISOString(),
      contentSnippet: summary.originalContent ?? null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get summary");
    res.status(500).json({ error: "Failed to get summary" });
  }
});

router.delete("/summaries/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const parsed = DeleteSummaryParams.safeParse({ id: raw });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid ID" });
    return;
  }

  try {
    const [deleted] = await db
      .delete(summariesTable)
      .where(eq(summariesTable.id, parsed.data.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "Summary not found" });
      return;
    }

    res.sendStatus(204);
  } catch (err) {
    req.log.error({ err }, "Failed to delete summary");
    res.status(500).json({ error: "Failed to delete summary" });
  }
});

export default router;
