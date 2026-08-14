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
  console.error(`Publish failed: ${message}`);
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

if (!site) fail('provide --site or BLOG_URL');
if (!token) fail('provide --token or BLOG_TOKEN');
if (!file) fail('provide --file');
if (!remotePath) fail('provide --path');

let content;
try {
  content = await fs.readFile(file, 'utf8');
} catch (error) {
  fail(`cannot read ${file}: ${error.message}`);
}

let response;
try {
  response = await fetch(`${site}/api/posts`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ path: remotePath, content, metadata })
  });
} catch (error) {
  fail(`cannot reach site: ${error.message}`);
}

const result = await response.json().catch(() => ({}));
if (!response.ok) fail(result.error || `HTTP ${response.status}`);
console.log(`Published: ${result.url}`);
