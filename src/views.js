function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function dateText(date) {
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}

function layout({ title, siteTitle, description, body, graph }) {
  const graphJson = JSON.stringify(graph ?? { nodes: [], links: [] }).replaceAll('<', '\\u003c');
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <header class="site-header">
    <a class="brand" href="/"><span class="brand-mark">K</span><span>${escapeHtml(siteTitle)}</span></a>
    <nav><a href="/">文章</a><a href="/#graph">知识图谱</a><a href="/knowledge">知识库 API</a><a href="/publish">让 Agent 发布</a></nav>
  </header>
  <main>${body}</main>
  <footer>Markdown 原文可下载 · Agent 发布无需重新构建</footer>
  <script id="graph-data" type="application/json">${graphJson}</script>
  <script src="/app.js" defer></script>
</body>
</html>`;
}

function tagLinks(tags) {
  return tags.map((tag) => `<a class="tag" href="/?tag=${encodeURIComponent(tag)}">#${escapeHtml(tag)}</a>`).join('');
}

function keywordList(keywords) {
  return keywords.slice(0, 6).map((keyword) => `<a href="/?q=${encodeURIComponent(keyword)}">${escapeHtml(keyword)}</a>`).join('');
}

export function homeView({ posts, allPosts, graph, siteTitle, siteDescription, selectedTag, selectedCategory, query }) {
  const allTags = [...new Set(allPosts.flatMap((post) => post.tags))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
  const categoryCounts = new Map();
  for (const post of allPosts) categoryCounts.set(post.category, (categoryCounts.get(post.category) || 0) + 1);
  const categories = [...categoryCounts.entries()].sort((left, right) => right[1] - left[1]);
  const cards = posts.length ? posts.map((post) => `
    <article class="post-card">
      <div class="post-card-top"><a class="category" href="/?category=${encodeURIComponent(post.category)}">${escapeHtml(post.category)}</a><time>${dateText(post.date)}</time></div>
      <h2><a href="/posts/${encodeURIComponent(post.slug)}">${escapeHtml(post.title)}</a></h2>
      <p>${escapeHtml(post.description)}</p>
      <div class="keywords">${keywordList(post.keywords)}</div>
      <div class="tags">${tagLinks(post.tags)}</div>
    </article>`).join('') : '<div class="empty"><strong>没有找到匹配文章</strong><span>尝试更短的关键词、分类或标签。</span></div>';
  const activeTitle = query ? `搜索：${escapeHtml(query)}` : selectedCategory ? `分类：${escapeHtml(selectedCategory)}` : selectedTag ? `标签：#${escapeHtml(selectedTag)}` : '最近文章';

  const body = `
    <section class="hero">
      <div><p class="eyebrow">CONNECTED NOTES · PERSONAL KNOWLEDGE</p><h1>${escapeHtml(siteTitle)}</h1><p>${escapeHtml(siteDescription)}</p></div>
      <form class="search-box" action="/" method="get" role="search">
        <span aria-hidden="true">⌕</span><input name="q" value="${escapeHtml(query)}" placeholder="搜索标题、正文、分类、标签或关键词" aria-label="全文搜索"><button type="submit">搜索</button>
      </form>
      <div class="stats"><span><strong>${allPosts.length}</strong> 篇文章</span><span><strong>${categories.length}</strong> 个分类</span><span><strong>${graph.links.length}</strong> 条关联</span></div>
    </section>
    <section class="content-grid">
      <div class="feed">
        <div class="section-heading"><div><p>LIBRARY</p><h2>${activeTitle}</h2></div>${query || selectedCategory || selectedTag ? '<a href="/">清除筛选</a>' : ''}</div>
        <div class="post-list">${cards}</div>
      </div>
      <aside>
        <section class="panel"><div class="panel-title"><h2>内容分类</h2><span>${categories.length}</span></div><div class="category-list">${categories.map(([category, count]) => `<a href="/?category=${encodeURIComponent(category)}" class="${selectedCategory === category ? 'active' : ''}"><span>${escapeHtml(category)}</span><strong>${count}</strong></a>`).join('')}</div></section>
        <section class="panel"><div class="panel-title"><h2>热门标签</h2><span>${allTags.length}</span></div><div class="tags">${tagLinks(allTags)}</div></section>
        <section class="panel graph-panel" id="graph"><div class="panel-title"><h2>知识图谱</h2><button id="reset-graph" type="button">重置</button></div><svg id="knowledge-graph" aria-label="文章关系图"></svg><p class="graph-hint">连线来自引用、分类、标签与关键词。</p></section>
      </aside>
    </section>`;
  return layout({ title: siteTitle, siteTitle, description: siteDescription, body, graph });
}

export function postView({ post, graph, relatedPosts, siteTitle }) {
  const related = relatedPosts.length ? `<section class="related"><div class="section-heading"><div><p>CONNECTED</p><h2>相关知识</h2></div></div>${relatedPosts.map((item) => `<a href="/posts/${encodeURIComponent(item.slug)}"><span class="category">${escapeHtml(item.category)}</span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.description)}</small></a>`).join('')}</section>` : '';
  const body = `
    <article class="article-shell">
      <div class="article-toolbar"><a class="back" href="/">← 返回知识库</a><a class="download-button" href="/posts/${encodeURIComponent(post.slug)}/download">↓ 下载 Markdown</a></div>
      <header class="article-header">
        <a class="category" href="/?category=${encodeURIComponent(post.category)}">${escapeHtml(post.category)}</a>
        <h1>${escapeHtml(post.title)}</h1>
        <p>${escapeHtml(post.description)}</p>
        <div class="article-meta"><span>发布 ${dateText(post.date)}</span><span>更新 ${dateText(post.updated)}</span></div>
        <div class="tags">${tagLinks(post.tags)}</div><div class="keywords">${keywordList(post.keywords)}</div>
      </header>
      <div class="markdown-body">${post.html}</div>
      ${related}
    </article>`;
  return layout({ title: `${post.title} · ${siteTitle}`, siteTitle, description: post.description, body, graph });
}

