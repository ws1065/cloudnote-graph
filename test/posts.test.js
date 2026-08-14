import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildGraph, loadPosts, mergePostMetadata, searchPosts, validatePostPath, writePost } from '../src/posts.js';

test('validates safe Markdown destinations', () => {
  assert.equal(validatePostPath('notes/hello.md'), 'notes/hello.md');
  assert.throws(() => validatePostPath('../secret.md'), /非法目录/);
  assert.throws(() => validatePostPath('note.txt'), /\.md/);
});

test('writes, loads, renders, and links posts', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'knowledge-blog-'));
  await writePost(directory, 'first.md', '---\ntitle: 第一篇\ntags: [测试]\ncategory: 工程\nkeywords: [WebSocket]\n---\n链接到 [[第二篇]]。', 10000);
  await writePost(directory, 'second.md', '---\ntitle: 第二篇\ncategory: 工程\nkeywords: [WebSocket]\n---\n<script>alert(1)</script>安全内容', 10000);

  const posts = await loadPosts(directory);
  const graph = buildGraph(posts);
  assert.equal(posts.length, 2);
  assert.equal(graph.links.length, 4);
  const articleLink = graph.links.find((link) => !link.source.includes(':') && !link.target.includes(':'));
  assert.ok(articleLink.weight > 5);
  assert.ok(graph.nodes.some((node) => node.type === 'category'));
  assert.ok(graph.nodes.some((node) => node.type === 'tag'));
  assert.equal(searchPosts(posts, 'WebSocket').length, 2);
  assert.doesNotMatch(posts.find((post) => post.title === '第二篇').html, /<script>/);
  await fs.rm(directory, { recursive: true, force: true });
});

test('merges agent metadata into frontmatter', () => {
  const content = mergePostMetadata('# 正文', {
    title: '自动整理文章',
    category: '人工智能',
    tags: ['Agent', '知识库'],
    keywords: ['大模型发布', 'Markdown'],
    related: ['发布指南']
  });
  assert.match(content, /category: 人工智能/);
  assert.match(content, /大模型发布/);
  assert.match(content, /发布指南/);
});
