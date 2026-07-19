# 模板编写指南

本文说明如何新增公众号排版模板。模板只能编排 Markdown 已有的内容，不负责注入作者、日期、封面或其他固定文案。

## 1. 数据流

应用只有一个 Markdown 编辑器。数据流如下：

```text
编辑器 Markdown
  -> unified + remark-parse + remark-gfm + remark-directive + remark-math
  -> 收集链接定义、解析安全链接/图片/原始 HTML/公式
  -> 按 H1、摘要段落、H2 分区
  -> 用模板 styles 渲染内容槽
  -> 解析受控 directive、图片说明与布局装饰
  -> 同一份 { html, text } 同时用于预览和富文本复制
```

`src/templates/registry.ts` 是模板注册的唯一目录。每个 loader 使用动态 `import()`，模板定义不会进入首屏 bundle。新增模板只需要：

1. 新建一个 `src/templates/<unique-kebab-case>.template.ts` 定义文件。
2. 在 `templateRegistry` 添加一条 `{ id, name, load }` 注册记录。

不需要编辑 `types.ts`、`catalog.ts`、渲染器或 UI。`TemplateId` 会从 registry 自动推导，`templateOptions` 也从 registry 自动派生。

## 2. Markdown 语义分区

渲染器先取出完整 MDAST 根节点，再按以下规则建立 `article` 和重复的 `section` 数据：

- 首个 H1（`#`）从原序列取出，绑定 `article.title`。
- 从该 H1 之后开始扫描，直到下一个任意层级标题。期间遇到的首个段落绑定 `article.summary`，并从正文序列取出。
- H1 与摘要之间的引用、列表、代码等非段落块不会被丢弃；它们留在剩余序列中，通常进入 `article.intro`。
- 删除首个 H1、摘要段落和 definition 节点后，剩余内容中的每个 H2 开启一个 `section`。
- 每个 H2 之后、下一个 H2 之前的所有块都属于该节 `body`，包括 H1、H3–H6、段落、列表、引用、代码、表格、图片和公式；只有首个 H1 会被提取为文章标题。
- 首个 H2 之前的剩余块进入 `article.intro`。
- 没有 H1 时，`title` 和 `summary` 都为空；没有 H2 时，所有剩余块都进入 `intro`。
- H1 后在下一个标题前没有段落时，`summary` 为空；例如 H1 后立即出现引用和 H3，引用、H3 及其正文不会被误当摘要。
- definition / footnote definition 用于解析引用链接但不产生可见块。只有 definition 的输入以及纯空白输入最后都是 `{ html: "", text: "" }`。

因此，作者只需继续写 Markdown；切换模板不会改写 Markdown，只会重新分区并套用另一棵布局树。

## 3. 内容样式槽位

`StyleSlot` 是 Markdown 元素到渲染 HTML 标签的固定映射。以下是全部 23 个槽位；名称必须完全匹配：

| `StyleSlot`         | Markdown 元素                | 输出 HTML                            |
| :------------------ | :--------------------------- | :----------------------------------- |
| `title`             | 首个 H1                      | `h1`                                 |
| `summary`           | 提取出的摘要段落             | `p`                                  |
| `sectionHeading`    | H2                           | `h2`                                 |
| `subsectionHeading` | H3                           | `h3`                                 |
| `minorHeading`      | H4、H5、H6                   | `h4`、`h5`、`h6`                     |
| `paragraph`         | 普通段落及所有非摘要段落     | `p`                                  |
| `blockquote`        | 引用块                       | `blockquote`                         |
| `list`              | 无序/有序列表                | `ul`、`ol`                           |
| `listItem`          | 列表项                       | `li`                                 |
| `strong`            | 加粗、任务复选标记           | `strong`、`span`                     |
| `emphasis`          | 斜体                         | `em`                                 |
| `del`               | 删除线                       | `del`                                |
| `link`              | 安全链接                     | `a`                                  |
| `code`              | 行内代码                     | `code`                               |
| `codeBlock`         | 围栏代码块                   | `pre`                                |
| `table`             | 表格                         | `table`                              |
| `tableHeader`       | 表头单元格                   | `th`                                 |
| `tableCell`         | 普通单元格                   | `td`                                 |
| `hr`                | 分隔线                       | `hr`                                 |
| `image`             | 安全图片                     | `img`                                |
| `imageCaption`      | 有 alt 的图片说明            | `span`                               |
| `formula`           | 行内/独立公式                | `span`、`section`（公式 SVG 在其中） |
| `callout`           | `:::note`、`:::tip` 等提示块 | `section`                            |

