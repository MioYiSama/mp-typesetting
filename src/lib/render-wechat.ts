import { Marked, type MarkedExtension, type Token, type Tokens } from "marked";
import { renderMathSvg, styleMathSvg } from "./math-svg";
import type { ArticleTemplate, InlineStyle, StyleSlot } from "../templates/types";

const ALLOWED_IMAGE_SOURCE = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/i;
const UNSAFE_CONTROL_CHARACTER = /\p{Cc}/u;
const ALLOWED_STYLE_PROPERTIES: readonly (keyof InlineStyle)[] = [
  "background-color",
  "border",
  "border-bottom",
  "border-top",
  "border-collapse",
  "border-left",
  "border-radius",
  "box-sizing",
  "color",
  "display",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "height",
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

type MathToken = Tokens.Generic & {
  type: "math_block" | "math_inline";
  text: string;
  displayMode: boolean;
  source?: string;
};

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

export function styleToString(style: InlineStyle): string {
  return ALLOWED_STYLE_PROPERTIES.filter((property) => style[property] !== undefined)
    .map((property) => `${property}: ${style[property]}`)
    .join("; ");
}

function styleAttribute(style: InlineStyle): string {
  return `style="${escapeHtml(styleToString(style))}"`;
}

function styledTag(
  tag: string,
  slot: StyleSlot,
  content: string,
  template: ArticleTemplate,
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

function mathToken(
  type: MathToken["type"],
  raw: string,
  text: string,
  displayMode: boolean,
  source?: string,
): MathToken {
  return { type, raw, text, displayMode, source };
}

function tokenizeDisplayMath(
  source: string,
  openingDelimiter: string,
  closingDelimiter: string,
): MathToken | undefined {
  const firstLineEnd = source.indexOf("\n");
  const firstLine = firstLineEnd >= 0 ? source.slice(0, firstLineEnd) : source;
  const leadingWhitespace = firstLine.length - firstLine.trimStart().length;
  if (leadingWhitespace > 3) {
    return undefined;
  }

  const line = firstLine.slice(leadingWhitespace);
  if (!line.startsWith(openingDelimiter)) {
    return undefined;
  }

  const remainder = line.slice(openingDelimiter.length);
  const sameLineClosingIndex = remainder.lastIndexOf(closingDelimiter);
  if (
    sameLineClosingIndex >= 0 &&
    remainder.slice(sameLineClosingIndex + closingDelimiter.length).trim() === ""
  ) {
    const text = remainder.slice(0, sameLineClosingIndex).trim();
    const rawEnd = firstLineEnd >= 0 ? firstLineEnd + 1 : firstLine.length;
    return mathToken("math_block", source.slice(0, rawEnd), text, true);
  }

  if (remainder.trim() !== "" || firstLineEnd < 0) {
    return undefined;
  }

  const contentStart = firstLineEnd + 1;
  let lineStart = contentStart;
  while (lineStart <= source.length) {
    const lineEnd = source.indexOf("\n", lineStart);
    const currentLine = source.slice(lineStart, lineEnd >= 0 ? lineEnd : source.length);
    if (currentLine.trim() === closingDelimiter) {
      const rawEnd = lineEnd >= 0 ? lineEnd + 1 : source.length;
      const text = source
        .slice(contentStart, lineStart)
        .replace(/\r?\n$/, "")
        .trim();
      return mathToken("math_block", source.slice(0, rawEnd), text, true);
    }
    if (lineEnd < 0) {
      break;
    }
    lineStart = lineEnd + 1;
  }

  return undefined;
}

function tokenizeInlineMath(
  source: string,
  openingDelimiter: string,
  closingDelimiter: string,
): MathToken | undefined {
  if (!source.startsWith(openingDelimiter)) {
    return undefined;
  }
  if (openingDelimiter === "$" && source.startsWith("$$")) {
    return undefined;
  }

  const closingIndex = findClosingDelimiter(source, openingDelimiter.length, closingDelimiter);
  if (closingIndex < 0) {
    return undefined;
  }
  if (closingDelimiter === "$" && source[closingIndex + 1] === "$") {
    return undefined;
  }

  const text = source.slice(openingDelimiter.length, closingIndex);
  if (!text.trim() || /[\r\n]/.test(text)) {
    return undefined;
  }

  return mathToken(
    "math_inline",
    source.slice(0, closingIndex + closingDelimiter.length),
    text.trim(),
    false,
  );
}

const INLINE_DOLLAR_MATH_MARKER = "\uE000";
const INLINE_PAREN_MATH_MARKER = "\uE002";
const MATH_PAYLOAD_END_MARKER = "\uE001";

function encodeMathPayload(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let encoded = "";
  for (const byte of bytes) {
    encoded += byte.toString(16).padStart(2, "0");
  }
  return encoded;
}

function decodeMathPayload(value: string): string | undefined {
  if (value.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(value)) {
    return undefined;
  }
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return new TextDecoder().decode(bytes);
}

function protectInlineMath(markdown: string): string {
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
    if (markdown.startsWith("\\[", index)) {
      const closingIndex = findClosingDelimiter(markdown, index + 2, "\\]");
      if (closingIndex >= 0) {
        const end = closingIndex + 2;
        output += markdown.slice(index, end);
        index = end;
        continue;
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

    if (markdown[index] === "$" && markdown[index + 1] !== "$" && !isEscaped(markdown, index)) {
      const closingIndex = findClosingDelimiter(markdown, index + 1, "$");
      if (closingIndex >= 0) {
        const text = markdown.slice(index + 1, closingIndex);
        if (text.trim() && !/[\r\n]/.test(text)) {
          output += INLINE_DOLLAR_MATH_MARKER + encodeMathPayload(text) + MATH_PAYLOAD_END_MARKER;
          index = closingIndex + 1;
          continue;
        }
      }
    }
    if (markdown.startsWith("\\(", index) && !isEscaped(markdown, index)) {
      const closingIndex = findClosingDelimiter(markdown, index + 2, "\\)");
      if (closingIndex >= 0) {
        const text = markdown.slice(index + 2, closingIndex);
        if (text.trim() && !/[\r\n]/.test(text)) {
          output += INLINE_PAREN_MATH_MARKER + encodeMathPayload(text) + MATH_PAYLOAD_END_MARKER;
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

function tokenizeProtectedInlineMath(source: string): MathToken | undefined {
  const marker = source[0];
  if (marker !== INLINE_DOLLAR_MATH_MARKER && marker !== INLINE_PAREN_MATH_MARKER) {
    return undefined;
  }
  const end = source.indexOf(MATH_PAYLOAD_END_MARKER, 1);
  if (end < 0) {
    return undefined;
  }
  const text = decodeMathPayload(source.slice(1, end));
  if (text === undefined || !text.trim()) {
    return undefined;
  }
  const opening = marker === INLINE_DOLLAR_MATH_MARKER ? "$" : "\\(";
  const closing = marker === INLINE_DOLLAR_MATH_MARKER ? "$" : "\\)";
  return mathToken(
    "math_inline",
    source.slice(0, end + 1),
    text.trim(),
    false,
    `${opening}${text}${closing}`,
  );
}

const mathExtension: MarkedExtension = {
  gfm: true,
  hooks: { preprocess: protectInlineMath },
  tokenizer: {
    inlineText(source) {
      const defaultMatch = this.rules.inline.text.exec(source);
      const markerIndex = source.search(/[\uE000\uE002]/);
      if (defaultMatch && markerIndex > 0 && markerIndex < defaultMatch[0].length) {
        const text = source.slice(0, markerIndex);
        return { type: "text", raw: text, text };
      }
      return false;
    },
  },
  extensions: [
    {
      name: "math_block",
      level: "block",
      tokenizer(source) {
        return tokenizeDisplayMath(source, "$$", "$$") ?? tokenizeDisplayMath(source, "\\[", "\\]");
      },
    },
    {
      name: "math_inline",
      level: "inline",
      tokenizer(source) {
        return (
          tokenizeProtectedInlineMath(source) ??
          tokenizeInlineMath(source, "$", "$") ??
          tokenizeInlineMath(source, "\\(", "\\)")
        );
      },
    },
  ],
};
const markedWithMath = new Marked(mathExtension);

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

function renderInlineTokens(tokens: readonly Token[], template: ArticleTemplate): RenderedContent {
  let html = "";
  let text = "";
  for (const token of tokens) {
    const rendered = renderInlineToken(token, template);
    html += rendered.html;
    text += rendered.text;
  }
  return { html, text };
}

function renderImage(
  source: string,
  altText: string,
  template: ArticleTemplate,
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
  return {
    html: `<img ${styleAttribute(template.styles.image)} src="${escapeHtml(
      normalizedSource,
    )}" alt="${escapeHtml(altText)}" />`,
    text: alt ? `[图片：${altText}]` : "[图片]",
  };
}

function renderMath(token: MathToken, template: ArticleTemplate): RenderedContent {
  const svg = renderMathSvg(
    token.text,
    token.displayMode,
    template.styles.formula.color ?? "#2B2B2B",
  );
  if (!svg) {
    const source = token.source ?? token.raw;
    return { html: sourceToHtml(source), text: source };
  }

  const style: InlineStyle = {
    ...template.styles.formula,
    height: "auto",
    "max-width": "100%",
    width: "auto",
  };
  if (token.displayMode) {
    style.display = "block";
    style.margin = "18px auto";
    style["text-align"] = "center";
  } else {
    style.display = "inline-block";
    style.height = "1.4em";
    style.margin = "0 0.15em";
  }

  const tag = token.displayMode ? "section" : "span";
  return {
    html: `<${tag} ${styleAttribute(style)}>${styleMathSvg(svg, token.displayMode)}</${tag}>`,
    text: token.text,
  };
}

function renderInlineToken(token: Token, template: ArticleTemplate): RenderedContent {
  switch (token.type) {
    case "text": {
      const textToken = token as Tokens.Text;
      if (textToken.tokens?.length) {
        return renderInlineTokens(textToken.tokens, template);
      }
      return { html: sourceToHtml(textToken.text), text: textToken.text };
    }
    case "escape": {
      const escapeToken = token as Tokens.Escape;
      return { html: sourceToHtml(escapeToken.text), text: escapeToken.text };
    }
    case "strong": {
      const strongToken = token as Tokens.Strong;
      const content = renderInlineTokens(strongToken.tokens, template);
      return {
        html: styledTag("strong", "strong", content.html, template),
        text: content.text,
      };
    }
    case "em": {
      const emphasisToken = token as Tokens.Em;
      const content = renderInlineTokens(emphasisToken.tokens, template);
      return {
        html: styledTag("em", "emphasis", content.html, template),
        text: content.text,
      };
    }
    case "del": {
      const delToken = token as Tokens.Del;
      const content = renderInlineTokens(delToken.tokens, template);
      return {
        html: styledTag("del", "del", content.html, template),
        text: content.text,
      };
    }
    case "codespan": {
      const codeToken = token as Tokens.Codespan;
      return {
        html: styledTag("code", "code", escapeHtml(codeToken.text), template),
        text: codeToken.text,
      };
    }
    case "link": {
      const linkToken = token as Tokens.Link;
      const content = renderInlineTokens(linkToken.tokens, template);
      const href = safeLinkHref(linkToken.href);
      if (!href) {
        return content;
      }
      const title = linkToken.title ? ` title="${escapeHtml(linkToken.title)}"` : "";
      return {
        html: `<a ${styleAttribute(template.styles.link)} href="${escapeHtml(
          href,
        )}"${title}>${content.html}</a>`,
        text: content.text,
      };
    }
    case "image": {
      const imageToken = token as Tokens.Image;
      return renderImage(imageToken.href, imageToken.text, template, imageToken.raw);
    }
    case "checkbox": {
      const checkboxToken = token as Tokens.Checkbox;
      const marker = checkboxToken.checked ? "☑" : "☐";
      return {
        html: `<span ${styleAttribute(template.styles.strong)}>${marker}</span> `,
        text: `${marker} `,
      };
    }
    case "br":
      return { html: "<br />", text: "\n" };
    case "html":
      return renderRawHtml(token.raw, template);
    case "math_inline":
      return renderMath(token as MathToken, template);
    default:
      return { html: sourceToHtml(token.raw), text: token.raw };
  }
}

function renderParagraph(
  token: Tokens.Paragraph,
  slot: "summary" | "paragraph",
  template: ArticleTemplate,
): RenderedContent {
  const content = renderInlineTokens(token.tokens, template);
  return {
    html: styledTag("p", slot, content.html, template),
    text: content.text,
  };
}

function renderHeading(token: Tokens.Heading, template: ArticleTemplate): RenderedContent {
  const content = renderInlineTokens(token.tokens, template);
  const tag = `h${Math.min(6, Math.max(1, token.depth))}`;
  return {
    html: styledTag(tag, headingSlot(token.depth), content.html, template),
    text: content.text,
  };
}

function renderCodeBlock(token: Tokens.Code, template: ArticleTemplate): RenderedContent {
  return {
    html: `<pre ${styleAttribute(template.styles.codeBlock)}><code ${styleAttribute(
      template.styles.code,
    )}>${escapeHtml(token.text)}</code></pre>`,
    text: token.text,
  };
}

function renderBlockquote(token: Tokens.Blockquote, template: ArticleTemplate): RenderedContent {
  const content = renderBlockTokens(token.tokens, template, false);
  return {
    html: styledTag("blockquote", "blockquote", content.html, template),
    text: content.text,
  };
}

function renderListItemContent(
  tokens: readonly Token[],
  template: ArticleTemplate,
): RenderedContent {
  let html = "";
  let inlineText = "";
  const textBlocks: string[] = [];
  for (const token of tokens) {
    if (token.type === "space") {
      continue;
    }

    const isBlock =
      token.type === "paragraph" ||
      token.type === "blockquote" ||
      token.type === "list" ||
      token.type === "code" ||
      token.type === "table" ||
      token.type === "hr" ||
      token.type === "math_block";
    const rendered = isBlock
      ? renderBlockToken(token, template, false)
      : renderInlineToken(token, template);
    html += rendered.html;
    if (isBlock) {
      if (inlineText) {
        textBlocks.push(inlineText);
        inlineText = "";
      }
      if (rendered.text) {
        textBlocks.push(rendered.text);
      }
    } else {
      inlineText += rendered.text;
    }
  }
  if (inlineText) {
    textBlocks.push(inlineText);
  }
  return { html, text: textBlocks.join("\n\n") };
}

function renderListItem(item: Tokens.ListItem, template: ArticleTemplate): RenderedContent {
  const content = renderListItemContent(item.tokens, template);
  return {
    html: styledTag("li", "listItem", content.html, template),
    text: content.text,
  };
}

function renderList(token: Tokens.List, template: ArticleTemplate): RenderedContent {
  const tag = token.ordered ? "ol" : "ul";
  const start =
    token.ordered && token.start !== "" && token.start !== 1
      ? ` start="${Math.max(0, Math.floor(token.start))}"`
      : "";
  const items = token.items.map((item) => renderListItem(item, template));
  return {
    html: `<${tag} ${styleAttribute(template.styles.list)}${start}>${items
      .map((item) => item.html)
      .join("")}</${tag}>`,
    text: items.map((item) => item.text).join("\n"),
  };
}

function renderTableCell(cell: Tokens.TableCell, template: ArticleTemplate): RenderedContent {
  return renderInlineTokens(cell.tokens, template);
}

function renderTable(token: Tokens.Table, template: ArticleTemplate): RenderedContent {
  const headerCells = token.header.map((cell) => {
    const content = renderTableCell(cell, template);
    const style: InlineStyle = { ...template.styles.tableHeader };
    if (cell.align) {
      style["text-align"] = cell.align;
    }
    return {
      html: `<th ${styleAttribute(style)}>${content.html}</th>`,
      text: content.text,
    };
  });
  const rows = token.rows.map((row) =>
    row.map((cell) => {
      const content = renderTableCell(cell, template);
      const style: InlineStyle = { ...template.styles.tableCell };
      if (cell.align) {
        style["text-align"] = cell.align;
      }
      return {
        html: `<td ${styleAttribute(style)}>${content.html}</td>`,
        text: content.text,
      };
    }),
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

function renderRawTag(rawTag: string, template: ArticleTemplate): RenderedContent {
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

function renderRawHtml(raw: string, template: ArticleTemplate): RenderedContent {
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

function renderUnsupportedBlock(raw: string, template: ArticleTemplate): RenderedContent {
  return {
    html: styledTag("p", "paragraph", sourceToHtml(raw), template),
    text: raw,
  };
}

function renderBlockToken(
  token: Token,
  template: ArticleTemplate,
  summaryPending: boolean,
): RenderedContent {
  switch (token.type) {
    case "heading":
      return renderHeading(token as Tokens.Heading, template);
    case "paragraph":
      return renderParagraph(
        token as Tokens.Paragraph,
        summaryPending ? "summary" : "paragraph",
        template,
      );
    case "blockquote":
      return renderBlockquote(token as Tokens.Blockquote, template);
    case "list":
      return renderList(token as Tokens.List, template);
    case "code":
      return renderCodeBlock(token as Tokens.Code, template);
    case "table":
      return renderTable(token as Tokens.Table, template);
    case "hr":
      return { html: `<hr ${styleAttribute(template.styles.hr)} />`, text: "---" };
    case "html":
      return renderRawHtml(token.raw, template);
    case "math_block":
      return renderMath(token as MathToken, template);
    case "def":
    case "space":
      return { html: "", text: "" };
    case "br":
      return { html: "<br />", text: "\n" };
    default:
      return renderUnsupportedBlock(token.raw, template);
  }
}

function renderBlockTokens(
  tokens: readonly Token[],
  template: ArticleTemplate,
  summaryPending: boolean,
): RenderedContent {
  const blocks: RenderedContent[] = [];
  for (const token of tokens) {
    if (token.type === "space") {
      continue;
    }
    const block = renderBlockToken(token, template, summaryPending);
    if (block.html || block.text) {
      blocks.push(block);
    }
  }
  return {
    html: blocks.map((block) => block.html).join(""),
    text: blocks.map((block) => block.text).join("\n\n"),
  };
}

export function renderWechatHtml(
  markdown: string,
  template: ArticleTemplate,
): { html: string; text: string } {
  if (!markdown.trim()) {
    return { html: "", text: "" };
  }

  const tokens = markedWithMath.lexer(protectInlineMath(markdown));
  let firstH1Seen = false;
  let summaryPending = false;
  const blocks: RenderedContent[] = [];

  for (const token of tokens) {
    if (token.type === "space") {
      continue;
    }

    if (token.type === "heading") {
      const headingToken = token as Tokens.Heading;
      if (!firstH1Seen && headingToken.depth === 1) {
        firstH1Seen = true;
        summaryPending = true;
      } else if (firstH1Seen) {
        summaryPending = false;
      }
    }

    const block = renderBlockToken(token, template, summaryPending);
    if (block.html || block.text) {
      blocks.push(block);
    }

    if (token.type === "paragraph" && summaryPending) {
      summaryPending = false;
    }
  }

  return {
    html: `<section ${styleAttribute(template.styles.root)}>${blocks
      .map((block) => block.html)
      .join("")}</section>`,
    text: blocks.map((block) => block.text).join("\n\n"),
  };
}
