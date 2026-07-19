import { describe, expect, it } from "vite-plus/test";

import minimalMarkdown from "../../examples/minimal.md?raw";
import longMarkdown from "../../examples/zhijiao.md?raw";
import campusFreshDefinition from "../templates/campus-fresh.template";
import minimalMagazineDefinition from "../templates/minimal-magazine.template";
import redGovernmentDefinition from "../templates/red-government.template";
import techBlueDefinition from "../templates/tech-blue.template";
import type { TemplateDefinition } from "../templates/types";
import { renderWechatHtml, styleToString } from "./render-wechat";

const tinyPngDataUrl =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

function countMatches(value: string, pattern: RegExp): number {
  return value.match(pattern)?.length ?? 0;
}

function countOccurrences(value: string, token: string): number {
  return value.split(token).length - 1;
}

const semanticMarkdown = `# 标题

> 先行引用

摘要

导言

## 第一节

第一段

### 子标题

第二段

## 第二节

尾段`;

const semanticTokens = [
  "标题",
  "摘要",
  "先行引用",
  "导言",
  "第一节",
  "第一段",
  "子标题",
  "第二段",
  "第二节",
  "尾段",
];

describe("renderWechatHtml", () => {
  it("renders the minimal fixture with the expected article structure", () => {
    const result = renderWechatHtml(minimalMarkdown, redGovernmentDefinition);

    expect(countMatches(result.html, /<h1 /g)).toBe(1);
    expect(countMatches(result.html, /<h2 /g)).toBe(3);
    expect(countMatches(result.html, /<h3 /g)).toBe(9);
    expect(countMatches(result.html, /<p /g)).toBe(10);
    expect(result.html).toContain("background-color: #FFF2F3");
    expect(result.html).toContain("border-radius: 16px");
    expect(result.html).toContain("<svg");
  });

  it("preserves long Chinese content and nested emphasis marks", () => {
    const longResult = renderWechatHtml(longMarkdown, redGovernmentDefinition);
    const nestedResult = renderWechatHtml("# 标题\n\n**加粗 *倾斜***", redGovernmentDefinition);

    expect(longResult.text).toContain("微光虽小，汇聚起来便能照亮前路。");
    expect(longResult.html).toContain("知识、勇气和善意可以继续生长");
    expect(nestedResult.html).toMatch(
      /<strong style="[^"]*">加粗 <em style="[^"]*">倾斜<\/em><\/strong>/,
    );
  });

  it("renders approved Data URL images and keeps their payload out of plain text", () => {
    const result = renderWechatHtml(
      `# 标题\n\n![tiny.png](${tinyPngDataUrl})`,
      redGovernmentDefinition,
    );

    expect(result.html).toContain(`src="${tinyPngDataUrl}" alt="tiny.png"`);
    expect(result.html).toContain("border: 2px solid #F0C8CE");
    expect(result.text).toContain("[图片：tiny.png]");
    expect(result.text).not.toContain(tinyPngDataUrl);
  });

  it("renders image captions separately from the image style", () => {
    const result = renderWechatHtml(
      `# 标题\n\n![tiny.png](${tinyPngDataUrl})`,
      redGovernmentDefinition,
    );

    expect(result.html).toContain(">tiny.png</span>");
    expect(result.html).toContain("font-size: 13px");
    expect(result.text).toBe("标题\n\n[图片：tiny.png]");
  });

  it("renders headings, links, lists, quotes, code, tables, rules, and remote images", () => {
    const result = renderWechatHtml(
      "# 标题\n\n#### 四级标题\n\n##### 五级标题\n\n###### 六级标题\n\n> 引用\n\n- [x] 已完成\n- 待办\n\n1. 第一项\n2. 第二项\n\n~~删除~~ [链接](https://example.com) `代码`\n\n```js\nalert(1)\n```\n\n| a | b |\n| :- | -: |\n| c | d |\n\n---\n\n![远程图](https://example.com/x.png)",
      redGovernmentDefinition,
    );

    expect(result.html).toContain("<h4 ");
    expect(result.html).toContain("<h5 ");
    expect(result.html).toContain("<h6 ");
    expect(result.html).toContain("<blockquote ");
    expect(result.html).toContain("<ul ");
    expect(result.html).toContain("<ol ");
    expect(result.html).toContain("☑");
    expect(result.html).toContain("<del ");
    expect(result.html).toContain('<a style="');
    expect(result.html).toContain('href="https://example.com"');
    expect(result.html).toContain("<code ");
    expect(result.html).toContain("<pre ");
    expect(result.html).toContain("<table ");
    expect(result.html).toContain("<hr ");
    expect(result.html).toContain('src="https://example.com/x.png"');
    expect(result.text).toContain("a\tb");
    expect(result.text).toContain("c\td");
  });

  it("renders inline and display LaTeX formulas as self-contained SVG markup", () => {
    const result = renderWechatHtml(
      "# 公式\n\n内联公式 $x^2 + y^2 = z^2$ 与 \\(a+b\\)。\n\n$$\n\\frac{a}{b}\n$$",
      redGovernmentDefinition,
    );

    expect(countMatches(result.html, /data-mml-node="math"/g)).toBe(3);
    expect(result.html).toContain('data-mml-node="mfrac"');
    expect(result.html).toContain("<section ");
    expect(result.html).toContain("<span ");
    expect(result.html).toContain("font-size: 1em");
    expect(result.html).toContain("height: 1em");
    expect(result.html).toContain("text-indent: 0");
    expect(result.html).toContain("vertical-align: -0.05em");
    expect(result.html).toContain("display:block;height:auto;margin:0 auto;");
    expect(result.html).toContain("margin: 0 0.15em");
    expect(result.html).not.toContain("<math");
    expect(result.html).not.toContain("<mjx-");
    expect(result.html).not.toContain("$$");
    expect(result.text).toContain("x^2 + y^2 = z^2");
    expect(result.text).toContain("\\frac{a}{b}");
    expect(result.text).toContain("a+b");
  });

  it("falls back to escaped text for unsafe TeX SVG markup", () => {
    const result = renderWechatHtml(
      "# 安全\n\n\\(\\style{background:url(javascript:alert(1))}{x}\\)",
      redGovernmentDefinition,
    );

    expect(result.html).not.toContain('data-mml-node="math"');
    expect(result.html).not.toContain('style="background:url');
    expect(result.html).toContain("\\style");
  });

  it("sanitizes raw HTML while preserving safe formatting tags", () => {
    const result = renderWechatHtml(
      '# 标题\n\n<u>下划线</u> <span style="color:red">文本</span>\n\n<script>alert(1)</script>',
      redGovernmentDefinition,
    );

    expect(result.html).toContain("<u>下划线</u>");
    expect(result.html).toContain("<span>文本</span>");
    expect(result.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(result.html).not.toContain("<script");
    expect(result.html).not.toContain('style="color:red"');
  });

  it("renders supported callout directives without exposing directive syntax", () => {
    const result = renderWechatHtml("# 标题\n\n:::tip[提示]\n正文\n:::", redGovernmentDefinition);

    expect(result.html).toContain("border-left: 4px solid #D95D6A");
    expect(result.html).toContain(">提示</div>");
    expect(result.html).not.toContain(":::");
    expect(result.text).toBe("标题\n\n提示\n\n正文");
  });

  it("escapes malicious markup and attributes", () => {
    const result = renderWechatHtml(
      '# <img src="x" onerror="alert(1)">\n\n<script>alert(1)</script>\n\n![" onerror="alert(1)](data:image/png;base64,AAAA)',
      redGovernmentDefinition,
    );

    expect(result.html).toContain("&lt;img src=&quot;x&quot; onerror=");
    expect(result.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(result.html).not.toContain("<script");
    expect(result.html).not.toContain(' onerror="');
    expect(result.html).not.toContain("<img src=");
  });

  it("returns an empty result for whitespace-only content", () => {
    expect(renderWechatHtml(" \n\t\r\n", redGovernmentDefinition)).toEqual({
      html: "",
      text: "",
    });
  });

  it("does not emit document wrappers, classes, ids, or style blocks", () => {
    const result = renderWechatHtml(minimalMarkdown, redGovernmentDefinition);

    expect(result.html).not.toContain("<style");
    expect(result.html).not.toContain("class=");
    expect(result.html).not.toContain("id=");
  });

  it("renders safe decorations and rejects unsafe SVG or style values", () => {
    const decoratedDefinition: TemplateDefinition = {
      styles: redGovernmentDefinition.styles,
      layout: {
        article: {
          kind: "container",
          tag: "section",
          style: {},
          children: [
            {
              kind: "decoration",
              tag: "svg",
              attributes: { viewBox: "0 0 10 10", onload: "alert(1)" },
              innerHTML: '<path d="M0 0" />',
            },
            {
              kind: "decoration",
              tag: "svg",
              attributes: { viewBox: "0 0 10 10" },
              innerHTML: "<script>alert(1)</script>",
            },
            { kind: "image-decoration", src: tinyPngDataUrl, style: { display: "block" } },
            { kind: "slot", slot: "title" },
            { kind: "slot", slot: "summary" },
            { kind: "slot", slot: "intro" },
            { kind: "slot", slot: "sections" },
          ],
        },
        section: redGovernmentDefinition.layout.section,
      },
    };
    const result = renderWechatHtml("# 标题\n\n摘要", decoratedDefinition);

    expect(result.html).toContain(`<img style="display: block" src="${tinyPngDataUrl}" alt="" />`);
    expect(result.html).not.toContain("<svg");
    expect(result.html).not.toContain("<script");
    expect(styleToString({ display: "flex", "align-items": "center", gap: "8px" })).toContain(
      "display: flex",
    );
    const allowedBackgroundStyle = styleToString({
      "background-image": "linear-gradient(90deg, #ffffff, #b7e7b2)",
      "background-position": "center",
      "background-size": "cover",
      "justify-content": "center",
    });
    expect(allowedBackgroundStyle).toContain("background-image: linear-gradient");
    expect(allowedBackgroundStyle).toContain("background-position: center");
    expect(
      styleToString({
        color: "red; background: url(javascript:alert(1))",
        "background-image": "url(javascript:alert(1))",
      }),
    ).toBe("");
  });

  it("resolves restricted theme variables before rendering styles", () => {
    const baseStyles = redGovernmentDefinition.styles(redGovernmentDefinition.theme);
    const themedDefinition = {
      theme: {
        primary: "#123456",
        secondary: "#234567",
        background: "#345678",
        surface: "#456789",
        text: "#56789A",
        accent: "#6789AB",
      },
      styles: (theme) => ({
        ...baseStyles,
        title: { ...baseStyles.title, color: theme.primary },
      }),
      layout: redGovernmentDefinition.layout,
    } satisfies TemplateDefinition;

    const result = renderWechatHtml("# 标题", themedDefinition);

    expect(result.html).toContain("color: #123456");
  });
  it("fills semantic regions once and follows each production layout", () => {
    const productionTemplates = [
      redGovernmentDefinition,
      campusFreshDefinition,
      techBlueDefinition,
      minimalMagazineDefinition,
    ] as const;

    for (const template of productionTemplates) {
      const result = renderWechatHtml(semanticMarkdown, template);
      expect(result.text).toBe(semanticTokens.join("\n\n"));
      expect(countMatches(result.html, /<h2 /g)).toBe(2);
      expect(countMatches(result.html, /<section /g)).toBeGreaterThan(2);

      let previousIndex = -1;
      for (const token of semanticTokens) {
        expect(countOccurrences(result.html, `>${token}<`)).toBe(1);
        const index = result.html.indexOf(token);
        expect(index).toBeGreaterThan(previousIndex);
        previousIndex = index;
      }
    }
  });

  it("partitions heading and summary boundaries without reordering body blocks", () => {
    const boundaryCases = [
      {
        markdown: "前言\n\n# 标题\n\n摘要\n\n尾声",
        text: "标题\n\n摘要\n\n前言\n\n尾声",
      },
      {
        markdown: "# 标题\n\n> 引用\n\n### 小标题\n\n正文",
        text: "标题\n\n引用\n\n小标题\n\n正文",
      },
      {
        markdown: "# 标题\n\n摘要\n\n## 章节\n\n# 后续 H1\n\n#### 后续 H4\n\n正文",
        text: "标题\n\n摘要\n\n章节\n\n后续 H1\n\n后续 H4\n\n正文",
      },
      {
        markdown: "[链接][ref]\n\n[ref]: https://example.com",
        text: "链接",
      },
    ] as const;

    for (const boundaryCase of boundaryCases) {
      const result = renderWechatHtml(boundaryCase.markdown, redGovernmentDefinition);
      expect(result.text).toBe(boundaryCase.text);
    }

    const noSummary = renderWechatHtml(
      "# 标题\n\n> 引用\n\n### 小标题\n\n正文",
      redGovernmentDefinition,
    );
    const paragraph = noSummary.html.match(/<p style="[^"]*">正文<\/p>/)?.[0];
    expect(paragraph).toBeDefined();
    expect(paragraph).not.toContain("border-radius: 999px");

    const laterHeading = renderWechatHtml(
      "# 标题\n\n摘要\n\n## 章节\n\n# 后续 H1\n\n#### 后续 H4\n\n正文",
      redGovernmentDefinition,
    );
    expect(laterHeading.html).toContain(">后续 H1<");
    expect(laterHeading.html).toContain(">后续 H4<");
    expect(laterHeading.html.indexOf(">后续 H1<")).toBeLessThan(
      laterHeading.html.indexOf(">后续 H4<"),
    );

    const reference = renderWechatHtml(
      "[链接][ref]\n\n[ref]: https://example.com",
      redGovernmentDefinition,
    );
    expect(countMatches(reference.html, /<a /g)).toBe(1);
    expect(reference.html).toContain('href="https://example.com"');
    expect(reference.html).toContain(">链接</a>");
  });

  it("omits empty layout regions and invisible definition-only content", () => {
    const introOnly = renderWechatHtml("正文", campusFreshDefinition);
    expect(countOccurrences(introOnly.html, "border-radius: 16px")).toBe(0);
    expect(countOccurrences(introOnly.html, "border-radius: 12px")).toBe(1);
    expect(countOccurrences(introOnly.html, "border-radius: 14px")).toBe(0);

    const sectionOnly = renderWechatHtml("## 章节\n\n正文", campusFreshDefinition);
    expect(countOccurrences(sectionOnly.html, "border-radius: 16px")).toBe(0);
    expect(countOccurrences(sectionOnly.html, "border-radius: 12px")).toBe(0);
    expect(countOccurrences(sectionOnly.html, "border-radius: 14px")).toBe(1);

    expect(renderWechatHtml("[ref]: https://example.com", redGovernmentDefinition)).toEqual({
      html: "",
      text: "",
    });
    expect(renderWechatHtml(" \n\t\r\n", redGovernmentDefinition)).toEqual({
      html: "",
      text: "",
    });
  });

  it("uses the recursive layout tree for both HTML and plain-text order", () => {
    const customDefinition = {
      styles: redGovernmentDefinition.styles,
      layout: {
        article: {
          kind: "container",
          tag: "div",
          style: {},
          children: [
            { kind: "slot", slot: "sections" },
            { kind: "slot", slot: "intro" },
            { kind: "slot", slot: "summary" },
            { kind: "slot", slot: "title" },
          ],
        },
        section: {
          kind: "container",
          tag: "div",
          style: {},
          children: [
            { kind: "slot", slot: "body" },
            { kind: "slot", slot: "heading" },
          ],
        },
      },
    } satisfies TemplateDefinition;
    const result = renderWechatHtml(
      "# TITLE\n\nSUMMARY\n\nINTRO\n\n## HEADING\n\nBODY",
      customDefinition,
    );
    const tokens = ["BODY", "HEADING", "INTRO", "SUMMARY", "TITLE"];

    expect(result.text).toBe(tokens.join("\n\n"));
    let previousIndex = -1;
    for (const token of tokens) {
      const index = result.html.indexOf(token);
      expect(index).toBeGreaterThan(previousIndex);
      previousIndex = index;
    }
  });
});
