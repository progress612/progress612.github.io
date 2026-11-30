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

---

## 四、独立子站：相册页（`/gallery/` · `hugo-theme-gallery`）

相册功能通过独立嵌套 Hugo 子站 `gallery/` 实现，上游主题 [`themes/hugo-theme-gallery/`](themes/hugo-theme-gallery/)（`nicokaiser/hugo-theme-gallery`）以 Git Submodule 引入，**同样遵循主题源码零修改原则**。

### 1. 目录结构

| 路径 | 用途 |
| :--- | :--- |
| `gallery/hugo.toml` | 相册子站配置（`baseURL = "https://progress612.github.io/gallery/"`、`themesDir = "../themes"`、`image_base_url` 图床前缀、中文本地化、暗黑默认主题、返回博客菜单） |
| `gallery/layouts/partials/r2-url.html` | 独立工具模板：将 `gallery/...` 相对键拼接 `site.Params.image_base_url`（完整 URL 与 `/` 路径原样保留） |
| `gallery/layouts/partials/header.html` | 局部模板覆写（`[CUSTOM OVERRIDE]`）：在顶部导航右侧增加直达主博客的 `← 返回博客` 按钮 |
| `gallery/layouts/partials/get-gallery.html` | 局部模板覆写（`[CUSTOM OVERRIDE]`）：支持从 Front Matter `params.photos` 读取 R2 远程图片（并兼容本地 `.Resources`） |
| `gallery/layouts/partials/gallery.html` | 局部模板覆写（`[CUSTOM OVERRIDE]`）：支持渲染 `params.photos` 远程图片（Justified Layout + PhotoSwipe），并将本地分支已移除的 `.Exif` 迁移为 Hugo 0.155+ `.Meta` |
| `gallery/layouts/partials/opengraph.html` | 局部模板覆写（`[CUSTOM OVERRIDE]`）：支持使用 `params.photos` 封面图作为 `og:image` |
| `gallery/layouts/partials/featured.html` | 局部模板覆写（`[CUSTOM OVERRIDE]`）：支持置顶推荐 R2 相册 |
| `gallery/content/_index.md` | 相册首页（`/gallery/`）标题与简介配置 |
| `gallery/content/<相册名>/index.md` | 各相册元数据（通过 `params.photos` 引用 Cloudflare R2 `blog-assets` 桶 `gallery/` 目录下的 WebP 缩略图与大图，仓库内不存放原图） |

### 2. R2 图床与新增相册规范

- 相册图片统一转为 WebP（建议缩略图 `thumb` 长边 600px、灯箱大图 `full` 长边 1600px）并上传至 Cloudflare R2 存储桶 `blog-assets` 的 `gallery/<相册目录>/` 下，**不将图片二进制提交到 Git 仓库**。
- 与主站一致，绑定自定义域名后只需修改 `gallery/hugo.toml` 中的 `image_base_url` 一行即可全站切换。
- `gallery/content/<相册名>/index.md` 示例：
  ```yaml
  ---
  title: "相册标题"
  date: 2026-11-29
  description: "相册简介（支持 Markdown）"
  weight: 10
  # params:
  #   private: true   # 设为 true 可从公开列表与 RSS 中隐藏，仅通过直链访问
  params:
    photos:
      - src: gallery/my-album/01-full.webp
        thumb: gallery/my-album/01-thumb.webp
        title: "图片说明（灯箱中展示）"
        width: 1600
        height: 1200
        thumb_width: 600
        thumb_height: 450
        color: "#556677"
        cover: true   # 指定该图作为相册封面
  ---
  ```

### 3. 本地预览、CI 与全站构建

- **依赖说明**：`hugo-theme-gallery` 使用 Dart Sass 编译样式，GitHub Actions（`.github/workflows/deploy.yml` 与 `.github/workflows/test-deploy.yml`）已配置 `dart-sass-version: '1.108.2'`；Cloudflare Pages 通过 [scripts/build.sh](scripts/build.sh) 自动安装 Dart Sass 并联合构建主站与 `/gallery/`（自动适配 `progress-website.pages.dev` 与预览域名）。
- **单独预览相册子站**：`hugo server -s gallery`
- **全站联合构建**（与 `.github/workflows/deploy.yml` 一致）：
  ```bash
  hugo --minify
  cd gallery && hugo --minify -d ../public/gallery
  ```
- **升级上游相册主题**：
  ```bash
  git submodule update --remote themes/hugo-theme-gallery
  ```
  升级后对比 `gallery/layouts/partials/` 下被覆写的模板与上游差异并保留 `[CUSTOM START/END]` 块即可。
