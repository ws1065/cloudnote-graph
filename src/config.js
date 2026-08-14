import path from 'node:path';

function integerFromEnv(name, fallback) {
  const value = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const config = {
  port: integerFromEnv('PORT', 3000),
  siteUrl: (process.env.SITE_URL ?? '').replace(/\/$/, ''),
  siteTitle: process.env.SITE_TITLE ?? '云笺智图',
  siteDescription: process.env.SITE_DESCRIPTION ?? '持续生长的个人知识图谱',
  publishToken: process.env.PUBLISH_TOKEN ?? '',
  postsDir: path.resolve(process.env.POSTS_DIR ?? './data/posts'),
  maxPostSize: integerFromEnv('MAX_POST_SIZE', 2 * 1024 * 1024)
};