export function notFoundView(siteTitle) {
  return layout({ title: `未找到 · ${siteTitle}`, siteTitle, description: '页面不存在', body: '<section class="not-found"><p>404</p><h1>这篇笔记还没有生长出来</h1><a href="/">返回首页</a></section>' });
}

export function publishView({ siteTitle, siteDescription, siteBase }) {
  const base = escapeHtml(siteBase.replace(/\/$/, ''));
  const prompt = `请阅读 ${siteBase.replace(/\/$/, '')}/agent-publish.md，分析我的 Markdown，自动选择或新建分类，提取标签与关键词，关联已有文章，然后发布。发布前询问我本地文件、远程路径和发布密钥。`;
  const body = `
    <section class="publish-shell">
      <p class="eyebrow">PUBLISH WITH YOUR AGENT</p><h1>让 Agent 整理并发布</h1>
      <p class="publish-lead">Agent 会先读取现有知识结构，再完成分类、关键词、标签和文章关联，最后调用发布接口。</p>
      <div class="publish-steps">
        <section class="guide-card"><span>01</span><h2>直接提示 Agent</h2><pre><code>${escapeHtml(prompt)}</code></pre></section>
        <section class="guide-card"><span>02</span><h2>安装 Codex Skill</h2><pre><code>mkdir -p ~/.codex/skills/publish-knowledge-blog/scripts
curl -fsSL ${base}/agent-skill/SKILL.md -o ~/.codex/skills/publish-knowledge-blog/SKILL.md
curl -fsSL ${base}/agent-skill/scripts/push-post.mjs -o ~/.codex/skills/publish-knowledge-blog/scripts/push-post.mjs</code></pre></section>
        <section class="guide-card"><span>03</span><h2>发布所需信息</h2><ul><li>站点：<code>${base}</code></li><li>密钥：由你私下提供给 Agent</li><li>本地 Markdown 文件</li><li>远端保存路径，例如 <code>technology/terminal.md</code></li></ul></section>
      </div>
      <section class="security-note"><strong>安全提示</strong><p>密钥只放在环境变量或命令参数中，不会显示在页面、文章或 Skill 文件里。</p></section>
    </section>`;
  return layout({ title: `让 Agent 发布 · ${siteTitle}`, siteTitle, description: siteDescription, body });
}

export function knowledgeView({ siteTitle, siteDescription, siteBase }) {
  const base = escapeHtml(siteBase.replace(/\/$/, ''));
  const prompt = `请阅读 ${siteBase.replace(/\/$/, '')}/agent-knowledge.md，把这个站点作为我的云端知识库。回答问题前先搜索相关节点，引用使用过的文章标题和地址。`;
  const body = `
    <section class="publish-shell knowledge-guide">
      <p class="eyebrow">KNOWLEDGE API FOR AGENTS</p><h1>让大模型读取你的知识库</h1>
      <p class="publish-lead">每篇博客都是一个知识节点。大模型可以先读取摘要索引，再搜索匹配内容、获取完整 Markdown 和节点关系，而不必抓取整个网页。</p>
      <div class="api-grid">
        <section class="guide-card"><span>01</span><h2>直接告诉大模型</h2><pre><code>${escapeHtml(prompt)}</code></pre></section>
        <section class="guide-card"><span>02</span><h2>摘要与发现</h2><ul><li><code>${base}/llms.txt</code>：模型入口与文章摘要</li><li><code>${base}/api/knowledge</code>：所有节点的结构化摘要</li><li><code>${base}/api/knowledge/graph</code>：节点和关联关系</li></ul></section>
        <section class="guide-card"><span>03</span><h2>搜索与读取节点</h2><pre><code>GET ${base}/api/knowledge/search?q=搜索词&amp;limit=8
GET ${base}/api/knowledge/nodes/&lt;slug&gt;</code></pre><p>搜索覆盖标题、正文、分类、标签和关键词；节点接口返回完整 Markdown 与相关节点。</p></section>
        <section class="guide-card"><span>04</span><h2>安装查询 Skill</h2><pre><code>mkdir -p ~/.codex/skills/query-knowledge-blog/scripts
curl -fsSL ${base}/agent-query-skill/SKILL.md -o ~/.codex/skills/query-knowledge-blog/SKILL.md
curl -fsSL ${base}/agent-query-skill/scripts/query.mjs -o ~/.codex/skills/query-knowledge-blog/scripts/query.mjs</code></pre></section>
      </div>
      <section class="security-note"><strong>访问说明</strong><p>当前知识库与公开博客保持一致，读取 API 无需密钥；发布和删除仍必须使用发布密钥。</p></section>
    </section>`;
  return layout({ title: `知识库 API · ${siteTitle}`, siteTitle, description: siteDescription, body });
}
