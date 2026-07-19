import { describe, expect, it } from "vite-plus/test";

import minimalMarkdown from "../../examples/minimal.md?raw";
import longMarkdown from "../../examples/zhijiao.md?raw";
import redGovernmentTemplate from "../templates/red-government.template";
import { renderWechatHtml } from "./render-wechat";

const tinyPngDataUrl =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

function countMatches(value: string, pattern: RegExp): number {
  return value.match(pattern)?.length ?? 0;
}

describe("renderWechatHtml", () => {
  it("renders the minimal fixture with the expected article structure", () => {
    const result = renderWechatHtml(minimalMarkdown, redGovernmentTemplate);

    expect(countMatches(result.html, /<h1 /g)).toBe(1);
    expect(countMatches(result.html, /<h2 /g)).toBe(3);
    expect(countMatches(result.html, /<h3 /g)).toBe(9);
    expect(countMatches(result.html, /<p /g)).toBe(10);
    expect(result.html).toContain("background-color: #FFF5F5");
    expect(result.html.indexOf("background-color: #FFF5F5")).toBeLessThan(
      result.html.indexOf("<p style=", result.html.indexOf("<p style=") + 1),
    );
  });

  it("preserves long Chinese content and nested emphasis marks", () => {
    const longResult = renderWechatHtml(longMarkdown, redGovernmentTemplate);
    const nestedResult = renderWechatHtml("# 标题\n\n**加粗 *倾斜***", redGovernmentTemplate);

    expect(longResult.text).toContain("微光虽小，汇聚起来便能照亮前路。");
    expect(longResult.html).toContain("知识、勇气和善意可以继续生长");
    expect(nestedResult.html).toMatch(
      /<strong style="[^"]*">加粗 <em style="[^"]*">倾斜<\/em><\/strong>/,
    );
  });

  it("renders approved Data URL images and keeps their payload out of plain text", () => {
    const result = renderWechatHtml(
      `# 标题\n\n![tiny.png](${tinyPngDataUrl})`,
      redGovernmentTemplate,
    );

    expect(result.html).toContain(
      `<img style="display: block; height: auto; margin: 20px auto; max-width: 100%; width: auto" src="${tinyPngDataUrl}" alt="tiny.png" />`,
    );
    expect(result.text).toContain("[图片：tiny.png]");
    expect(result.text).not.toContain(tinyPngDataUrl);
  });

  it("renders headings, links, lists, quotes, code, tables, rules, and remote images", () => {
    const result = renderWechatHtml(
      "# 标题\n\n#### 四级标题\n\n##### 五级标题\n\n###### 六级标题\n\n> 引用\n\n- [x] 已完成\n- 待办\n\n1. 第一项\n2. 第二项\n\n~~删除~~ [链接](https://example.com) `代码`\n\n```js\nalert(1)\n```\n\n| a | b |\n| :- | -: |\n| c | d |\n\n---\n\n![远程图](https://example.com/x.png)",
      redGovernmentTemplate,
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
      redGovernmentTemplate,
    );

    expect(countMatches(result.html, /<svg\b/g)).toBe(3);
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
      redGovernmentTemplate,
    );

    expect(result.html).not.toContain("<svg");
    expect(result.html).not.toContain('style="background:url');
    expect(result.html).toContain("\\style");
  });

  it("sanitizes raw HTML while preserving safe formatting tags", () => {
    const result = renderWechatHtml(
      '# 标题\n\n<u>下划线</u> <span style="color:red">文本</span>\n\n<script>alert(1)</script>',
      redGovernmentTemplate,
    );

    expect(result.html).toContain("<u>下划线</u>");
    expect(result.html).toContain("<span>文本</span>");
    expect(result.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(result.html).not.toContain("<script");
    expect(result.html).not.toContain('style="color:red"');
  });

  it("escapes malicious markup and attributes", () => {
    const result = renderWechatHtml(
      '# <img src="x" onerror="alert(1)">\n\n<script>alert(1)</script>\n\n![" onerror="alert(1)](data:image/png;base64,AAAA)',
      redGovernmentTemplate,
    );

    expect(result.html).toContain("&lt;img src=&quot;x&quot; onerror=");
    expect(result.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(result.html).not.toContain("<script");
    expect(result.html).not.toContain(' onerror="');
    expect(result.html).not.toContain("<img src=");
  });

  it("returns an empty result for whitespace-only content", () => {
    expect(renderWechatHtml(" \n\t\r\n", redGovernmentTemplate)).toEqual({
      html: "",
      text: "",
    });
  });

  it("does not emit document wrappers, classes, ids, or style blocks", () => {
    const result = renderWechatHtml(minimalMarkdown, redGovernmentTemplate);

    expect(result.html).not.toContain("<style");
    expect(result.html).not.toContain("class=");
    expect(result.html).not.toContain("id=");
  });
});
