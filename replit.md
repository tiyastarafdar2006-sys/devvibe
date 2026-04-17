# AI Text Summarizer — Distill

## Overview

A full-stack AI-powered text summarization web application. Users can paste long-form text, upload .txt files, or provide URLs, and receive concise AI-generated summaries in paragraph or bullet-point format.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/text-summarizer)
- **API framework**: Express 5 (artifacts/api-server)
- **Database**: PostgreSQL + Drizzle ORM
- **AI**: OpenAI via Replit AI Integrations (gpt-5.2)
- **Validation**: Zod (zod/v4), drizzle-zod
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Features

- Paste text, upload .txt files, or enter a URL to summarize
- AI-powered summarization using GPT-5.2
- Two output formats: Paragraph or Bullet Points
- Three length options: Short, Medium, Detailed
- Copy to clipboard and export as .txt
- Summary history with statistics
- Word count reduction metrics

## Architecture

- **Frontend** (`artifacts/text-summarizer`): React + Vite app at `/`
- **Backend** (`artifacts/api-server`): Express 5 API at `/api`
- **AI** (`lib/integrations-openai-ai-server`): OpenAI integration via Replit AI Integrations
- **Database** (`lib/db`): PostgreSQL with summaries table
- **Shared types**: OpenAPI spec → codegen → React Query hooks + Zod schemas

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## API Endpoints

- `POST /api/summarize` — Generate a summary from text or URL
- `GET /api/summaries` — List all summaries (paginated)
- `GET /api/summaries/stats` — Get aggregate statistics
- `GET /api/summaries/:id` — Get a specific summary
- `DELETE /api/summaries/:id` — Delete a summary