`summary` 只由分区结果显式使用；普通 `p` 始终使用 `paragraph`。模板不能通过修改样式槽位来改变 Markdown 的语义映射。

## 4. 布局槽位与完整性

`TemplateDefinition.layout` 有两棵布局树：

- `article` 必须各包含一次 `title`、`summary`、`intro`、`sections`。
- `section` 必须各包含一次 `heading`、`body`。

这些槽位是完整的多重集，不是“至少包含”：缺失、重复或运行时出现 `unexpected` 等未知槽位都会在 `loadTemplate` 边界抛出：

```text
模板布局无效：<template-id> 的 article 必须各包含一次 title、summary、intro、sections 槽位。
模板布局无效：<template-id> 的 section 必须各包含一次 heading、body 槽位。
```

`article` 槽位含义：

| 槽位       | 内容                                                  |
| :--------- | :---------------------------------------------------- |
| `title`    | 首个 H1 的已渲染结果；没有 H1 时为空                  |
| `summary`  | H1 后下一个标题前的首个段落；没有符合条件的段落时为空 |
| `intro`    | 首个 H2 前剩余块的已渲染结果；没有时为空              |
| `sections` | 所有 H2 章节布局按原顺序连接的结果；没有 H2 时为空    |

`section` 槽位含义：

| 槽位      | 内容                           |
| :-------- | :----------------------------- |
| `heading` | 当前 H2 的已渲染结果           |
| `body`    | 当前 H2 到下一个 H2 前的所有块 |

## 5. `LayoutNode` 规则

布局树包含槽位、受控容器和两种装饰节点：

```ts
type LayoutNode<Slot extends string> =
  | { kind: "slot"; slot: Slot }
  | {
      kind: "container";
      tag: "section" | "div";
      style: InlineStyle;
      children: readonly LayoutNode<Slot>[];
    }
  | {
      kind: "decoration";
      tag: "svg";
      attributes: Record<string, string>;
      innerHTML: string;
    }
  | { kind: "image-decoration"; src: string; style: InlineStyle };
```

- `slot` 原样取出已经转义且已经应用内容样式的渲染结果。
- `container` 按 `children` 顺序递归渲染，HTML 子节点无间隔拼接。
- 纯文本只保留非空子文本，并用 `"\n\n"` 拼接；HTML 与 `text` 都遵循布局树顺序。
- 如果容器的所有非装饰子节点 HTML 都为空，整个容器被裁剪；装饰节点不会让空页头、空 intro 卡片或空 body 容器单独出现。
- `decoration` 只接受 `svg`。外层属性、`path` / `circle` / `rect` 等图形元素和属性均由渲染器白名单校验；事件属性、脚本、外链、文本节点和任意 HTML 都会被丢弃。
- `image-decoration` 只接受安全的模板内置 Data URL 图片，并复用图片样式白名单；它不读取 Markdown 的 URL。
- 只有 `section` 和 `div` 是合法容器标签。布局没有回调、任意 HTML 或任意组件入口。
- 容器本身没有文案；所有可见文案必须来自槽位或用户 Markdown。不要在容器或 SVG 中写固定标题、占位文字或模板品牌文案。
- 同一个槽位不能重复来“复用内容”。校验器会拒绝重复槽位；需要视觉组合时，使用多个嵌套容器包住一次槽位。

允许使用 `style="..."` 的内联样式，但不得在定义或布局中引入 `class`、`id`、`<style>` block、任意 HTML 或未经过渲染器安全流程的内容。

## 6. CSS 白名单

`src/templates/types.ts` 是 CSS 属性的唯一事实来源。当前 `AllowedCssProperty` 的全部 37 项如下：

```text
align-items
background-color
background-image
background-position
background-size
border
border-bottom
border-top
border-collapse
border-left
border-radius
box-sizing
color
display
flex-direction
flex-wrap
font-family
font-size
font-style
font-weight
gap
height
justify-content
letter-spacing
line-height
margin
max-width
overflow-x
padding
text-align
text-decoration
text-decoration-thickness
text-indent
vertical-align
white-space
width
word-break
```

