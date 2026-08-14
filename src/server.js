import crypto from 'node:crypto';
import express from 'express';
import path from 'node:path';
import { config } from './config.js';
import { buildGraph, deletePost, loadPosts, searchPosts, writePost } from './posts.js';
import { homeView, knowledgeView, notFoundView, postView, publishView } from './views.js';

export function createApp(options = config) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.static('public', { maxAge: '1h', etag: true }));
  app.use('/agent-skill', express.static(path.resolve('skills/publish-knowledge-blog'), { maxAge: '1h', dotfiles: 'deny' }));
  app.use('/agent-query-skill', express.static(path.resolve('skills/query-knowledge-blog'), { maxAge: '1h', dotfiles: 'deny' }));
  app.use(express.json({ limit: options.maxPostSize + 1024, type: 'application/json' }));
  app.use(express.text({ limit: options.maxPostSize, type: ['text/markdown', 'text/plain'] }));

  function authorized(request) {
    const header = request.get('authorization') ?? '';
    const supplied = header.startsWith('Bearer ') ? header.slice(7) : request.get('x-publish-token') ?? '';
    if (!options.publishToken || !supplied) return false;
    const expectedBuffer = Buffer.from(options.publishToken);
    const suppliedBuffer = Buffer.from(supplied);
    return expectedBuffer.length === suppliedBuffer.length && crypto.timingSafeEqual(expectedBuffer, suppliedBuffer);
  }

  function requirePublisher(request, response, next) {
    if (!authorized(request)) return response.status(401).json({ error: '无效或缺失的发布密钥' });
    next();
  }

  app.get('/api/health', (_request, response) => {
    response.json({ ok: true, service: 'agent-knowledge-blog' });
  });

  app.get('/.well-known/agent-publish.json', (request, response) => {
    const siteBase = options.siteUrl || `${request.protocol}://${request.get('host')}`;
    response.json({
      name: options.siteTitle,
      protocol: 'agent-knowledge-blog/v1',
      instructions: `${siteBase}/agent-publish.md`,
      skill: `${siteBase}/agent-skill/SKILL.md`,
      publish: { method: 'POST', url: `${siteBase}/api/posts`, authentication: 'Bearer token' },
      delete: { method: 'DELETE', url: `${siteBase}/api/posts`, authentication: 'Bearer token' }
    });
  });

  app.get('/.well-known/knowledge.json', (request, response) => {
    const siteBase = options.siteUrl || `${request.protocol}://${request.get('host')}`;
    response.json({
      name: options.siteTitle,
      protocol: 'agent-knowledge-blog/v1',
      instructions: `${siteBase}/agent-knowledge.md`,
      llms: `${siteBase}/llms.txt`,
      index: `${siteBase}/api/knowledge`,
      search: `${siteBase}/api/knowledge/search?q={query}&limit={limit}`,
      node: `${siteBase}/api/knowledge/nodes/{slug}`,
      graph: `${siteBase}/api/knowledge/graph`,
      authentication: 'none for public reading'
    });
  });

  app.get('/agent-publish.md', (request, response) => {
    const siteBase = options.siteUrl || `${request.protocol}://${request.get('host')}`;
    response.type('text/markdown').send(`# Publish Markdown to ${options.siteTitle}\n\nUse this protocol when the user asks to organize and publish a local Markdown file.\n\n## Workflow\n\n1. GET \`${siteBase}/api/context\` and inspect existing categories, tags, keywords, and article candidates.\n2. Read the complete local document. Choose one existing category when semantically suitable; otherwise create a concise new category.\n3. Generate 3-8 topic tags, 5-12 search keywords, a short description, and 1-5 related article titles when genuine relationships exist. Never invent a relationship only to populate the graph.\n4. Ask for the token or read \`BLOG_TOKEN\`. Never print it or write it into the article.\n5. POST \`${siteBase}/api/posts\` with Bearer authentication and JSON body.\n\n\`\`\`json\n{\n  "path": "category/topic.md",\n  "content": "<full original markdown>",\n  "metadata": {\n    "title": "Article title",\n    "description": "Short summary",\n    "category": "Existing or new category",\n    "tags": ["tag"],\n    "keywords": ["search phrase"],\n    "related": ["Existing article title"]\n  }\n}\n\`\`\`\n\nA successful response has HTTP 201 and includes the public \`url\`. Reusing the same path updates the post. Confirm the URL and assigned metadata to the user.\n`);
  });

  app.get('/agent-knowledge.md', (request, response) => {
    const siteBase = options.siteUrl || `${request.protocol}://${request.get('host')}`;
    response.type('text/markdown').send(`# Use ${options.siteTitle} as a Knowledge Base\n\nTreat each article as a knowledge node.\n\n## Retrieval workflow\n\n1. Read \`${siteBase}/llms.txt\` or GET \`${siteBase}/api/knowledge\` for available node summaries.\n2. Search with \`${siteBase}/api/knowledge/search?q=<query>&limit=8\`. Use specific concepts and try aliases when needed.\n3. Fetch relevant full nodes from \`${siteBase}/api/knowledge/nodes/<slug>\`.\n4. Follow the returned \`related\` nodes when the question spans connected topics.\n5. Answer from retrieved content and cite the article titles and public URLs used. Distinguish article claims from your own inference.\n\nDo not claim the knowledge base contains an answer when search returns no relevant nodes. Reading is public and needs no token. Publishing remains authenticated.\n`);
  });

  app.get('/llms.txt', async (request, response, next) => {
    try {
      const siteBase = options.siteUrl || `${request.protocol}://${request.get('host')}`;
      const posts = await loadPosts(options.postsDir);
      const lines = posts.map((post) => `- [${post.title}](${siteBase}/posts/${encodeURIComponent(post.slug)}): ${post.description} | 分类: ${post.category} | 关键词: ${post.keywords.join(', ')}`);
      response.type('text/plain').send(`# ${options.siteTitle}\n\n${options.siteDescription}\n\nAgent instructions: ${siteBase}/agent-knowledge.md\nSearch API: ${siteBase}/api/knowledge/search?q={query}&limit=8\n\n## Knowledge nodes\n\n${lines.join('\n')}\n`);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/posts', async (_request, response, next) => {
    try {
      const posts = await loadPosts(options.postsDir);
      response.json(posts.map(({ source, content, html, ...post }) => post));
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/context', async (_request, response, next) => {
    try {
      const posts = await loadPosts(options.postsDir);
      response.json({
        categories: [...new Set(posts.map((post) => post.category))].sort(),
        tags: [...new Set(posts.flatMap((post) => post.tags))].sort(),
        keywords: [...new Set(posts.flatMap((post) => post.keywords))].sort(),
        posts: posts.map((post) => ({ title: post.title, slug: post.slug, category: post.category, tags: post.tags, keywords: post.keywords, description: post.description }))
      });
    } catch (error) {
      next(error);
    }
  });

  function postSummary(post, siteBase) {
    return {
      title: post.title,
      slug: post.slug,
      description: post.description,
      category: post.category,
      tags: post.tags,
      keywords: post.keywords,
      updated: post.updated,
      url: `${siteBase}/posts/${encodeURIComponent(post.slug)}`,
      markdown: `${siteBase}/posts/${encodeURIComponent(post.slug)}/download`
    };
  }

  app.get('/api/knowledge', async (request, response, next) => {
    try {
      const siteBase = options.siteUrl || `${request.protocol}://${request.get('host')}`;
      const posts = await loadPosts(options.postsDir);
      response.json({
        name: options.siteTitle,
        description: options.siteDescription,
        total: posts.length,
        search: `${siteBase}/api/knowledge/search?q={query}&limit=8`,
        nodes: posts.map((post) => postSummary(post, siteBase))
      });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/knowledge/search', async (request, response, next) => {
    try {
      const siteBase = options.siteUrl || `${request.protocol}://${request.get('host')}`;
      const limit = Math.min(Math.max(Number.parseInt(request.query.limit, 10) || 8, 1), 50);
      const posts = searchPosts(await loadPosts(options.postsDir), request.query.q).slice(0, limit);
      response.json({ query: String(request.query.q || ''), total: posts.length, results: posts.map((post) => postSummary(post, siteBase)) });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/knowledge/graph', async (_request, response, next) => {
    try {
      response.json(buildGraph(await loadPosts(options.postsDir)));
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/knowledge/nodes/:slug', async (request, response, next) => {
    try {
      const siteBase = options.siteUrl || `${request.protocol}://${request.get('host')}`;
      const posts = await loadPosts(options.postsDir);
      const graph = buildGraph(posts);
      const post = posts.find((item) => item.slug === request.params.slug);
      if (!post) return response.status(404).json({ error: '知识节点不存在' });
      const related = graph.links.flatMap((link) => {
        const otherSlug = link.source === post.slug ? link.target : link.target === post.slug ? link.source : null;
        const otherPost = posts.find((item) => item.slug === otherSlug);
        return otherPost ? [{ ...postSummary(otherPost, siteBase), weight: link.weight, reasons: link.reasons }] : [];
      }).sort((left, right) => right.weight - left.weight);
      response.json({ ...postSummary(post, siteBase), related, content: post.source });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/search', async (request, response, next) => {
    try {
      const posts = searchPosts(await loadPosts(options.postsDir), request.query.q);
      response.json(posts.map((post) => ({ title: post.title, slug: post.slug, category: post.category, tags: post.tags, keywords: post.keywords, description: post.description })));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/posts', requirePublisher, async (request, response) => {
    try {
      const isRaw = typeof request.body === 'string';
      const targetPath = isRaw ? request.query.path : request.body?.path;
      const content = isRaw ? request.body : request.body?.content;
      const metadata = isRaw ? undefined : request.body?.metadata;
      const savedPath = await writePost(options.postsDir, targetPath, content, options.maxPostSize, metadata);
      const posts = await loadPosts(options.postsDir);
      const saved = posts.find((post) => post.relativePath === savedPath);
      response.status(201).json({
        ok: true,
        path: savedPath,
        slug: saved?.slug ?? null,
        url: saved ? `${options.siteUrl || `${request.protocol}://${request.get('host')}`}/posts/${encodeURIComponent(saved.slug)}` : null
      });
    } catch (error) {
      response.status(400).json({ error: error.message });
    }
  });

  app.delete('/api/posts', requirePublisher, async (request, response) => {
    try {
      const deletedPath = await deletePost(options.postsDir, request.body?.path ?? request.query.path);
      response.json({ ok: true, path: deletedPath });
    } catch (error) {
      const status = error.code === 'ENOENT' ? 404 : 400;
      response.status(status).json({ error: error.message });
    }
  });

  app.get('/', async (request, response, next) => {
    try {
      const allPosts = await loadPosts(options.postsDir);
      const graph = buildGraph(allPosts);
      const query = typeof request.query.q === 'string' ? request.query.q.trim() : '';
      const selectedTag = typeof request.query.tag === 'string' ? request.query.tag : '';
      const selectedCategory = typeof request.query.category === 'string' ? request.query.category : '';
      let posts = searchPosts(allPosts, query);
      if (selectedTag) posts = posts.filter((post) => post.tags.includes(selectedTag));
      if (selectedCategory) posts = posts.filter((post) => post.category === selectedCategory);
      response.send(homeView({
        posts,
        allPosts,
        graph,
        siteTitle: options.siteTitle,
        siteDescription: options.siteDescription,
        selectedTag,
        selectedCategory,
        query
      }));
    } catch (error) {
      next(error);
    }
  });

  app.get('/publish', (request, response) => {
    const siteBase = options.siteUrl || `${request.protocol}://${request.get('host')}`;
    response.send(publishView({ siteTitle: options.siteTitle, siteDescription: options.siteDescription, siteBase }));
  });

  app.get('/knowledge', (request, response) => {
    const siteBase = options.siteUrl || `${request.protocol}://${request.get('host')}`;
    response.send(knowledgeView({ siteTitle: options.siteTitle, siteDescription: options.siteDescription, siteBase }));
  });

  app.get('/posts/:slug/download', async (request, response, next) => {
    try {
      const posts = await loadPosts(options.postsDir);
      const post = posts.find((item) => item.slug === request.params.slug);
      if (!post) return response.status(404).send(notFoundView(options.siteTitle));
      response.attachment(path.basename(post.relativePath)).type('text/markdown; charset=utf-8').send(post.source);
    } catch (error) {
      next(error);
    }
  });

  app.get('/posts/:slug', async (request, response, next) => {
    try {
      const posts = await loadPosts(options.postsDir);
      const graph = buildGraph(posts);
      const post = posts.find((item) => item.slug === request.params.slug);
      if (!post) return response.status(404).send(notFoundView(options.siteTitle));
      const linkedSlugs = new Set(graph.links.flatMap((link) => {
        if (link.source === post.slug) return [link.target];
        if (link.target === post.slug) return [link.source];
        return [];
      }));
      const relatedPosts = posts.filter((item) => linkedSlugs.has(item.slug)).slice(0, 4);
      response.send(postView({ post, graph, relatedPosts, siteTitle: options.siteTitle }));
    } catch (error) {
      next(error);
    }
  });

  app.use((_request, response) => response.status(404).send(notFoundView(options.siteTitle)));
  app.use((error, _request, response, _next) => {
    console.error(error);
    response.status(error.type === 'entity.too.large' ? 413 : 500).json({ error: error.type === 'entity.too.large' ? '文章内容过大' : '服务器内部错误' });
  });
  return app;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  if (!config.publishToken) {
    console.error('启动失败：请设置 PUBLISH_TOKEN 环境变量。');
    process.exit(1);
  }
  createApp().listen(config.port, () => {
    console.log(`Knowledge blog listening on http://0.0.0.0:${config.port}`);
  });
}
