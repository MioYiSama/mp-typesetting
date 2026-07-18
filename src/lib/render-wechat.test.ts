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

  it("keeps unsupported Markdown source visible but escaped", () => {
    const result = renderWechatHtml(
      "# 标题\n\n```js\nalert(1)\n```\n\n| a | b |\n| - | - |\n| c | d |\n\n<script>alert(1)</script>\n\n![x](https://example.com/x.png)",
      redGovernmentTemplate,
    );

    expect(result.html).toContain("```js<br />alert(1)<br />```");
    expect(result.html).toContain("| a | b |<br />| - | - |<br />| c | d |");
    expect(result.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(result.html).toContain("![x](https://example.com/x.png)");
    expect(result.html).not.toContain("<img");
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