模板只能使用这些键。渲染器会拒绝控制字符、`< > ; { }` 和 `javascript:`、`url(...)`、`expression(...)` 等危险值，并转义保留的属性值。`background-image` 只接受 `linear-gradient(...)` 或指向 Data URL SVG 的 `url(...)`。需要视觉效果但不在列表中的属性不能通过任意字符串、原始 HTML 或 `<style>` 绕过过滤。

## 7. 可复制的完整模板骨架

下面的文件可以直接复制。所有样式槽位都已列出；不需要特殊视觉效果的槽位可以保留 `{}`。只需替换样式值和布局样式：

```ts
import type { TemplateDefinition } from "./types";

const exampleDefinition = {
  styles: {
    title: {},
    summary: {},
    sectionHeading: {},
    subsectionHeading: {},
    minorHeading: {},
    paragraph: {},
    blockquote: {},
    list: {},
    listItem: {},
    strong: {},
    emphasis: {},
    del: {},
    link: {},
    code: {},
    codeBlock: {},
    table: {},
    tableHeader: {},
    tableCell: {},
    hr: {},
    image: {},
    imageCaption: {},
    formula: {},
    callout: {},
  },
  layout: {
    article: {
      kind: "container",
      tag: "section",
      style: {},
      children: [
        { kind: "slot", slot: "title" },
        { kind: "slot", slot: "summary" },
        { kind: "slot", slot: "intro" },
        { kind: "slot", slot: "sections" },
      ],
    },
    section: {
      kind: "container",
      tag: "section",
      style: {},
      children: [
        { kind: "slot", slot: "heading" },
        { kind: "slot", slot: "body" },
      ],
    },
  },
} satisfies TemplateDefinition;

export default exampleDefinition;
```

将它注册到 `src/templates/registry.ts`：

```ts
{
  id: "example-layout",
  name: "示例布局",
  load: () => import("./example-layout.template").then((module) => module.default),
},
```

`id` 必须是唯一的 kebab-case 字符串。不要在 `types.ts` 手写联合类型，不要在 `catalog.ts` 增加路径映射，也不要在 renderer 或 UI 增加分支。

## 8. 构建器、主题和内容增强

### 类型化布局构建器

`src/templates/layout.ts` 提供 `slot`、`container`、`articleSlot`、`sectionSlot`、`articleContainer`、`sectionContainer`、`decoration` 和 `imageDecoration`。它们只接受对应布局槽位和 `section` / `div` 标签，避免手写树时把 article 槽位放进 section 树：

```ts
import { articleContainer, articleSlot, sectionContainer, sectionSlot } from "./layout";

const article = articleContainer(
  { padding: "16px", "background-color": "#FFFFFF" },
  [articleSlot("title"), articleSlot("summary"), articleSlot("intro"), articleSlot("sections")],
  "section",
);
const section = sectionContainer({}, [sectionSlot("heading"), sectionSlot("body")], "section");
```

### 受限主题变量

`TemplateDefinition.theme` 可声明 `primary`、`secondary`、`background`、`surface`、`text`、`accent` 六个字符串变量。`styles` 既可以直接给出样式表，也可以写成 `(theme) => styles`；渲染器会在入口处解析一次，旧模板仍可使用对象形式：

```ts
import type { TemplateStyleMap, TemplateTheme } from "./types";

const theme: TemplateTheme = {
  primary: "#307D53",
  secondary: "#81C798",
  background: "#F3FAF5",
  surface: "#FFFFFF",
  text: "#4A4A4A",
  accent: "#B7E7B2",
};

const styles = (theme: TemplateTheme): TemplateStyleMap => ({
  title: { color: theme.primary },
  summary: {},
  sectionHeading: {},
  subsectionHeading: {},
  minorHeading: {},
  paragraph: { color: theme.text },
  blockquote: {},
  list: {},
  listItem: {},
  strong: {},
  emphasis: {},
  del: {},
  link: {},
  code: {},
  codeBlock: {},
  table: {},
  tableHeader: {},
  tableCell: {},
  hr: {},
  image: {},
  imageCaption: {},
  formula: {},
  callout: {},
});
```

将 `theme` 和 `styles` 放进第 7 节的完整 `TemplateDefinition`；`styles` 也可以直接写成 `(theme) => ({ ... })`。主题只提供固定的六个字符串变量，不接受任意 CSS 或运行时回调。

