---
title: 发布指南
date: 2026-08-14
tags: [开始, Agent]
category: 知识管理
keywords: [Markdown 发布, Agent Skill, 发布接口, 自动更新]
description: 使用一条命令把本地 Markdown 发布到站点。
related: [欢迎来到我的知识花园]
---

准备好站点地址、发布密钥、本地 Markdown 文件和远程保存位置后，运行：

```bash
npm run push -- --site https://blog.example.com --token "$TOKEN" --file ./note.md --path notes/note.md
```

再次推送相同的 `path` 会覆盖旧内容并立即更新页面。
