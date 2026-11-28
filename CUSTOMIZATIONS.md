# 主题二次定制与隔离说明（hugo-theme-cleanwhite）

本项目通过 Git Submodule 引入上游主题 [`themes/hugo-theme-cleanwhite/`](themes/hugo-theme-cleanwhite/)。
**所有自定义改动均严格隔离在仓库根目录（`layouts/`、`static/`、`hugo.toml`），未修改主题子模块内的任何文件。**

---

## 一、定制清单

| 文件路径 | 类型 | 对应上游文件 | 改动说明 |
| :--- | :--- | :--- | :--- |
| `layouts/_partials/post_list.html` | Hugo 局部模板覆写 | `themes/hugo-theme-cleanwhite/layouts/_partials/post_list.html` | 在首页/列表页每篇文章卡片标题上方渲染封面图（读取 `cover` 或 `image`），实现**上封面下标题摘要**布局。改动区域用 `<!-- [CUSTOM START] -->` 与 `<!-- [CUSTOM END] -->` 明确包裹。 |
| `layouts/_partials/nav.html` | Hugo 局部模板覆写 | `themes/hugo-theme-cleanwhite/layouts/_partials/nav.html` | 修正 `additional_menus` 对 `.html` 文件或外链的 URL 拼接，避免给 `/SUSTech-Exam-Killer.html` 强行追加 `/`。改动区域用 `<!-- [CUSTOM START] -->` 明确包裹。 |
| `layouts/_markup/render-image.html` | Hugo 图片渲染钩子覆写 | `themes/hugo-theme-cleanwhite/layouts/_markup/render-image.html` | 当 Markdown 图片地址以 `posts/` 开头时，自动拼接 `hugo.toml` 中的 `image_base_url`（当前指向 Cloudflare R2 桶 `blog-assets`），实现本地/CDN 一键切换，并默认开启 `loading="lazy"`。 |
| `static/js/custom-catalog.js` | 独立自定义脚本 | 无（通过 `hugo.toml` `custom_js` 注入） | 将博文目录（`.side-catalog`）包装为右侧边缘**鼠标悬停自动显隐**抽屉，无标题文章自动隐藏目录，并支持点击 `CATALOG` 固定/取消固定。 |
| `static/css/custom-overrides.css` | 独立自定义样式 | 无（通过 `hugo.toml` `custom_css` 注入） | 定义首页封面卡片样式（16:9 圆角封面 + 悬停微缩放）以及右侧悬停目录抽屉样式（兼容亮/暗黑模式）。 |
| `hugo.toml` | 站点配置 | 参考 `themes/hugo-theme-cleanwhite/exampleSite/hugo.toml` | 站点标题、Giscus 评论、导航菜单、`custom_css` / `custom_js`、`image_base_url` 图床前缀及 `/post/**` 默认 `layout = "post"` 的 `[[cascade]]` 兜底规则。 |
| `archetypes/post.md` | 新文章模板 | 参考 `themes/hugo-theme-cleanwhite/archetypes/post.md` | 执行 `hugo new post/xxx.md` 时自动生成包含 `layout: "post"`、标题、标签、封面等完整元信息的 Front Matter。 |

---

## 二、日常写文章规范与 R2 图床切换

### 1. Front Matter 规范

在 `content/post/` 下新建 `.md` 文章时（或运行 `hugo new post/你的文章名.md`），Front Matter 支持以下字段（`hugo.toml` 的 `[[cascade]]` 已对 `/post/**` 默认套用 `layout = "post"` 与 `author = "ProGress"`）：

```yaml
---
layout: "post"                     # 确保命中博文详情模板（展示标题、Tags、时间与悬停目录）
title: "文章标题"
subtitle: "副标题（可选）"
date: 2026-11-28T18:00:00+08:00
author: "ProGress"
categories: ["分类名"]
tags: ["标签1", "标签2"]
image: "posts/xxx/cover.webp"      # 支持本地 img/...、R2 相对键 posts/... 或完整 URL
# cover: "posts/xxx/card.webp"     # 可选：如果希望首页卡片封面与详情页 Banner 不同，可单独指定 cover
# showtoc: false                   # 可选：关闭单篇文章的目录抽屉
description: "文章摘要（可选，不填则自动截取正文前段）"
---
```

### 2. R2 图床（`blog-assets`）与自定义域名切换

- 当前新迁入的博文图片已转为 WebP 并托管在独立 Cloudflare R2 存储桶 `blog-assets`（与看板素材桶 `gtedu-exam-assets` 完全隔离），正文只需写相对键 `![说明](posts/文章目录/图片.webp)`。
- 未来绑定个人自定义域名（如 `https://img.你的域名.com`）后，**只需修改 `hugo.toml` 中的 `image_base_url` 一行**即可全站切换，无需修改任何文章。

---

## 三、上游主题升级指南（无冲突流程）

当上游 `zhaohuabing/hugo-theme-cleanwhite` 发布新版本时，可按以下步骤安全更新：

1. 更新子模块到最新提交：
   ```bash
   git submodule update --remote themes/hugo-theme-cleanwhite
   ```
2. 仅检查两个被覆写的模板是否有上游重要变更：
   - 对比 `themes/hugo-theme-cleanwhite/layouts/_partials/post_list.html` 与根目录 `layouts/_partials/post_list.html`
   - 对比 `themes/hugo-theme-cleanwhite/layouts/_partials/nav.html` 与根目录 `layouts/_partials/nav.html`
   如有上游新增逻辑，仅合并上游差异并保留 `<!-- [CUSTOM START] --> ... <!-- [CUSTOM END] -->` 代码块即可。
3. `static/css/custom-overrides.css` 与 `static/js/custom-catalog.js` 为独立注入文件，通常无需改动。
4. 本地执行 `hugo server` 或 `hugo --minify` 验证渲染效果。
