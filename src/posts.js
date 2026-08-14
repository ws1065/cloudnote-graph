import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

const MARKDOWN_EXTENSIONS = new Set(['.md', '.markdown']);
const DEFAULT_CATEGORY = '未分类';

function normalizeStringList(value) {
  if (Array.isArray(value)) return [...new Set(value.map(String).map((item) => item.trim()).filter(Boolean))];
  if (typeof value === 'string') return [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))];
  return [];
}

function slugify(value) {
  const slug = String(value)
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[\\/]+/g, '-')
    .replace(/[^\p{Letter}\p{Number}\-_]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
  return slug || crypto.randomUUID();
}

function normalizeDate(value, fallback) {
  const date = value ? new Date(value) : fallback;
  return Number.isNaN(date.getTime()) ? fallback : date;
}

function excerpt(markdown, description) {
  if (description) return String(description).trim();
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/[#>*_`~\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function extractReferences(markdown, frontmatter) {
  const references = new Set(normalizeStringList(frontmatter.related));
  for (const match of markdown.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)) references.add(match[1].trim());
  for (const match of markdown.matchAll(/\[[^\]]*\]\(([^)]+\.(?:md|markdown))(?:#[^)]+)?\)/gi)) references.add(match[1].trim());
  return [...references];
}

function renderMarkdown(markdown) {
  const withWikiLinks = markdown.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => {
    return `[${label?.trim() || target.trim()}](/posts/${encodeURIComponent(slugify(target))})`;
  });
  const rawHtml = marked.parse(withWikiLinks, { gfm: true, breaks: false });
  return sanitizeHtml(rawHtml, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'details', 'summary', 'figure', 'figcaption']),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      a: ['href', 'name', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'loading'],
      code: ['class']
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }, true),
      img: sanitizeHtml.simpleTransform('img', { loading: 'lazy' }, true)
    }
  });
}

export function validatePostPath(input) {
  if (typeof input !== 'string' || !input.trim()) throw new Error('path 必须是非空字符串');
  const normalized = input.trim().replaceAll('\\', '/').replace(/^\/+/, '');
  const segments = normalized.split('/');
  const extension = path.posix.extname(normalized).toLowerCase();
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) throw new Error('path 包含非法目录');
  if (!MARKDOWN_EXTENSIONS.has(extension)) throw new Error('path 必须以 .md 或 .markdown 结尾');
  return normalized;
}

async function walkMarkdownFiles(directory, root = directory) {
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const files = await Promise.all(entries.map(async (entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return walkMarkdownFiles(fullPath, root);
    if (!entry.isFile() || !MARKDOWN_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) return [];
    return [path.relative(root, fullPath).split(path.sep).join('/')];
  }));
  return files.flat();
}

export async function loadPosts(postsDir) {
  const files = await walkMarkdownFiles(postsDir);
  const posts = await Promise.all(files.map(async (relativePath) => {
    const fullPath = path.join(postsDir, relativePath);
    const [source, stats] = await Promise.all([fs.readFile(fullPath, 'utf8'), fs.stat(fullPath)]);
    const parsed = matter(source);
    const fallbackName = relativePath.replace(/\.(?:md|markdown)$/i, '');
    const title = String(parsed.data.title || fallbackName.split('/').at(-1)).trim();
    const tags = normalizeStringList(parsed.data.tags);
    const keywords = normalizeStringList(parsed.data.keywords);
    return {
      relativePath,
      title,
      slug: slugify(parsed.data.slug || fallbackName),
      date: normalizeDate(parsed.data.date, stats.mtime),
      updated: normalizeDate(parsed.data.updated, stats.mtime),
      category: String(parsed.data.category || DEFAULT_CATEGORY).trim() || DEFAULT_CATEGORY,
      tags,
      keywords: keywords.length ? keywords : tags,
      draft: parsed.data.draft === true,
      description: excerpt(parsed.content, parsed.data.description),
      references: extractReferences(parsed.content, parsed.data),
      source,
      content: parsed.content,
      html: renderMarkdown(parsed.content)
    };
  }));
  return posts.filter((post) => !post.draft).sort((left, right) => right.date.getTime() - left.date.getTime());
}

