import type {
  BlockContent,
  Blockquote,
  Code,
  Content,
  Definition,
  Delete,
  Emphasis,
  Heading,
  Html,
  Image,
  ImageReference,
  InlineCode,
  Link,
  LinkReference,
  List,
  ListItem,
  Paragraph,
  PhrasingContent,
  Root,
  RootContent,
  Strong,
  Table,
  TableCell,
  TableRow,
  Text,
} from "mdast";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { ContainerDirective } from "mdast-util-directive";
import type { Math as MdastMath, InlineMath } from "mdast-util-math";
import remarkParse from "remark-parse";
import { unified } from "unified";

import { renderMathSvg, styleMathSvg } from "./math-svg";
import { resolveTemplateDefinition } from "../templates/resolve";
import type {
  InlineStyle,
  LayoutNode,
  ResolvedTemplateDefinition,
  StyleSlot,
  TemplateDefinition,
} from "../templates/types";

const ALLOWED_IMAGE_SOURCE = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/i;
const UNSAFE_CONTROL_CHARACTER = /\p{Cc}/u;
const ALLOWED_STYLE_PROPERTIES: readonly (keyof InlineStyle)[] = [
  "align-items",
  "background-color",
  "background-image",
  "background-position",
  "background-size",
  "border",
  "border-bottom",
  "border-top",
  "border-collapse",
  "border-left",
  "border-radius",
  "box-sizing",
  "color",
  "display",
  "flex-direction",
  "flex-wrap",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "gap",
  "height",
  "justify-content",
  "letter-spacing",
  "line-height",
  "margin",
  "max-width",
  "overflow-x",
  "padding",
  "text-align",
  "text-decoration",
  "text-decoration-thickness",
  "text-indent",
  "vertical-align",
  "white-space",
  "width",
  "word-break",
];
const RAW_TAG_PATTERN = /<!--[\s\S]*?-->|<\/?[A-Za-z][A-Za-z0-9:-]*(?:\s[^<>]*?)?\/?>/g;
const RAW_ATTRIBUTE_PATTERN =
  /([A-Za-z_:][A-Za-z0-9:._-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
const SAFE_RAW_TAGS: Record<string, true> = {
  a: true,
  article: true,
  b: true,
  blockquote: true,
  br: true,
  code: true,
  del: true,
  div: true,
  em: true,
  h1: true,
  h2: true,
  h3: true,
  h4: true,
  h5: true,
  h6: true,
  hr: true,
  i: true,
  img: true,
  li: true,
  mark: true,
  ol: true,
  p: true,
  pre: true,
  s: true,
  section: true,
  small: true,
  span: true,
  strong: true,
  sub: true,
  sup: true,
  table: true,
  tbody: true,
  td: true,
  tfoot: true,
  th: true,
  thead: true,
  tr: true,
  u: true,
};
const VOID_RAW_TAGS: Record<string, true> = { br: true, hr: true, img: true };

type RenderedContent = {
  html: string;
  text: string;
};

type AlignType = "left" | "right" | "center" | null | undefined;

type MathNode = {
  value: string;
  displayMode: boolean;
  source: string;
};

type DefinitionMap = Map<string, { url: string; title: string | null | undefined }>;

type ArticleSection = {
  heading: Heading;
  body: Content[];
};

type ArticleRegions = {
  title?: Heading;
  summary?: Paragraph;
  intro: Content[];
  sections: ArticleSection[];
};

const markdownParser = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkDirective)
  .use(remarkMath);

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return character;
    }
  });
}

function sourceToHtml(value: string): string {
  return escapeHtml(value).replace(/\r\n|\r|\n/g, "<br />");
}

