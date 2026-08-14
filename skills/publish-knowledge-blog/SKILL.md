---
name: publish-knowledge-blog
description: Analyze, classify, connect, publish, or update local Markdown documents on an Agent Knowledge Blog through its authenticated API. Use when the user asks to organize and upload a .md or .markdown file, including automatic category selection, keyword extraction, tagging, related-article discovery, remote path selection, and publishing.
---

# Publish Knowledge Blog

Organize each document as a knowledge node before publishing it.

## Required Workflow

1. Obtain the site address, local Markdown file, destination path, and publish token. Prefer `BLOG_URL` and `BLOG_TOKEN` environment variables.
2. Fetch `<site>/api/context`. Review all existing categories and candidate articles before choosing metadata.
3. Read the complete local document. Preserve its body unless the user asks for editing.
4. Produce metadata using these rules:
   - `category`: choose exactly one existing category when its meaning fits; otherwise create one concise reusable category.
   - `tags`: generate 3-8 broad topics suitable for browsing.
   - `keywords`: generate 5-12 specific phrases readers may search for, including important products, technologies, concepts, and aliases present in the document.
   - `related`: choose 1-5 exact titles from `/api/context` only when they share concepts, prerequisites, techniques, or conclusions. Leave empty when no genuine relationship exists.
   - `description`: summarize the document in one sentence without inventing claims.
5. Choose a destination path whose first directory reflects the category, for example `technology/terminal-analysis.md`. Ask before replacing an unrelated existing path.
6. Run `scripts/push-post.mjs` with all metadata.
7. Report the returned URL, category, tags, keywords, and related articles.

## Publish Command

```bash
node scripts/push-post.mjs \
  --site "$BLOG_URL" \
  --file ./note.md \
  --path technology/note.md \
  --title "Article title" \
  --description "One-sentence summary" \
  --category "Technology" \
  --tags "Agent,Knowledge Management,Markdown" \
  --keywords "publishing API,full-text search,knowledge graph" \
  --related "Existing article title,Another exact title"
```

Omit `--site` when `BLOG_URL` is set. Never place the token directly in the command when `BLOG_TOKEN` can be used.

## Validation

- Require `.md` or `.markdown` destination paths.
- Use exact existing article titles in `related`; never invent unavailable titles.
- Avoid generic keywords such as “article”, “notes”, or “knowledge” unless central to the document.
- Reusing the same path updates the existing article.

## Safety

- Never expose the token in Markdown, logs, commits, or responses.
- Never publish a different file than the user selected.
- Never delete an article without an explicit request.
- Stop when the source file or destination is ambiguous.