export function searchPosts(posts, query) {
  const terms = String(query || '').normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return posts;
  return posts
    .map((post) => {
      const fields = [
        [post.title, 10],
        [post.category, 7],
        [post.tags.join(' '), 6],
        [post.keywords.join(' '), 5],
        [post.description, 3],
        [post.content, 1]
      ];
      const score = terms.reduce((total, term) => total + fields.reduce((fieldScore, [value, weight]) => {
        const normalized = String(value).normalize('NFKC').toLowerCase();
        return fieldScore + (normalized.includes(term) ? weight : 0);
      }, 0), 0);
      return { post, score };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score || right.post.date - left.post.date)
    .map(({ post }) => post);
}

export function buildGraph(posts) {
  const aliases = new Map();
  for (const post of posts) {
    const pathWithoutExtension = post.relativePath.replace(/\.(?:md|markdown)$/i, '');
    for (const value of [post.slug, post.title, post.relativePath, pathWithoutExtension, pathWithoutExtension.split('/').at(-1)]) {
      aliases.set(String(value).toLowerCase(), post.slug);
    }
  }

  const linkMap = new Map();
  function addLink(source, target, weight, reason) {
    if (!source || !target || source === target) return;
    const [left, right] = [source, target].sort();
    const key = `${left}:${right}`;
    const link = linkMap.get(key) || { source: left, target: right, weight: 0, reasons: [] };
    link.weight += weight;
    if (!link.reasons.includes(reason)) link.reasons.push(reason);
    linkMap.set(key, link);
  }

  for (const post of posts) {
    for (const reference of post.references) {
      const cleaned = reference.replace(/^\.\//, '').replace(/\.(?:md|markdown)$/i, '');
      const target = aliases.get(reference.toLowerCase()) || aliases.get(cleaned.toLowerCase()) || aliases.get(slugify(cleaned));
      addLink(post.slug, target, 5, '文章引用');
    }
  }

  for (let leftIndex = 0; leftIndex < posts.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < posts.length; rightIndex += 1) {
      const left = posts[leftIndex];
      const right = posts[rightIndex];
      if (left.category !== DEFAULT_CATEGORY && left.category === right.category) addLink(left.slug, right.slug, 2, `同分类：${left.category}`);
      const sharedTags = left.tags.filter((tag) => right.tags.some((value) => value.toLowerCase() === tag.toLowerCase()));
      const sharedKeywords = left.keywords.filter((keyword) => right.keywords.some((value) => value.toLowerCase() === keyword.toLowerCase()));
      if (sharedTags.length) addLink(left.slug, right.slug, Math.min(sharedTags.length * 1.5, 4.5), `共享标签：${sharedTags.join('、')}`);
      if (sharedKeywords.length) addLink(left.slug, right.slug, Math.min(sharedKeywords.length * 0.75, 3), `共享关键词：${sharedKeywords.join('、')}`);
    }
  }

  const taxonomyNodes = new Map();
  for (const post of posts) {
    if (post.category !== DEFAULT_CATEGORY) {
      const categoryId = `category:${slugify(post.category)}`;
      taxonomyNodes.set(categoryId, { id: categoryId, title: post.category, type: 'category', category: post.category, tags: [] });
      addLink(post.slug, categoryId, 2.5, `属于分类：${post.category}`);
    }
    for (const tag of post.tags) {
      const tagId = `tag:${slugify(tag)}`;
      taxonomyNodes.set(tagId, { id: tagId, title: `#${tag}`, type: 'tag', tag, category: post.category, tags: [] });
      addLink(post.slug, tagId, 1.25, `文章标签：${tag}`);
    }
  }

  return {
    nodes: [
      ...posts.map((post) => ({ id: post.slug, title: post.title, type: 'post', category: post.category, tags: post.tags })),
      ...taxonomyNodes.values()
    ],
    links: [...linkMap.values()].sort((left, right) => right.weight - left.weight)
  };
}

export function mergePostMetadata(content, metadata) {
  if (!metadata || typeof metadata !== 'object') return content;
  const parsed = matter(content);
  const data = { ...parsed.data };
  for (const key of ['title', 'description', 'category']) {
    if (typeof metadata[key] === 'string' && metadata[key].trim()) data[key] = metadata[key].trim();
  }
  for (const key of ['tags', 'keywords', 'related']) {
    const values = normalizeStringList(metadata[key]);
    if (values.length) data[key] = values;
  }
  data.updated = new Date().toISOString().slice(0, 10);
  return matter.stringify(parsed.content, data);
}

export async function writePost(postsDir, relativePath, content, maxPostSize, metadata) {
  const safePath = validatePostPath(relativePath);
  if (typeof content !== 'string' || !content.trim()) throw new Error('content 必须是非空 Markdown 文本');
  const preparedContent = mergePostMetadata(content, metadata);
  if (Buffer.byteLength(preparedContent, 'utf8') > maxPostSize) throw new Error(`文章超过 ${maxPostSize} 字节限制`);
  const destination = path.join(postsDir, safePath);
  const temporary = `${destination}.${crypto.randomUUID()}.tmp`;
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(temporary, preparedContent, { encoding: 'utf8', mode: 0o600 });
  await fs.rename(temporary, destination);
  return safePath;
}

export async function deletePost(postsDir, relativePath) {
  const safePath = validatePostPath(relativePath);
  await fs.unlink(path.join(postsDir, safePath));
  return safePath;
}