### SVG 装饰和安全图片

装饰不能注入文案。`decoration` 的 `innerHTML` 只能由模板作者写入受限的 SVG 图形；不要使用 `<text>`、`<foreignObject>`、事件属性、外链或用户输入。`image-decoration` 只适合模板内置的安全 Data URL，不要把 Markdown 图片 URL 复制进模板。

### Directives 和图片说明

渲染器支持 `:::note`、`:::tip`、`:::info`、`:::warning`、`:::danger` 容器 directive。`:::tip[自定义标题]` 的标签会以 `strong` 样式显示，正文仍按普通 Markdown 渲染，外层使用 `callout` 槽位；未知 directive 不注入原始 HTML。

Markdown 图片的非空 `alt` 会同时作为 `imageCaption` 槽位的说明文字。`image` 槽位仍控制 `img`，说明文字使用独立的 `span`，复制时 HTML 与纯文本都保留说明语义。

## 9. 常见布局组合

### 页头包裹 title 和 summary

用一个 `section` 容器把 `title` 和 `summary` 作为同级 children 放进页头卡片。没有 title 或 summary 时，子节点为空，空页头会自动裁剪：

```ts
{
  kind: "container",
  tag: "section",
  style: { padding: "20px 16px", "background-color": "#FFFFFF" },
  children: [
    { kind: "slot", slot: "title" },
    { kind: "slot", slot: "summary" },
  ],
}
```

### 可省略的 intro 卡片

把 `intro` 放在只含它的卡片容器中。没有 H2 前内容时，`intro` 为空，卡片不会输出：

```ts
{
  kind: "container",
  tag: "section",
  style: { padding: "16px 16px 1px", "border-radius": "12px" },
  children: [{ kind: "slot", slot: "intro" }],
}
```

### 重复 section 卡片

`article.sections` 是已经按 H2 分区并按顺序连接的结果。每个 `section` 布局会被独立应用一次；外层卡片可以有边框、圆角和间距。

### section 内的 heading/body 分层

在 `layout.section` 中，用标题带容器包 `heading`，再用正文容器包 `body`。两个槽各放一次，渲染器会为每个 H2 创建同样的章节结构：

```ts
{
  kind: "container",
  tag: "section",
  style: { border: "1px solid #BBDEFB" },
  children: [
    {
      kind: "container",
      tag: "section",
      style: { padding: "12px 14px" },
      children: [{ kind: "slot", slot: "heading" }],
    },
    {
      kind: "container",
      tag: "section",
      style: { padding: "16px 16px 1px" },
      children: [{ kind: "slot", slot: "body" }],
    },
  ],
}
```

不要把 `heading` 或 `body` 写两次；重复内容不是复用机制，校验器会把它判为无效布局。需要不同视觉层级时，增加嵌套容器而不是复制槽位。

## 9. 验证清单

从仓库根目录执行：

```sh
vp check
vp test run src/templates/catalog.test.ts src/lib/render-wechat.test.ts
vp run build
```

还要在浏览器中：

1. 保持默认 `examples/minimal.md`，依次切换四个模板。
2. 确认内容文字及 H1/H2/H3 数量不变，预览结构随模板改变。
3. 确认预览使用 `style=`，且不含 `<style`、`class=` 或 `id=`。
4. 选择一个模板点击复制，读取 `text/html` 和 `text/plain`，确认复制内容包含页头、章节面板和默认正文。

## 10. 故障排查

- **出现“模板布局无效”**：检查 `article` 是否各有一次 `title`、`summary`、`intro`、`sections`，以及 `section` 是否各有一次 `heading`、`body`；递归嵌套也要计入槽位数量。
- **样式没有输出**：检查属性名是否在 `types.ts` 的 `AllowedCssProperty` 白名单中。不要改成任意 CSS 字符串。
- **模板没有出现在下拉框**：检查 `registry.ts` 是否添加了唯一 `id`、中文 `name` 和正确的动态 loader 路径；文件名必须和 `import()` 路径一致。
- **摘要样式没有出现**：确认 Markdown 有 H1，并且 H1 后到下一个标题前存在段落；H1 后的第一个标题会终止摘要扫描。
- **空卡片仍然出现**：确认容器是否真的只包含空槽；容器只在所有子节点 HTML 都为空时裁剪，任何可见子节点都会保留它。
