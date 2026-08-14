---
name: query-knowledge-blog
description: Search and retrieve knowledge nodes from a personal Agent Knowledge Blog, follow article relationships, and answer with source attribution. Use when the user asks questions that may be answered by their cloud blog, personal knowledge base, published Markdown notes, categories, tags, keywords, or knowledge graph.
---

# Query Knowledge Blog

Use the blog as a retrieval source rather than relying on memory.

## Retrieval Workflow

1. Obtain the site address. Prefer `BLOG_URL` when available.
2. Search with `scripts/query.mjs --query "<specific concepts>"`. Try product names, aliases, and narrower terms when the first search is weak.
3. Select only relevant results from their title, description, category, tags, and keywords.
4. Fetch full nodes with `scripts/query.mjs --slug <slug>`.
5. Follow returned `related` nodes when they provide prerequisites, supporting details, or a connected conclusion.
6. Answer from retrieved Markdown. Cite every used node with its title and public URL.
7. State clearly when the knowledge base has no relevant answer. Separate article claims from inference.

## Commands

```bash
node scripts/query.mjs --site "$BLOG_URL" --query "nftables stateless rewrite" --limit 8
node scripts/query.mjs --site "$BLOG_URL" --slug article-slug
```

Omit `--site` when `BLOG_URL` is set. Reading public knowledge nodes requires no token.

## Retrieval Rules

- Search before fetching full documents.
- Fetch the smallest relevant set of full nodes.
- Do not treat shared tags alone as proof that two claims support each other.
- Do not invent missing content, citations, titles, URLs, or relationships.
- Prefer the node's complete Markdown over its summary when answering detailed questions.
