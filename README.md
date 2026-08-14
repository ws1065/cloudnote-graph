# 云笺智图（Agent Knowledge Blog）

一个无需重新构建的个人知识博客。Agent 在发布前自动选择分类、提取标签与关键词、关联已有文章；服务端提供全文搜索、加权知识图谱和 Markdown 原文下载。

## 本地启动

```bash
cp .env.example .env
# 修改 .env 中的 PUBLISH_TOKEN
npm install
npm start
```

打开 `http://localhost:3000`。Agent 使用说明位于 `http://localhost:3000/publish`。

## 发布文章

```bash
export BLOG_URL=http://localhost:3000
export BLOG_TOKEN='你的发布密钥'
npm run push -- \
  --file ./note.md \
  --path technology/note.md \
  --category 技术 \
  --tags "Agent,Markdown" \
  --keywords "发布接口,全文搜索" \
  --related "发布指南"
```

也可以直接调用接口：

```bash
curl -X POST "$BLOG_URL/api/posts?path=notes%2Fnote.md" \
  -H "Authorization: Bearer $BLOG_TOKEN" \
  -H "Content-Type: text/markdown" \
  --data-binary @note.md
```

文章支持 frontmatter：

```yaml
---
title: 文章标题
date: 2026-08-14
updated: 2026-08-14
tags: [知识管理, Agent]
category: 知识管理
keywords: [个人知识库, Markdown 发布, 全文搜索]
description: 一句话摘要
related: [另一篇文章]
draft: false
---
```

正文中的 `[[另一篇文章]]`、`related`、相同分类、共享标签和共享关键词都会形成加权知识图谱连接。每篇详情页可下载服务器保存的完整 Markdown。

## Agent 自动整理流程

Agent 先读取 `/api/context` 获取已有分类、标签、关键词和文章摘要，再生成 metadata 并调用 `/api/posts`。站点上的 `/publish` 提供 Skill 安装命令，`/agent-publish.md` 提供通用大模型说明。

## 大模型读取知识库

访问 `/knowledge` 查看使用说明。公开读取接口包括：

- `/llms.txt`：模型友好的站点说明与所有文章摘要。
- `/api/knowledge`：结构化知识节点索引。
- `/api/knowledge/search?q=关键词&limit=8`：标题、正文、分类、标签和关键词搜索。
- `/api/knowledge/nodes/:slug`：完整 Markdown、摘要和相关节点。
- `/api/knowledge/graph`：文章、分类、标签及加权关系。
- `/agent-knowledge.md`：通用 Agent 检索协议。

查询 Skill 位于 `skills/query-knowledge-blog`，发布 Skill 位于 `skills/publish-knowledge-blog`。

## Docker 部署

```bash
cp .env.example .env
printf '\nHOST_PORT=54000\n' >> .env
docker compose up -d --build
```

生产环境建议：

- 使用 `openssl rand -hex 24` 生成独立发布密钥，不要复用 SSH 密码。
- 使用云防火墙开放站点端口，SSH 的 `22` 端口只允许可信 IP。
- 有域名后通过 Caddy 或 Nginx 提供 HTTPS，再将 `SITE_URL` 改为正式地址。
- 定期备份 `data/posts`；所有文章均为普通 Markdown 文件。
