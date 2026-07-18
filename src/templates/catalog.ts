import type { ArticleTemplate, TemplateId } from "./types";

export interface TemplateOption {
  id: TemplateId;
  name: string;
  path: string;
}

export const templateOptions: TemplateOption[] = [
  {
    id: "red-government",
    name: "红色政务风",
    path: "./red-government.template.ts",
  },
  {
    id: "campus-fresh",
    name: "校园清新风",
    path: "./campus-fresh.template.ts",
  },
  {
    id: "tech-blue",
    name: "科技蓝",
    path: "./tech-blue.template.ts",
  },
  {
    id: "minimal-magazine",
    name: "简约杂志风",
    path: "./minimal-magazine.template.ts",
  },
];

const templateLoaders = import.meta.glob("./*.template.ts", {
  import: "default",
}) as Record<string, () => Promise<ArticleTemplate>>;

export async function loadTemplate(id: TemplateId): Promise<ArticleTemplate> {
  const option = templateOptions.find((candidate) => candidate.id === id);
  const loader = option ? templateLoaders[option.path] : undefined;

  if (!option || !loader) {
    throw new Error(`未知模板：${id}`);
  }

  return loader();
}
