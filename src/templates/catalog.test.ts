import { describe, expect, it } from "vite-plus/test";

import minimalMarkdown from "../../examples/minimal.md?raw";
import { loadTemplate, templateOptions } from "./catalog";
import type { StyleSlot, TemplateId } from "./types";
import { renderWechatHtml } from "../lib/render-wechat";

const styleSlots: StyleSlot[] = [
  "root",
  "title",
  "summary",
  "sectionHeading",
  "subsectionHeading",
  "minorHeading",
  "paragraph",
  "blockquote",
  "list",
  "listItem",
  "strong",
  "emphasis",
  "del",
  "link",
  "code",
  "codeBlock",
  "table",
  "tableHeader",
  "tableCell",
  "hr",
  "image",
  "formula",
];

const expectedTemplates: Record<TemplateId, string> = {
  "red-government": "红色政务风",
  "campus-fresh": "校园清新风",
  "tech-blue": "科技蓝",
  "minimal-magazine": "简约杂志风",
};

describe("template catalog", () => {
  it("loads every preset with all style slots", async () => {
    const loaded = await Promise.all(
      templateOptions.map(async (option) => [option, await loadTemplate(option.id)] as const),
    );

    for (const [option, template] of loaded) {
      expect(template.id).toBe(option.id);
      expect(template.name).toBe(expectedTemplates[option.id]);
      expect(Object.keys(template.styles).sort()).toEqual([...styleSlots].sort());
    }
  });

  it("produces different inline styles for each preset", async () => {
    const rendered = await Promise.all(
      templateOptions.map(async (option) => {
        const template = await loadTemplate(option.id);
        return renderWechatHtml(minimalMarkdown, template).html;
      }),
    );

    expect(new Set(rendered).size).toBe(templateOptions.length);
  });

  it("rejects an unknown template id with the exact error", async () => {
    await expect(loadTemplate("unknown" as TemplateId)).rejects.toThrow("未知模板：unknown");
  });
});
