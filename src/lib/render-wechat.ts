import { marked, type Token, type Tokens } from "marked";
import type { ArticleTemplate, InlineStyle, StyleSlot } from "../templates/types";

const ALLOWED_IMAGE_SOURCE = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

const ALLOWED_STYLE_PROPERTIES: readonly (keyof InlineStyle)[] = [
  "background-color",
  "border",
  "border-bottom",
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
  "padding",
  "text-align",
  "text-indent",
  "width",
];

type RenderedContent = {
  html: string;
  text: string;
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

function renderInlineTokens(tokens: readonly Token[], template: ArticleTemplate): RenderedContent {
  return tokens.reduce<RenderedContent>(
    (result, token) => {
      const rendered = renderInlineToken(token, template);
      return {
        html: result.html + rendered.html,
        text: result.text + rendered.text,
      };
    },
    { html: "", text: "" },
  );
}

function renderInlineToken(token: Token, template: ArticleTemplate): RenderedContent {
  switch (token.type) {
    case "text": {
      const textToken = token as Tokens.Text;
      if (textToken.tokens?.length) {
        return renderInlineTokens(textToken.tokens, template);
      }
      return {
        html: sourceToHtml(textToken.text),
        text: textToken.text,
      };
    }
    case "escape": {
      const escapeToken = token as Tokens.Escape;
      return {
        html: sourceToHtml(escapeToken.text),
        text: escapeToken.text,
      };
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
    case "image": {
      const imageToken = token as Tokens.Image;
      const alt = imageToken.text.trim();
      if (!ALLOWED_IMAGE_SOURCE.test(imageToken.href)) {
        return {
          html: sourceToHtml(imageToken.raw),
          text: imageToken.raw,
        };
      }
      return {
        html: `<img ${styleAttribute(template.styles.image)} src="${escapeHtml(
          imageToken.href,
        )}" alt="${escapeHtml(imageToken.text)}" />`,
        text: alt ? `[图片：${imageToken.text}]` : "[图片]",
      };
    }
    case "br":
      return { html: "<br />", text: "\n" };
    default:
      return {
        html: sourceToHtml(token.raw),
        text: token.raw,
      };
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
  const tag = `h${token.depth}` as "h1" | "h2" | "h3";
  return {
    html: styledTag(
      tag,
      token.depth === 1 ? "title" : token.depth === 2 ? "sectionHeading" : "subsectionHeading",
      content.html,
      template,
    ),
    text: content.text,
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
    case "heading": {
      const headingToken = token as Tokens.Heading;
      if (headingToken.depth >= 1 && headingToken.depth <= 3) {
        return renderHeading(headingToken, template);
      }
      return renderUnsupportedBlock(headingToken.raw, template);
    }
    case "paragraph":
      return renderParagraph(
        token as Tokens.Paragraph,
        summaryPending ? "summary" : "paragraph",
        template,
      );
    case "br":
      return { html: "<br />", text: "\n" };
    case "space":
      return { html: "", text: "" };
    default:
      return renderUnsupportedBlock(token.raw, template);
  }
}

export function renderWechatHtml(
  markdown: string,
  template: ArticleTemplate,
): { html: string; text: string } {
  if (!markdown.trim()) {
    return { html: "", text: "" };
  }

  const tokens = marked.lexer(markdown, { gfm: false });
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
    blocks.push(block);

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
