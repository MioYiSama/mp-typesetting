import type { ArticleTemplate, ArticleLayoutSlot, LayoutNode, SectionLayoutSlot } from "./types";
import { articleLayoutSlots, sectionLayoutSlots } from "./types";
import { templateRegistry } from "./registry";
import { resolveTemplateDefinition } from "./resolve";
import type { TemplateId } from "./registry";

export interface TemplateOption {
  id: TemplateId;
  name: string;
}

export const templateOptions: TemplateOption[] = templateRegistry.map(({ id, name }) => ({
  id,
  name,
}));

function collectLayoutSlots<Slot extends string>(node: LayoutNode<Slot>, slots: string[]): void {
  if (node.kind === "slot") {
    slots.push(node.slot);
    return;
  }
  if (node.kind !== "container") {
    return;
  }

  for (const child of node.children) {
    collectLayoutSlots(child, slots);
  }
}

function validateLayoutRegion(
  template: ArticleTemplate<string>,
  region: "article" | "section",
  node: LayoutNode<ArticleLayoutSlot> | LayoutNode<SectionLayoutSlot>,
  expected: readonly string[],
): void {
  const slots: string[] = [];
  collectLayoutSlots(node, slots);
  const hasExpectedSlots =
    slots.length === expected.length &&
    expected.every((slot) => slots.filter((candidate) => candidate === slot).length === 1);

  if (!hasExpectedSlots) {
    throw new Error(
      `模板布局无效：${template.id} 的 ${region} 必须各包含一次 ${expected.join("、")} 槽位。`,
    );
  }
}

export function validateTemplateLayout(template: ArticleTemplate<string>): void {
  validateLayoutRegion(template, "article", template.layout.article, articleLayoutSlots);
  validateLayoutRegion(template, "section", template.layout.section, sectionLayoutSlots);
}

export async function loadTemplate(id: TemplateId): Promise<ArticleTemplate<TemplateId>> {
  const registration = templateRegistry.find((candidate) => candidate.id === id);

  if (!registration) {
    throw new Error(`未知模板：${id}`);
  }

  const definition = resolveTemplateDefinition(await registration.load());
  const template = {
    ...definition,
    id: registration.id,
    name: registration.name,
  } satisfies ArticleTemplate<TemplateId>;
  validateTemplateLayout(template);
  return template;
}
