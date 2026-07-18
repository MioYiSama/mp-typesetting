# 公众号 Markdown 排版

基于 Astro SSG 和 Milkdown 的微信公众号 Markdown 排版工具。左侧编辑 Markdown，右侧实时预览公众号内联样式；内容不会上传到服务器。

## 功能

- Milkdown 所见即所得 Markdown 编辑器，默认载入 `examples/minimal.md`
- Ctrl/Cmd+V 粘贴 Markdown 时自动解析标题、段落、加粗和斜体
- Ctrl/Cmd+V 粘贴 PNG、JPEG、GIF、WebP 图片并转换为 Base64
- 单张图片最大 `5 MiB`；不支持的格式或超限图片会拒绝整个粘贴批次
- 四套完整模板：红色政务风、校园清新风、科技蓝、简约杂志风
- 双栏实时预览；窄屏自动堆叠
- 复制 `text/html` 和 `text/plain` 到剪贴板，可直接粘贴到公众号编辑器
- 所有用户内容经过转义；远程图片、链接、列表、代码、表格、原始 HTML 等按纯文本显示，不生成外部资源或脚本

## 快速开始

环境要求：

- Node.js `>=22.12.0`
- pnpm `11.14.0`
- Vite+ CLI `vp`

安装依赖：

```sh
vp install
```

启动开发服务器：

```sh
vp exec astro dev --background --port 4321
vp exec astro dev status
```

打开 <http://localhost:4321/>。开发服务器管理命令：

```sh
vp exec astro dev logs
vp exec astro dev stop
```

## 常用命令

所有命令均从仓库根目录运行。

| 命令                                         | 用途                                |
| :------------------------------------------- | :---------------------------------- |
| `vp install`                                 | 安装或同步依赖                      |
| `vp check`                                   | 格式检查、Oxlint 和 TypeScript 检查 |
| `vp test`                                    | 运行 `src/**/*.test.ts` 行为测试    |
| `vp run build`                               | 执行 Astro 静态构建，输出到 `dist/` |
| `vp exec astro dev --background --port 4321` | 在后台启动本地开发服务器            |
| `vp exec astro dev status`                   | 查看后台开发服务器状态              |
| `vp exec astro dev logs`                     | 查看后台开发服务器日志              |
| `vp exec astro dev stop`                     | 停止后台开发服务器                  |

## Markdown 与图片策略

渲染器支持 `h1`、`h2`、`h3`、段落、加粗、斜体和经过校验的 Data URL 图片。第一个 `h1` 后、下一个标题前的第一个段落会使用摘要样式。

以下内容不会生成对应 HTML 元素，而是以转义后的原始 Markdown 显示：

- `h4`–`h6`
- 链接、列表、引用
- 代码块和行内代码
- 表格、分隔线
- 原始 HTML
- 相对路径或远程图片
- 未知 Markdown token

图片仅接受以下 MIME 类型，且每张不超过 `5 MiB`：

```text
image/png
image/jpeg
image/gif
image/webp
```

图片只在生成的 HTML 中保留 Base64 `src`；纯文本剪贴板内容使用 `[图片：文件名]`，不会包含 Base64 数据。

## 模板

| ID                 | 名称       |
| :----------------- | :--------- |
| `red-government`   | 红色政务风 |
| `campus-fresh`     | 校园清新风 |
| `tech-blue`        | 科技蓝     |
| `minimal-magazine` | 简约杂志风 |

模板文件位于 `src/templates/`，通过 `import.meta.glob()` 按需加载。每套模板包含 root、title、summary、标题、段落、强调文本和图片的完整内联样式。

## 项目结构

```text
/
├── examples/
│   ├── minimal.md
│   └── zhijiao.md
├── src/
│   ├── lib/
│   │   ├── clipboard.ts
│   │   ├── image-upload.ts
│   │   └── render-wechat.ts
│   ├── pages/
│   │   └── index.astro
│   ├── scripts/
│   │   └── app.ts
│   └── templates/
│       ├── catalog.ts
│       ├── types.ts
│       └── *.template.ts
├── astro.config.mjs
├── vite.config.ts
└── package.json
```

## 构建与部署

`astro.config.mjs` 使用 `output: "static"`。生产构建只生成 `dist/index.html` 和客户端资源，不包含 SSR 服务器或后端接口。

富文本剪贴板需要 HTTPS 或 `localhost`，并且必须由用户点击复制按钮触发。真实微信公众号编辑器的最终清洗规则属于外部行为，当前仓库未提供登录凭据进行接收端验证。

相关文档：

- [Astro 文档](https://docs.astro.build/)
- [Vite+ 文档](https://viteplus.dev/guide/)
