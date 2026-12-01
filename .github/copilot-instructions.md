# Mandatory Workspace Instructions for VS Code & Copilot Agents

Before making ANY edit in this repository, you MUST read `AGENT-GUARDRAILS.md` and `AGENTS.md` in the repository root completely.

Key non-negotiable rules:
1. Read the full target file before editing; do NOT guess code, drop closing parentheses/braces, or refactor unrelated features.
2. This is a **Next.js 16 (App Router, Turbopack dev / `--webpack` build) + TypeScript + Supabase PostgreSQL + Drizzle ORM (`pg` Pool)** app. NEVER switch back to `postgres` (`postgres.js`), TanStack Start, PHP, or MySQL.
3. NEVER restore demo/RBAC credentials on `/dangnhap` or `/admin`, NEVER add public `"Quản trị"` links to `SiteHeader`/`SiteFooter`, and always redirect `/dangnhap` logins to `/` by default.
4. Strictly enforce `"Phố Cổ"` sharp-edged design (`rounded-none` everywhere except User Avatars and Donut Charts).
5. Before concluding any task, run and pass: `npm run lint`, `npm test`, and `npm run build`.