function isSafeBackgroundImage(value: string): boolean {
  const normalized = value.trim();
  if (UNSAFE_CONTROL_CHARACTER.test(normalized)) {
    return false;
  }
  if (/^linear-gradient\(/i.test(normalized)) {
    return (
      normalized.endsWith(")") &&
      !/[<>;]/.test(normalized) &&
      !/url\s*\(|javascript:|expression\s*\(/i.test(normalized)
    );
  }
  return /^url\(\s*["']data:image\/svg\+xml(?:;base64)?,[A-Za-z0-9+/=%#.,_~:() -]+["']\s*\)$/i.test(
    normalized,
  );
}

function isSafeStyleValue(property: keyof InlineStyle, value: unknown): value is string {
  if (typeof value !== "string" || UNSAFE_CONTROL_CHARACTER.test(value)) {
    return false;
  }
  if (property === "background-image") {
    return isSafeBackgroundImage(value);
  }
  return !/[<>;{}]/.test(value) && !/(?:javascript:|url\s*\(|expression\s*\(|@import)/i.test(value);
}

export function styleToString(style: InlineStyle): string {
  return ALLOWED_STYLE_PROPERTIES.map((property) => {
    const value = style[property];
    return isSafeStyleValue(property, value) ? `${property}: ${value}` : "";
  })
    .filter(Boolean)
    .join("; ");
}

function styleAttribute(style: InlineStyle): string {
  return `style="${escapeHtml(styleToString(style))}"`;
}

function styledTag(
  tag: string,
  slot: StyleSlot,
  content: string,
  template: ResolvedTemplateDefinition,
): string {
  return `<${tag} ${styleAttribute(template.styles[slot])}>${content}</${tag}>`;
}

function isEscaped(value: string, index: number): boolean {
  let backslashCount = 0;
  for (let cursor = index - 1; cursor >= 0 && value[cursor] === "\\"; cursor -= 1) {
    backslashCount += 1;
  }
  return backslashCount % 2 === 1;
}

function findClosingDelimiter(source: string, start: number, delimiter: string): number {
  let index = source.indexOf(delimiter, start);
  while (index >= 0) {
    if (!isEscaped(source, index)) {
      return index;
    }
    index = source.indexOf(delimiter, index + delimiter.length);
  }
  return -1;
}

/**
 * remark-math only understands `$` / `$$`. Convert common TeX delimiters
 * `\(...\)` and `\[...\]` into dollar forms while leaving code alone.
 */
function normalizeTexDelimiters(markdown: string): string {
  let output = "";
  let index = 0;
  while (index < markdown.length) {
    const atLineStart = index === 0 || markdown[index - 1] === "\n";
    if (atLineStart) {
      const indentation = markdown.slice(index).match(/^(?: {4}|\t)/);
      if (indentation) {
        const lineEnd = markdown.indexOf("\n", index);
        const end = lineEnd < 0 ? markdown.length : lineEnd + 1;
        output += markdown.slice(index, end);
        index = end;
        continue;
      }
      const leadingSpaces = markdown.slice(index).match(/^ {0,3}/)?.[0].length ?? 0;
      const fenceStart = index + leadingSpaces;
      const fence = markdown.slice(fenceStart).match(/^(`{3,}|~{3,})/)?.[1];
      if (fence) {
        const closingPattern = new RegExp(`\\n {0,3}${fence[0]}{${fence.length},}[ \\t]*(?:\\n|$)`);
        const closingMatch = closingPattern.exec(markdown.slice(fenceStart + fence.length));
        if (!closingMatch) {
          output += markdown.slice(index);
          break;
        }
        const end = fenceStart + fence.length + closingMatch.index + closingMatch[0].length;
        output += markdown.slice(index, end);
        index = end;
        continue;
      }
    }

    if (markdown[index] === "`") {
      const codeDelimiter = markdown.slice(index).match(/^`+/)?.[0];
      if (codeDelimiter) {
        const closingIndex = markdown.indexOf(codeDelimiter, index + codeDelimiter.length);
        if (closingIndex >= 0) {
          const end = closingIndex + codeDelimiter.length;
          output += markdown.slice(index, end);
          index = end;
          continue;
        }
      }
    }

    if (markdown.startsWith("$$", index)) {
      const closingIndex = findClosingDelimiter(markdown, index + 2, "$$");
      if (closingIndex >= 0) {
        const end = closingIndex + 2;
        output += markdown.slice(index, end);
        index = end;
        continue;
      }
    }

    if (markdown[index] === "$" && markdown[index + 1] !== "$" && !isEscaped(markdown, index)) {
      const closingIndex = findClosingDelimiter(markdown, index + 1, "$");
      if (closingIndex >= 0) {
        const text = markdown.slice(index + 1, closingIndex);
        if (text.trim() && !/[\r\n]/.test(text)) {
          output += markdown.slice(index, closingIndex + 1);
          index = closingIndex + 1;
          continue;
        }
      }
    }

    if (markdown[index] === "<") {
      const tagEnd = markdown.indexOf(">", index + 1);
      if (tagEnd >= 0) {
        const end = tagEnd + 1;
        output += markdown.slice(index, end);
        index = end;
        continue;
      }
    }

    if (markdown.startsWith("\\[", index) && !isEscaped(markdown, index)) {
      const closingIndex = findClosingDelimiter(markdown, index + 2, "\\]");
      if (closingIndex >= 0) {
        const text = markdown.slice(index + 2, closingIndex);
        if (text.trim()) {
          output += `$$\n${text.trim()}\n$$`;
          index = closingIndex + 2;
          continue;
        }
      }
    }

    if (markdown.startsWith("\\(", index) && !isEscaped(markdown, index)) {
      const closingIndex = findClosingDelimiter(markdown, index + 2, "\\)");
      if (closingIndex >= 0) {
        const text = markdown.slice(index + 2, closingIndex);
        if (text.trim() && !/[\r\n]/.test(text)) {
          output += `$${text.trim()}$`;
          index = closingIndex + 2;
          continue;
        }
      }
    }

    output += markdown[index];
    index += 1;
  }
  return output;
}

function isAllowedImageSource(value: string, allowRelative = true): boolean {
  const source = value.trim();
  if (!source || source.includes("\\") || UNSAFE_CONTROL_CHARACTER.test(source)) {
    return false;
  }
  if (ALLOWED_IMAGE_SOURCE.test(source)) {
    return true;
  }
  if (/^https?:\/\//i.test(source) || source.startsWith("//")) {
    return true;
  }
  return allowRelative && !/^[A-Za-z][A-Za-z0-9+.-]*:/.test(source) && !source.startsWith("#");
}

function safeLinkHref(value: string): string | undefined {
  const href = value.trim();
  if (!href || href.includes("\\") || UNSAFE_CONTROL_CHARACTER.test(href)) {
    return undefined;
  }
  if (/^https?:\/\//i.test(href) || /^(?:mailto:|tel:)/i.test(href)) {
    return href;
  }
  if (href.startsWith("//")) {
    return `https:${href}`;
  }
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(href)) {
    return undefined;
  }
  return href;
}

function rawAttributeValue(tag: string, attributeName: string): string | undefined {
  const nameMatch = tag.match(/^<\/?[A-Za-z][A-Za-z0-9:-]*/);
  if (!nameMatch) {
    return undefined;
  }
  const attributes = tag
    .slice(nameMatch[0].length)
    .replace(/\/\s*>$/, "")
    .trim();
  RAW_ATTRIBUTE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = RAW_ATTRIBUTE_PATTERN.exec(attributes))) {
    if (match[1].toLowerCase() === attributeName.toLowerCase()) {
      return match[2] ?? match[3] ?? match[4] ?? "";
    }
  }
  return undefined;
}

function headingSlot(depth: number): StyleSlot {
  if (depth === 1) {
    return "title";
  }
  if (depth === 2) {
    return "sectionHeading";
  }
  if (depth === 3) {
    return "subsectionHeading";
  }
  return "minorHeading";
}

function collectDefinitions(nodes: readonly Content[], map: DefinitionMap): void {
  for (const node of nodes) {
    if (node.type === "definition") {
      const definition = node as Definition;
      map.set(definition.identifier.toLowerCase(), {
        url: definition.url,
        title: definition.title,
      });
      continue;
    }
    if ("children" in node && Array.isArray(node.children)) {
      collectDefinitions(node.children as Content[], map);
    }
  }
}

function renderImage(
  source: string,
  altText: string,
  template: ResolvedTemplateDefinition,
  raw: string,
  allowRelative = true,
): RenderedContent {
  if (!isAllowedImageSource(source, allowRelative)) {
    return { html: sourceToHtml(raw), text: raw };
  }
  const alt = altText.trim();
  const normalizedSource = source.trim().startsWith("//")
    ? `https:${source.trim()}`
    : source.trim();
  const imageHtml = `<img ${styleAttribute(template.styles.image)} src="${escapeHtml(
    normalizedSource,
  )}" alt="${escapeHtml(altText)}" />`;
  return {
    html: alt
      ? `<div>${imageHtml}${styledTag("span", "imageCaption", sourceToHtml(alt), template)}</div>`
      : imageHtml,
    text: alt ? `[图片：${altText}]` : "[图片]",
  };
}

function renderMath(node: MathNode, template: ResolvedTemplateDefinition): RenderedContent {
  const svg = renderMathSvg(
    node.value,
    node.displayMode,
    template.styles.formula.color ?? "#2B2B2B",
  );
  if (!svg) {
    return { html: sourceToHtml(node.source), text: node.source };
  }

  const style: InlineStyle = {
    ...template.styles.formula,
    height: "auto",
    "max-width": "100%",
    width: "auto",
  };
  if (node.displayMode) {
    style.display = "block";
    style.margin = "18px auto";
    style["text-align"] = "center";
  } else {
    style.display = "inline-block";
    style["font-size"] = "1em";
    style["text-indent"] = "0";
    style.height = "1em";
    style["vertical-align"] = "-0.05em";
    style.margin = "0 0.15em";
  }

  const tag = node.displayMode ? "section" : "span";
  return {
    html: `<${tag} ${styleAttribute(style)}>${styleMathSvg(svg, node.displayMode)}</${tag}>`,
    text: node.value,
  };
}

function renderPhrasingNodes(
  nodes: readonly PhrasingContent[],
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  let html = "";
  let text = "";
  for (const node of nodes) {
    const rendered = renderPhrasingNode(node, template, definitions);
    html += rendered.html;
    text += rendered.text;
  }
  return { html, text };
}

function imageMarkdown(alt: string, url: string, title?: string | null): string {
  const titlePart = title ? ` "${title}"` : "";
  return `![${alt}](${url}${titlePart})`;
}

function renderPhrasingNode(
  node: PhrasingContent,
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  switch (node.type) {
    case "text": {
      const textNode = node as Text;
      return { html: sourceToHtml(textNode.value), text: textNode.value };
    }
    case "break":
      return { html: "<br />", text: "\n" };
    case "strong": {
      const strongNode = node as Strong;
      const content = renderPhrasingNodes(strongNode.children, template, definitions);
      return {
        html: styledTag("strong", "strong", content.html, template),
        text: content.text,
      };
    }
    case "emphasis": {
      const emphasisNode = node as Emphasis;
      const content = renderPhrasingNodes(emphasisNode.children, template, definitions);
      return {
        html: styledTag("em", "emphasis", content.html, template),
        text: content.text,
      };
    }
    case "delete": {
      const deleteNode = node as Delete;
      const content = renderPhrasingNodes(deleteNode.children, template, definitions);
      return {
        html: styledTag("del", "del", content.html, template),
        text: content.text,
      };
    }
    case "inlineCode": {
      const codeNode = node as InlineCode;
      return {
        html: styledTag("code", "code", escapeHtml(codeNode.value), template),
        text: codeNode.value,
      };
    }
    case "link": {
      const linkNode = node as Link;
      const content = renderPhrasingNodes(linkNode.children, template, definitions);
      const href = safeLinkHref(linkNode.url);
      if (!href) {
        return content;
      }
      const title = linkNode.title ? ` title="${escapeHtml(linkNode.title)}"` : "";
      return {
        html: `<a ${styleAttribute(template.styles.link)} href="${escapeHtml(
          href,
        )}"${title}>${content.html}</a>`,
        text: content.text,
      };
    }
    case "linkReference": {
      const linkNode = node as LinkReference;
      const definition = definitions.get(linkNode.identifier.toLowerCase());
      const content = renderPhrasingNodes(linkNode.children, template, definitions);
      if (!definition) {
        return content;
      }
      const href = safeLinkHref(definition.url);
      if (!href) {
        return content;
      }
      const title = definition.title ? ` title="${escapeHtml(definition.title)}"` : "";
      return {
        html: `<a ${styleAttribute(template.styles.link)} href="${escapeHtml(
          href,
        )}"${title}>${content.html}</a>`,
        text: content.text,
      };
    }
    case "image": {
      const imageNode = node as Image;
      return renderImage(
        imageNode.url,
        imageNode.alt ?? "",
        template,
        imageMarkdown(imageNode.alt ?? "", imageNode.url, imageNode.title),
      );
    }
    case "imageReference": {
      const imageNode = node as ImageReference;
      const definition = definitions.get(imageNode.identifier.toLowerCase());
      const alt = imageNode.alt ?? "";
      if (!definition) {
        return { html: sourceToHtml(alt), text: alt };
      }
      return renderImage(
        definition.url,
        alt,
        template,
        imageMarkdown(alt, definition.url, definition.title),
      );
    }
    case "inlineMath": {
      const mathNode = node as InlineMath;
      return renderMath(
        {
          value: mathNode.value.trim(),
          displayMode: false,
          source: `$${mathNode.value}$`,
        },
        template,
      );
    }
    case "html":
      return renderRawHtml((node as Html).value, template);
    case "footnoteReference":
      return { html: "", text: "" };
    default:
      const fallbackNode: unknown = node;
      if (
        typeof fallbackNode === "object" &&
        fallbackNode !== null &&
        "value" in fallbackNode &&
        typeof fallbackNode.value === "string"
      ) {
        return { html: sourceToHtml(fallbackNode.value), text: fallbackNode.value };
      }
      if (
        typeof fallbackNode === "object" &&
        fallbackNode !== null &&
        "children" in fallbackNode &&
        Array.isArray(fallbackNode.children)
      ) {
        return renderPhrasingNodes(fallbackNode.children, template, definitions);
      }
      return { html: "", text: "" };
  }
}

function renderParagraph(
  node: Paragraph,
  slot: "summary" | "paragraph",
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  const content = renderPhrasingNodes(node.children, template, definitions);
  return {
    html: styledTag("p", slot, content.html, template),
    text: content.text,
  };
}

function renderHeading(
  node: Heading,
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  const content = renderPhrasingNodes(node.children, template, definitions);
  const tag = `h${Math.min(6, Math.max(1, node.depth))}`;
  return {
    html: styledTag(tag, headingSlot(node.depth), content.html, template),
    text: content.text,
  };
}

function renderCodeBlock(node: Code, template: ResolvedTemplateDefinition): RenderedContent {
  return {
    html: `<pre ${styleAttribute(template.styles.codeBlock)}><code ${styleAttribute(
      template.styles.code,
    )}>${escapeHtml(node.value)}</code></pre>`,
    text: node.value,
  };
}

function renderBlockquote(
  node: Blockquote,
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  const content = renderBlockNodes(node.children, template, definitions);
  return {
    html: styledTag("blockquote", "blockquote", content.html, template),
    text: content.text,
  };
}

const CALLOUT_DIRECTIVES = new Set(["note", "tip", "info", "warning", "danger"]);

function renderCallout(
  node: ContainerDirective,
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  if (!CALLOUT_DIRECTIVES.has(node.name.toLowerCase())) {
    return renderBlockNodes(node.children as BlockContent[], template, definitions);
  }

  const children = node.children as BlockContent[];
  const firstChild = children[0];
  const hasLabel =
    firstChild?.type === "paragraph" &&
    Boolean((firstChild.data as { directiveLabel?: boolean } | undefined)?.directiveLabel);
  const label = hasLabel
    ? renderPhrasingNodes((firstChild as Paragraph).children, template, definitions)
    : { html: "", text: "" };
  const content = renderBlockNodes(hasLabel ? children.slice(1) : children, template, definitions);
  return {
    html: `<section ${styleAttribute(template.styles.callout)}>${
      label.text ? `<div ${styleAttribute(template.styles.strong)}>${label.html}</div>` : ""
    }${content.html}</section>`,
    text: [label.text, content.text].filter(Boolean).join("\n\n"),
  };
}

function renderListItemContent(
  nodes: readonly BlockContent[],
  loose: boolean,
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  let html = "";
  const textBlocks: string[] = [];

  for (const node of nodes) {
    if (node.type === "paragraph" && !loose) {
      const content = renderPhrasingNodes(node.children, template, definitions);
      html += content.html;
      if (content.text) {
        textBlocks.push(content.text);
      }
      continue;
    }

    const rendered = renderBlockNode(node, template, definitions);
    html += rendered.html;
    if (rendered.text) {
      textBlocks.push(rendered.text);
    }
  }

  return { html, text: textBlocks.join("\n\n") };
}

function renderCheckbox(checked: boolean, template: ResolvedTemplateDefinition): RenderedContent {
  const marker = checked ? "☑" : "☐";
  return {
    html: `<span ${styleAttribute(template.styles.strong)}>${marker}</span> `,
    text: `${marker} `,
  };
}

function renderListItem(
  item: ListItem,
  loose: boolean,
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  const itemLoose = item.spread ?? loose;
  const content = renderListItemContent(
    item.children as BlockContent[],
    itemLoose,
    template,
    definitions,
  );
  if (item.checked === null || item.checked === undefined) {
    return {
      html: styledTag("li", "listItem", content.html, template),
      text: content.text,
    };
  }
  const checkbox = renderCheckbox(item.checked, template);
  return {
    html: styledTag("li", "listItem", checkbox.html + content.html, template),
    text: checkbox.text + content.text,
  };
}

function renderList(
  node: List,
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  const tag = node.ordered ? "ol" : "ul";
  const start =
    node.ordered && node.start !== null && node.start !== undefined && node.start !== 1
      ? ` start="${Math.max(0, Math.floor(node.start))}"`
      : "";
  const loose = Boolean(node.spread);
  const items = node.children.map((item) => renderListItem(item, loose, template, definitions));
  return {
    html: `<${tag} ${styleAttribute(template.styles.list)}${start}>${items
      .map((item) => item.html)
      .join("")}</${tag}>`,
    text: items.map((item) => item.text).join("\n"),
  };
}

function renderTableCell(
  cell: TableCell,
  tag: "th" | "td",
  align: AlignType,
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  const content = renderPhrasingNodes(cell.children, template, definitions);
  const style: InlineStyle = {
    ...(tag === "th" ? template.styles.tableHeader : template.styles.tableCell),
  };
  if (align) {
    style["text-align"] = align;
  }
  return {
    html: `<${tag} ${styleAttribute(style)}>${content.html}</${tag}>`,
    text: content.text,
  };
}

function renderTable(
  node: Table,
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  const align = node.align ?? [];
  const [headerRow, ...bodyRows] = node.children as TableRow[];
  const headerCells = (headerRow?.children ?? []).map((cell, index) =>
    renderTableCell(cell, "th", align[index], template, definitions),
  );
  const rows = bodyRows.map((row) =>
    row.children.map((cell, index) =>
      renderTableCell(cell, "td", align[index], template, definitions),
    ),
  );
  const headerText = headerCells.map((cell) => cell.text).join("\t");
  const rowText = rows.map((row) => row.map((cell) => cell.text).join("\t"));
  return {
    html: `<table ${styleAttribute(template.styles.table)}><thead><tr>${headerCells
      .map((cell) => cell.html)
      .join("")}</tr></thead>${
      rows.length
        ? `<tbody>${rows
            .map((row) => `<tr>${row.map((cell) => cell.html).join("")}</tr>`)
            .join("")}</tbody>`
        : ""
    }</table>`,
    text: [headerText, ...rowText].join("\n"),
  };
}

function renderRawTag(rawTag: string, template: ResolvedTemplateDefinition): RenderedContent {
  if (rawTag.startsWith("<!--")) {
    return { html: "", text: "" };
  }
  const tagMatch = rawTag.match(/^<\s*(\/?)\s*([A-Za-z][A-Za-z0-9:-]*)/);
  if (!tagMatch) {
    return { html: sourceToHtml(rawTag), text: rawTag };
  }
  const closing = Boolean(tagMatch[1]);
  const name = tagMatch[2].toLowerCase();
  if (SAFE_RAW_TAGS[name] !== true) {
    return { html: sourceToHtml(rawTag), text: rawTag };
  }
  if (closing) {
    if (VOID_RAW_TAGS[name] === true) {
      return { html: sourceToHtml(rawTag), text: rawTag };
    }
    return { html: `</${name}>`, text: "" };
  }

  if (name === "br") {
    return { html: "<br />", text: "\n" };
  }
  if (name === "hr") {
    return { html: `<hr ${styleAttribute(template.styles.hr)} />`, text: "---" };
  }
  if (name === "img") {
    const source = rawAttributeValue(rawTag, "src");
    const alt = rawAttributeValue(rawTag, "alt") ?? "";
    return source
      ? renderImage(source, alt, template, rawTag, false)
      : { html: sourceToHtml(rawTag), text: rawTag };
  }
  if (name === "a") {
    const href = rawAttributeValue(rawTag, "href");
    const safeHref = href ? safeLinkHref(href) : undefined;
    if (href && !safeHref) {
      return { html: sourceToHtml(rawTag), text: rawTag };
    }
    const title = rawAttributeValue(rawTag, "title");
    return {
      html: `<a ${styleAttribute(template.styles.link)}${
        safeHref ? ` href="${escapeHtml(safeHref)}"` : ""
      }${title ? ` title="${escapeHtml(title)}"` : ""}>`,
      text: "",
    };
  }

  const slotByTag: Partial<Record<string, StyleSlot>> = {
    blockquote: "blockquote",
    code: "code",
    del: "del",
    em: "emphasis",
    h1: "title",
    h2: "sectionHeading",
    h3: "subsectionHeading",
    h4: "minorHeading",
    h5: "minorHeading",
    h6: "minorHeading",
    li: "listItem",
    ol: "list",
    p: "paragraph",
    pre: "codeBlock",
    strong: "strong",
    table: "table",
    td: "tableCell",
    th: "tableHeader",
    ul: "list",
  };
  const slot = slotByTag[name];
  if (!slot) {
    return { html: `<${name}>`, text: "" };
  }
  const style: InlineStyle = { ...template.styles[slot] };
  if ((name === "td" || name === "th") && rawAttributeValue(rawTag, "align")) {
    const align = rawAttributeValue(rawTag, "align");
    if (align === "left" || align === "center" || align === "right") {
      style["text-align"] = align;
    }
  }
  const start =
    name === "ol" && /^\d+$/.test(rawAttributeValue(rawTag, "start") ?? "")
      ? ` start="${rawAttributeValue(rawTag, "start")}"`
      : "";
  return { html: `<${name} ${styleAttribute(style)}${start}>`, text: "" };
}

function renderRawHtml(raw: string, template: ResolvedTemplateDefinition): RenderedContent {
  let html = "";
  let text = "";
  let lastIndex = 0;
  RAW_TAG_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = RAW_TAG_PATTERN.exec(raw))) {
    const plainText = raw.slice(lastIndex, match.index);
    html += sourceToHtml(plainText);
    text += plainText;
    const tag = renderRawTag(match[0], template);
    html += tag.html;
    text += tag.text;
    lastIndex = match.index + match[0].length;
  }
  const remainder = raw.slice(lastIndex);
  return {
    html: html + sourceToHtml(remainder),
    text: text + remainder,
  };
}

function renderUnsupportedBlock(
  raw: string,
  template: ResolvedTemplateDefinition,
): RenderedContent {
  return {
    html: styledTag("p", "paragraph", sourceToHtml(raw), template),
    text: raw,
  };
}

function renderBlockNode(
  node: RootContent | BlockContent,
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  if ((node as { type?: string }).type === "containerDirective") {
    return renderCallout(node as unknown as ContainerDirective, template, definitions);
  }

  switch (node.type) {
    case "heading":
      return renderHeading(node as Heading, template, definitions);
    case "paragraph":
      return renderParagraph(node as Paragraph, "paragraph", template, definitions);
    case "blockquote":
      return renderBlockquote(node as Blockquote, template, definitions);
    case "list":
      return renderList(node as List, template, definitions);
    case "code":
      return renderCodeBlock(node as Code, template);
    case "table":
      return renderTable(node as Table, template, definitions);
    case "thematicBreak":
      return { html: `<hr ${styleAttribute(template.styles.hr)} />`, text: "---" };
    case "html":
      return renderRawHtml((node as Html).value, template);
    case "math": {
      const mathNode = node as MdastMath;
      return renderMath(
        {
          value: mathNode.value.trim(),
          displayMode: true,
          source: `$$\n${mathNode.value}\n$$`,
        },
        template,
      );
    }
    case "definition":
    case "footnoteDefinition":
    case "yaml":
      return { html: "", text: "" };
    default:
      if ("value" in node && typeof node.value === "string") {
        return renderUnsupportedBlock(node.value, template);
      }
      if ("children" in node && Array.isArray(node.children)) {
        return renderBlockNodes(node.children, template, definitions);
      }
      return { html: "", text: "" };
  }
}

function renderBlockNodes(
  nodes: readonly Content[],
  template: ResolvedTemplateDefinition,
  definitions: DefinitionMap,
): RenderedContent {
  const blocks: RenderedContent[] = [];
  for (const node of nodes) {
    if (node.type === "definition" || node.type === "footnoteDefinition") {
      continue;
    }
    const block = renderBlockNode(node, template, definitions);
    if (block.html || block.text) {
      blocks.push(block);
    }
  }
  return {
    html: blocks.map((block) => block.html).join(""),
    text: blocks.map((block) => block.text).join("\n\n"),
  };
}

function isDefinitionNode(node: Content): boolean {
  return node.type === "definition" || node.type === "footnoteDefinition";
}

function isHeadingNode(node: Content): node is Heading {
  return node.type === "heading";
}

function isParagraphNode(node: Content): node is Paragraph {
  return node.type === "paragraph";
}

function partitionArticle(nodes: readonly Content[]): ArticleRegions {
  const visibleNodes = nodes.filter((node) => !isDefinitionNode(node));
  let title: Heading | undefined;
  let titleIndex = -1;

  for (let index = 0; index < visibleNodes.length; index += 1) {
    const node = visibleNodes[index];
    if (isHeadingNode(node) && node.depth === 1) {
      title = node;
      titleIndex = index;
      break;
    }
  }

  let summary: Paragraph | undefined;
  let summaryIndex = -1;
  if (titleIndex >= 0) {
    for (let index = titleIndex + 1; index < visibleNodes.length; index += 1) {
      const node = visibleNodes[index];
      if (isHeadingNode(node)) {
        break;
      }
      if (isParagraphNode(node)) {
        summary = node;
        summaryIndex = index;
        break;
      }
    }
  }

  const remainingNodes = visibleNodes.filter(
    (_node, index) => index !== titleIndex && index !== summaryIndex,
  );
  const intro: Content[] = [];
  const sections: ArticleSection[] = [];
  let currentSection: ArticleSection | undefined;

  for (const node of remainingNodes) {
    if (isHeadingNode(node) && node.depth === 2) {
      currentSection = { heading: node, body: [] };
      sections.push(currentSection);
    } else if (currentSection) {
      currentSection.body.push(node);
    } else {
      intro.push(node);
    }
  }

  return { title, summary, intro, sections };
}

const SAFE_SVG_OUTER_ATTRIBUTES: Record<string, string> = {
  "aria-hidden": "aria-hidden",
  fill: "fill",
  height: "height",
  opacity: "opacity",
  stroke: "stroke",
  "stroke-linecap": "stroke-linecap",
  "stroke-linejoin": "stroke-linejoin",
  "stroke-width": "stroke-width",
  viewbox: "viewBox",
  width: "width",
  xmlns: "xmlns",
};
const SAFE_SVG_CHILD_ATTRIBUTES: Record<string, string> = {
  cx: "cx",
  cy: "cy",
  d: "d",
  fill: "fill",
  "fill-rule": "fill-rule",
  height: "height",
  opacity: "opacity",
  points: "points",
  r: "r",
  rx: "rx",
  ry: "ry",
  stroke: "stroke",
  "stroke-linecap": "stroke-linecap",
  "stroke-linejoin": "stroke-linejoin",
  "stroke-width": "stroke-width",
  transform: "transform",
  width: "width",
  x: "x",
  x1: "x1",
  x2: "x2",
  y: "y",
  y1: "y1",
  y2: "y2",
};
const SAFE_SVG_CHILD_TAGS: Record<string, true> = {
  circle: true,
  ellipse: true,
  line: true,
  path: true,
  polygon: true,
  polyline: true,
  rect: true,
};

function serializeSafeSvgAttributes(
  attributes: Record<string, string>,
  allowed: Record<string, string>,
): string | null {
  const seen = new Set<string>();
  const serialized: string[] = [];
  for (const [rawName, value] of Object.entries(attributes)) {
    const name = allowed[rawName.toLowerCase()];
    if (!name || seen.has(name) || typeof value !== "string") {
      return null;
    }
    if (
      UNSAFE_CONTROL_CHARACTER.test(value) ||
      /[<>]/.test(value) ||
      /(?:javascript:|url\s*\(|data:)/i.test(value)
    ) {
      return null;
    }
    seen.add(name);
    serialized.push(`${name}="${escapeHtml(value)}"`);
  }
  return serialized.join(" ");
}

function sanitizeSvgChildTag(rawTag: string): string | null {
  const tagMatch = rawTag.match(/^<\s*(\/?)\s*([A-Za-z][A-Za-z0-9:-]*)/);
  if (!tagMatch || tagMatch[1] || !SAFE_SVG_CHILD_TAGS[tagMatch[2].toLowerCase()]) {
    return null;
  }
  const tagName = tagMatch[2].toLowerCase();
  const remainder = rawTag.slice(tagMatch[0].length, -1);
  if (!/\/\s*$/.test(remainder)) {
    return null;
  }
  const attributeSource = remainder.replace(/\/\s*$/, "").trim();
  const attributes: Record<string, string> = {};
  RAW_ATTRIBUTE_PATTERN.lastIndex = 0;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = RAW_ATTRIBUTE_PATTERN.exec(attributeSource))) {
    if (attributeSource.slice(cursor, match.index).trim()) {
      return null;
    }
    if (Object.hasOwn(attributes, match[1])) {
      return null;
    }
    attributes[match[1]] = match[2] ?? match[3] ?? match[4] ?? "";
    cursor = match.index + match[0].length;
  }
  if (attributeSource.slice(cursor).trim()) {
    return null;
  }
  const serialized = serializeSafeSvgAttributes(attributes, SAFE_SVG_CHILD_ATTRIBUTES);
  if (serialized === null) {
    return null;
  }
  return `<${tagName}${serialized ? ` ${serialized}` : ""} />`;
}

function sanitizeSvgInnerHtml(innerHTML: string): string | null {
  if (UNSAFE_CONTROL_CHARACTER.test(innerHTML)) {
    return null;
  }
  let output = "";
  let lastIndex = 0;
  RAW_TAG_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = RAW_TAG_PATTERN.exec(innerHTML))) {
    if (innerHTML.slice(lastIndex, match.index).trim()) {
      return null;
    }
    const sanitizedTag = sanitizeSvgChildTag(match[0]);
    if (!sanitizedTag) {
      return null;
    }
    output += sanitizedTag;
    lastIndex = match.index + match[0].length;
  }
  if (innerHTML.slice(lastIndex).trim()) {
    return null;
  }
  return output;
}

function renderDecoration(
  node: Extract<LayoutNode<string>, { kind: "decoration" }>,
): RenderedContent {
  const attributes = serializeSafeSvgAttributes(node.attributes, SAFE_SVG_OUTER_ATTRIBUTES);
  const innerHTML = sanitizeSvgInnerHtml(node.innerHTML);
  if (attributes === null || innerHTML === null) {
    return { html: "", text: "" };
  }
  return {
    html: `<svg${attributes ? ` ${attributes}` : ""}>${innerHTML}</svg>`,
    text: "",
  };
}

function renderImageDecoration(
  node: Extract<LayoutNode<string>, { kind: "image-decoration" }>,
): RenderedContent {
  if (typeof node.src !== "string") {
    return { html: "", text: "" };
  }
  const source = node.src.trim();
  if (!ALLOWED_IMAGE_SOURCE.test(source)) {
    return { html: "", text: "" };
  }
  return {
    html: `<img ${styleAttribute(node.style)} src="${escapeHtml(source)}" alt="" />`,
    text: "",
  };
}

function renderLayoutNode<Slot extends string>(
  node: LayoutNode<Slot>,
  slots: Record<Slot, RenderedContent>,
): RenderedContent {
  if (node.kind === "slot") {
    return slots[node.slot];
  }
  if (node.kind === "decoration") {
    return renderDecoration(node);
  }
  if (node.kind === "image-decoration") {
    return renderImageDecoration(node);
  }

  const children = node.children.map((child) => renderLayoutNode(child, slots));
  const text = children
    .map((child) => child.text)
    .filter((value) => value.length > 0)
    .join("\n\n");
  const hasVisibleContent = node.children.some(
    (child, index) =>
      child.kind !== "decoration" &&
      child.kind !== "image-decoration" &&
      children[index].html.length > 0,
  );
  if (!hasVisibleContent) {
    return { html: "", text };
  }

  return {
    html: `<${node.tag} ${styleAttribute(node.style)}>${children
      .map((child) => child.html)
      .join("")}</${node.tag}>`,
    text,
  };
}

function parseMarkdown(markdown: string): Root {
  return markdownParser.parse(normalizeTexDelimiters(markdown)) as Root;
}

export function renderWechatHtml(
  markdown: string,
  template: TemplateDefinition,
): { html: string; text: string } {
  if (!markdown.trim()) {
    return { html: "", text: "" };
  }

  const resolvedTemplate = resolveTemplateDefinition(template);
  const tree = parseMarkdown(markdown);
  const definitions: DefinitionMap = new Map();
  collectDefinitions(tree.children, definitions);
  const regions = partitionArticle(tree.children);

  const title = regions.title
    ? renderHeading(regions.title, resolvedTemplate, definitions)
    : { html: "", text: "" };
  const summary = regions.summary
    ? renderParagraph(regions.summary, "summary", resolvedTemplate, definitions)
    : { html: "", text: "" };
  const intro = renderBlockNodes(regions.intro, resolvedTemplate, definitions);
  const sectionRenders = regions.sections.map(({ heading, body }) =>
    renderLayoutNode(resolvedTemplate.layout.section, {
      heading: renderHeading(heading, resolvedTemplate, definitions),
      body: renderBlockNodes(body, resolvedTemplate, definitions),
    }),
  );
  const sections: RenderedContent = {
    html: sectionRenders.map((section) => section.html).join(""),
    text: sectionRenders.map((section) => section.text).join("\n\n"),
  };

  return renderLayoutNode(resolvedTemplate.layout.article, {
    title,
    summary,
    intro,
    sections,
  });
}
