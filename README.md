# 公众号 Markdown 排版

基于 Astro SSG 和 Milkdown 的微信公众号 Markdown 排版工具。左侧编辑 Markdown，右侧实时预览公众号内联样式；内容不会上传到服务器。

## 功能

- Milkdown 所见即所得 Markdown 编辑器，启用 CommonMark、GFM、历史记录、拖拽光标、缩进和尾段插件，默认载入 `examples/minimal.md`
- Ctrl/Cmd+V 粘贴 Markdown 时自动解析标题、段落、加粗和斜体
- 支持标题、链接、列表、任务列表、引用、代码、表格、分隔线、删除线和安全的原始 HTML
- 支持 `$...$`、`\(...\)` 行内公式，以及 `$$...$$`、`\[...\]` 独立公式
- Ctrl/Cmd+V 粘贴 PNG、JPEG、GIF、WebP 图片并转换为 Base64
- 单张图片最大 `5 MiB`；不支持的格式或超限图片会拒绝整个粘贴批次
- 四套完整模板：红色政务风、校园清新风、科技蓝、简约杂志风
- 双栏实时预览；窄屏自动堆叠
- 复制 `text/html` 和 `text/plain` 到剪贴板，可直接粘贴到公众号编辑器
- 所有用户内容经过转义；链接和图片仅接受安全协议，原始 HTML 仅保留安全标签和属性，不生成脚本

## Milkdown 插件

编辑器启用以下插件：

| 插件       | 包名                          | 用途                         |
| :--------- | :---------------------------- | :--------------------------- |
| CommonMark | `@milkdown/preset-commonmark` | 标准 Markdown 语法支持       |
| GFM        | `@milkdown/preset-gfm`        | 表格、任务列表、删除线等扩展 |
| Block      | `@milkdown/plugin-block`      | 块级拖拽操作手柄             |
| Clipboard  | `@milkdown/plugin-clipboard`  | 增强剪贴板行为               |
| Cursor     | `@milkdown/plugin-cursor`     | 光标和拖放位置控制           |
| Diff       | `@milkdown/plugin-diff`       | 内容差异审阅和高亮           |
| History    | `@milkdown/plugin-history`    | 撤销与重做                   |
| Indent     | `@milkdown/plugin-indent`     | Tab 缩进控制                 |
| Listener   | `@milkdown/plugin-listener`   | 编辑器内容变更监听           |
| Slash      | `@milkdown/plugin-slash`      | `/` 命令菜单                 |
| Streaming  | `@milkdown/plugin-streaming`  | 流式 Markdown 输入           |
| Tooltip    | `@milkdown/plugin-tooltip`    | 选区格式浮动工具栏           |
| Trailing   | `@milkdown/plugin-trailing`   | 文末自动保持空段落           |
| Upload     | `@milkdown/plugin-upload`     | 文件拖拽和粘贴上传           |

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

渲染器支持 CommonMark 和 GFM 元素：`h1`–`h6`、段落、加粗、斜体、删除线、链接、无序/有序列表、任务列表、引用、行内代码、代码块、表格、分隔线、经过校验的图片，以及安全的原始 HTML。第一个 `h1` 后、下一个标题前的第一个段落会使用摘要样式。

数学公式使用 MathJax 转换为不依赖外部资源的内联 SVG，再写入 HTML，避免 MathML、外部 CSS 和脚本，适合直接粘贴到公众号编辑器：

```markdown
行内公式 $E = mc^2$，也可以写成 \(a^2 + b^2 = c^2\)。

$$
\frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
$$
```

行内公式不会跨行；不完整或无法安全转换的公式会保留为转义后的原始文本。纯文本剪贴板保留公式的 LaTeX 内容。

链接只接受 `http`、`https`、`mailto`、`tel` 和相对路径，其他协议会退化为普通文本。Markdown 图片支持经过校验的 Data URL、`http(s)` 远程地址和相对路径；粘贴图片仍只生成安全的 Base64 Data URL。

原始 HTML 只保留常见排版标签（例如 `strong`、`em`、`u`、`a`、`table`、`code`），所有事件处理器、脚本、样式属性和未知标签都会被转义。公式、链接、图片和 HTML 属性均不会直接执行用户输入。

粘贴图片仅接受以下 MIME 类型，且每张不超过 `5 MiB`：

```text
image/png
image/jpeg
image/gif
image/webp
```

图片只在生成的 HTML 中保留 `src`；纯文本剪贴板内容使用 `[图片：文件名]`，不会包含 Base64 数据。

## 模板

| ID                 | 名称       |
| :----------------- | :--------- |
| `red-government`   | 红色政务风 |
| `campus-fresh`     | 校园清新风 |
| `tech-blue`        | 科技蓝     |
| `minimal-magazine` | 简约杂志风 |

模板文件位于 `src/templates/`，通过 `import.meta.glob()` 按需加载。每套模板包含 root、标题、段落、强调、引用、列表、代码、表格、链接、图片和公式等元素的完整内联样式。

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
│   │   ├── math-svg.ts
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
