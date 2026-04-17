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

const router: IRouter = Router();

const CHUNK_WORD_LIMIT = 3000;
const MAX_INPUT_BYTES = 10 * 1024 * 1024; // 10 MB

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

function splitIntoChunks(text: string, wordsPerChunk: number): string[] {
  const words = text.trim().split(/\s+/);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += wordsPerChunk) {
    chunks.push(words.slice(i, i + wordsPerChunk).join(" "));
  }
  return chunks;
}

async function fetchUrlContent(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; Distill-Summarizer/1.0; +https://replit.com)",
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(`Could not fetch URL (HTTP ${response.status}: ${response.statusText}). Make sure the URL is publicly accessible.`);
  }
  const html = await response.text();
  const text = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, " ")
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, " ")
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (text.length < 100) {
    throw new Error("The URL content is too short or could not be extracted. The page may require JavaScript to load, or may block automated access.");
  }
  return text;
}

function buildSummarizePrompt(content: string, format: string, length: string): string {
  const lengthMap: Record<string, string> = {
    short: "3-4 sentences",
    medium: "5-7 sentences or 5-7 bullet points",
    detailed: "8-12 sentences or 8-12 bullet points covering all key aspects",
  };
  const formatInstruction =
    format === "bullets"
      ? `Return the summary as a bullet point list. Each bullet must start with "- " and be a complete, standalone point.`
      : `Return the summary as clear, flowing prose. Do not use bullet points.`;
  const detail = lengthMap[length] ?? lengthMap["medium"];
  return `You are a professional summarizer. Summarize the following text into ${detail}.

${formatInstruction}

Requirements:
- Preserve the most important facts, arguments, and conclusions
- Be accurate and objective — do not add information not present in the original
- Write clearly and concisely
- Do not say "This text discusses..." or refer to the source text
- Do not repeat the same point twice

Text to summarize:
---
${content}
---

Summary:`;
}

function buildChunkPrompt(chunk: string, chunkNum: number, total: number): string {
  return `You are a professional summarizer. Below is part ${chunkNum} of ${total} of a longer document. Extract and preserve the key information, arguments, and facts from this section in 3-5 sentences. Be thorough — important details will be used later to create a unified summary.

Text (part ${chunkNum}/${total}):
---
${chunk}
---

Key points from this section:`;
}

function buildMergePrompt(chunkSummaries: string[], format: string, length: string): string {
  const lengthMap: Record<string, string> = {
    short: "4-5 sentences",
    medium: "6-8 sentences or 6-8 bullet points",
    detailed: "10-14 sentences or 10-14 bullet points",
  };
  const formatInstruction =
    format === "bullets"
      ? `Return the final summary as a bullet point list. Each bullet must start with "- " and be a complete, standalone point.`
      : `Return the final summary as clear, flowing prose. Do not use bullet points.`;
  const detail = lengthMap[length] ?? lengthMap["medium"];
  const combined = chunkSummaries
    .map((s, i) => `[Section ${i + 1}]\n${s}`)
    .join("\n\n");
  return `You are a professional summarizer. Below are key points extracted from different sections of a large document. Create a single, unified, coherent summary in ${detail} that captures the most important information from all sections.

${formatInstruction}

Requirements:
- Synthesize all sections into a single coherent narrative or list
- Do not refer to "sections" or "parts" in the output — write as if summarizing one document
- Remove redundancy, combining similar points
- Preserve critical facts, conclusions, and arguments
- Do not add information not present in the source sections

Extracted section summaries:
---
${combined}
---

Unified summary:`;
}

async function callOpenAI(prompt: string): Promise<string> {
  const completion = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 8192,
    messages: [{ role: "user", content: prompt }],
  });
  const text = completion.choices[0]?.message?.content?.trim();
  if (!text) throw new Error("AI returned an empty response. Please try again.");
  return text;
}

async function generateSummary(
  textContent: string,
  format: string,
  length: string,
): Promise<string> {
  const wordCount = countWords(textContent);

  if (wordCount <= CHUNK_WORD_LIMIT) {
    return callOpenAI(buildSummarizePrompt(textContent, format, length));
  }

  // Large text: chunk → summarize each → merge
  const chunks = splitIntoChunks(textContent, CHUNK_WORD_LIMIT);
  const chunkSummaries = await Promise.all(
    chunks.map((chunk, i) => callOpenAI(buildChunkPrompt(chunk, i + 1, chunks.length))),
  );
  return callOpenAI(buildMergePrompt(chunkSummaries, format, length));
}

router.post("/summarize", async (req, res): Promise<void> => {
  // Guard against extremely large payloads
  const contentLength = parseInt(req.headers["content-length"] ?? "0", 10);
  if (contentLength > MAX_INPUT_BYTES) {
    res.status(413).json({ error: "Input is too large. Please keep files under 10 MB." });
    return;
  }

  const parsed = SummarizeTextBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request: " + parsed.error.message });
    return;
  }

  const { inputType, content, format = "paragraph", length = "medium" } = parsed.data;
  let textContent = content;

  if (inputType === "url") {
    try {
      textContent = await fetchUrlContent(content);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Failed to fetch the URL." });
      return;
    }
  }

  if (!textContent || textContent.trim().length < 50) {
    res.status(400).json({
      error: "The content is too short to summarize. Please provide at least a few sentences.",
    });
    return;
  }

  const originalWordCount = countWords(textContent);
  const contentSnippet = textContent.slice(0, 300);

  let summaryText: string;
  try {
    summaryText = await generateSummary(textContent, format, length);
  } catch (err) {
    req.log.error({ err }, "AI summarization failed");
    res.status(500).json({
      error: "The AI could not generate a summary. Please try again in a moment.",
    });
    return;
  }

  const summaryWordCount = countWords(summaryText);
  const reductionPercent =
    originalWordCount > 0
      ? Math.max(0, Math.round(((originalWordCount - summaryWordCount) / originalWordCount) * 100))
      : 0;

  const [inserted] = await db
    .insert(summariesTable)
    .values({
      summary: summaryText,
      format,
      inputType,
      originalContent: contentSnippet,
      originalWordCount,
      summaryWordCount,
      reductionPercent,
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
});

router.get("/summaries/stats", async (req, res): Promise<void> => {
  const [totals] = await db
    .select({
      totalSummaries: count(),
      avgReductionPercent: sql<number>`COALESCE(ROUND(AVG(${summariesTable.reductionPercent})), 0)::int`,
      totalWordsProcessed: sql<number>`COALESCE(SUM(${summariesTable.originalWordCount}), 0)::int`,
    })
    .from(summariesTable);

  const inputBreakdown = await db
    .select({ inputType: summariesTable.inputType, cnt: count() })
    .from(summariesTable)
    .groupBy(summariesTable.inputType);

  const formatBreakdown = await db
    .select({ format: summariesTable.format, cnt: count() })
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
});

router.get("/summaries", async (req, res): Promise<void> => {
  const parsed = ListSummariesQueryParams.safeParse(req.query);
  const limit = parsed.success ? (parsed.data.limit ?? 20) : 20;
  const offset = parsed.success ? (parsed.data.offset ?? 0) : 0;

  const [{ total }] = await db.select({ total: count() }).from(summariesTable);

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
});

router.get("/summaries/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const parsed = GetSummaryParams.safeParse({ id: raw });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid ID" });
    return;
  }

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
});

router.delete("/summaries/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const parsed = DeleteSummaryParams.safeParse({ id: raw });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid ID" });
    return;
  }

  const [deleted] = await db
    .delete(summariesTable)
    .where(eq(summariesTable.id, parsed.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Summary not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
