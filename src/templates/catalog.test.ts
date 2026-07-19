import { describe, expect, it } from "vite-plus/test";

import minimalMarkdown from "../../examples/minimal.md?raw";
import { renderWechatHtml } from "../lib/render-wechat";
import { loadTemplate, templateOptions, validateTemplateLayout } from "./catalog";
import { templateRegistry, type TemplateId } from "./registry";
import type { ArticleTemplate, StyleSlot, TemplateDefinition } from "./types";

const styleSlots: StyleSlot[] = [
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
  "imageCaption",
  "formula",
  "callout",
];

function countMatches(value: string, pattern: RegExp): number {
  return value.match(pattern)?.length ?? 0;
}

describe("template catalog", () => {
  it("derives options from a unique lazy registry and loads every preset", async () => {
    const registryIds = templateRegistry.map(({ id }) => id);
    expect(new Set(registryIds).size).toBe(registryIds.length);
    expect(templateOptions).toEqual(templateRegistry.map(({ id, name }) => ({ id, name })));

    const loaded = await Promise.all(
      templateRegistry.map(
        async (registration) => [registration, await loadTemplate(registration.id)] as const,
      ),
    );

    for (const [registration, template] of loaded) {
      expect(template.id).toBe(registration.id);
      expect(template.name).toBe(registration.name);
      expect(Object.keys(template.styles).sort()).toEqual([...styleSlots].sort());
      expect(() => validateTemplateLayout(template)).not.toThrow();
    }
  });

  it("produces different inline styles for each preset", async () => {
    const rendered = await Promise.all(
      templateRegistry.map(async (registration) => {
        const template = await loadTemplate(registration.id);
        return renderWechatHtml(minimalMarkdown, template).html;
      }),
    );

    expect(new Set(rendered).size).toBe(templateRegistry.length);
  });
  it("renders each preset's structural layout for the minimal fixture", async () => {
    const templates = new Map(
      await Promise.all(
        templateRegistry.map(
          async (registration) => [registration.id, await loadTemplate(registration.id)] as const,
        ),
      ),
    );
    const red = renderWechatHtml(minimalMarkdown, templates.get("red-government")!).html;
    const campus = renderWechatHtml(minimalMarkdown, templates.get("campus-fresh")!).html;
    const tech = renderWechatHtml(minimalMarkdown, templates.get("tech-blue")!).html;
    const magazine = renderWechatHtml(minimalMarkdown, templates.get("minimal-magazine")!).html;

    expect(red).toContain("background-color: #FFF2F3");
    expect(countMatches(red, /border-radius: 16px/g)).toBe(1);
    expect(red).toContain("<svg");

    expect(tech).toContain("background-color: #EEF7FF");
    expect(countMatches(tech, /border-radius: 16px/g)).toBe(1);
    expect(tech).toContain("<svg");

    expect(magazine).toContain("background-color: #FAF8F3");
    expect(countMatches(magazine, /border-radius: 16px/g)).toBe(1);
    expect(magazine).toContain("<svg");

    expect(countMatches(campus, /border-radius: 16px/g)).toBe(1);
    expect(countMatches(campus, /border-radius: 12px/g)).toBe(0);
    expect(countMatches(campus, /border-radius: 14px/g)).toBe(3);

    const campusWithImage = renderWechatHtml(
      "# title\n\nsummary\n\n## section\n\n![pens](https://example.com/pens.png)\n\n正文",
      templates.get("campus-fresh")!,
    ).html;
    expect(campusWithImage).toContain("background-color: #7CCB8A");
    expect(campusWithImage).toContain("border-radius: 999px");
    expect(campusWithImage).toContain("width: fit-content");
    expect(campusWithImage).toContain("border: 2px solid #BCE5B3");
    expect(campusWithImage).toContain("width: 100%");

    for (const rendered of [tech, magazine]) {
      expect(countMatches(rendered, /<h2 /g)).toBe(3);
      expect(rendered).toContain("border-radius: 16px");
      expect(rendered).toContain("<svg");

      let previousSectionIndex = -1;
      for (const sectionNumber of [1, 2, 3]) {
        const sectionIndex = rendered.indexOf(`>section ${sectionNumber}</h2>`);
        expect(sectionIndex).toBeGreaterThan(previousSectionIndex);
        previousSectionIndex = sectionIndex;
      }
    }
  });

  it("rejects invalid article and section layouts at the validation boundary", async () => {
    const base = await loadTemplate("red-government");
    const articleMissing: TemplateDefinition["layout"]["article"] = {
      kind: "container",
      tag: "section",
      style: {},
      children: [
        { kind: "slot", slot: "summary" },
        { kind: "slot", slot: "intro" },
        { kind: "slot", slot: "sections" },
      ],
    };
    const articleDuplicate: TemplateDefinition["layout"]["article"] = {
      kind: "container",
      tag: "section",
      style: {},
      children: [
        { kind: "slot", slot: "title" },
        { kind: "slot", slot: "title" },
        { kind: "slot", slot: "intro" },
        { kind: "slot", slot: "sections" },
      ],
    };
    const articleUnexpected = {
      kind: "container",
      tag: "section",
      style: {},
      children: [
        { kind: "slot", slot: "unexpected" },
        { kind: "slot", slot: "summary" },
        { kind: "slot", slot: "intro" },
        { kind: "slot", slot: "sections" },
      ],
    };
    const sectionMissing: TemplateDefinition["layout"]["section"] = {
      kind: "container",
      tag: "section",
      style: {},
      children: [{ kind: "slot", slot: "heading" }],
    };
    const sectionDuplicate: TemplateDefinition["layout"]["section"] = {
      kind: "container",
      tag: "section",
      style: {},
      children: [
        { kind: "slot", slot: "heading" },
        { kind: "slot", slot: "heading" },
      ],
    };
    const sectionUnexpected = {
      kind: "container",
      tag: "section",
      style: {},
      children: [
        { kind: "slot", slot: "unexpected" },
        { kind: "slot", slot: "body" },
      ],
    };
    const withLayout = (layout: TemplateDefinition["layout"]): ArticleTemplate<string> => ({
      ...base,
      layout,
    });
    const articleError =
      "模板布局无效：red-government 的 article 必须各包含一次 title、summary、intro、sections 槽位。";
    const sectionError =
      "模板布局无效：red-government 的 section 必须各包含一次 heading、body 槽位。";
    const fixtures: Array<{ template: ArticleTemplate<string>; error: string }> = [
      {
        template: withLayout({ ...base.layout, article: articleMissing }),
        error: articleError,
      },
      {
        template: withLayout({ ...base.layout, article: articleDuplicate }),
        error: articleError,
      },
      {
        template: withLayout({
          ...base.layout,
          article: articleUnexpected as unknown as TemplateDefinition["layout"]["article"],
        }),
        error: articleError,
      },
      {
        template: withLayout({ ...base.layout, section: sectionMissing }),
        error: sectionError,
      },
      {
        template: withLayout({ ...base.layout, section: sectionDuplicate }),
        error: sectionError,
      },
      {
        template: withLayout({
          ...base.layout,
          section: sectionUnexpected as unknown as TemplateDefinition["layout"]["section"],
        }),
        error: sectionError,
      },
    ];

    for (const fixture of fixtures) {
      expect(() => validateTemplateLayout(fixture.template)).toThrowError(fixture.error);
    }
  });

  it("rejects an unknown template id with the exact error", async () => {
    await expect(loadTemplate("unknown" as TemplateId)).rejects.toThrow("未知模板：unknown");
  });
});
