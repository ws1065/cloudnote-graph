---
title: 欢迎来到我的知识花园
date: 2026-08-14
tags:
  - 开始
  - 知识管理
category: 知识管理
keywords: [个人知识库, Markdown 博客, 知识图谱, Agent 发布]
description: 这是一个不需要重新构建、可以由 Agent 直接发布 Markdown 的个人站点。
related:
  - 发布指南
---

这里的每一篇文章都是一个知识节点。你可以使用标准 Markdown，也可以通过 `[[发布指南]]` 这样的双向链接建立文章关系。

## 它如何工作

1. Agent 调用带密钥的发布接口。
2. 服务端将 Markdown 原子写入文章目录。
3. 页面请求时实时读取文章并生成列表、标签和关系图。

不再需要 `git clone`、`npm build`、`git commit` 或 `git push`。
