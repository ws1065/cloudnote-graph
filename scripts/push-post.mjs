#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

function argumentsFrom(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith('--')) continue;
    values[key.slice(2)] = argv[index + 1];
    index += 1;
  }
  return values;
}

function fail(message) {
  console.error(`发布失败：${message}`);
  process.exit(1);
}

const args = argumentsFrom(process.argv.slice(2));
const site = (args.site || process.env.BLOG_URL || '').replace(/\/$/, '');
const token = args.token || process.env.BLOG_TOKEN || '';
const file = args.file;
const remotePath = args.path || (file ? path.basename(file) : '');
const list = (value) => value ? value.split(',').map((item) => item.trim()).filter(Boolean) : undefined;
const metadata = {
  title: args.title,
  description: args.description,
  category: args.category,
  tags: list(args.tags),
  keywords: list(args.keywords),
  related: list(args.related)
};

if (!site) fail('请通过 --site 或 BLOG_URL 提供站点地址');
if (!token) fail('请通过 --token 或 BLOG_TOKEN 提供发布密钥');
if (!file) fail('请通过 --file 提供本地 Markdown 文件');
if (!remotePath) fail('请通过 --path 提供远程保存位置');

let content;
try {
  content = await fs.readFile(file, 'utf8');
} catch (error) {
  fail(`无法读取 ${file}: ${error.message}`);
}

let response;
try {
  response = await fetch(`${site}/api/posts`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ path: remotePath, content, metadata })
  });
} catch (error) {
  fail(`无法连接站点: ${error.message}`);
}

const result = await response.json().catch(() => ({}));
if (!response.ok) fail(result.error || `HTTP ${response.status}`);
console.log(`发布成功：${result.url}`);
