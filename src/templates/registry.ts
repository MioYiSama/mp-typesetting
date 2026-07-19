import type { TemplateDefinition } from "./types";

export interface TemplateRegistration {
  id: string;
  name: string;
  load: () => Promise<TemplateDefinition>;
}

export const templateRegistry = [
  {
    id: "red-government",
    name: "红色政务风",
    load: () => import("./red-government.template").then((module) => module.default),
  },
  {
    id: "campus-fresh",
    name: "校园清新风",
    load: () => import("./campus-fresh.template").then((module) => module.default),
  },
  {
    id: "tech-blue",
    name: "科技蓝",
    load: () => import("./tech-blue.template").then((module) => module.default),
  },
  {
    id: "minimal-magazine",
    name: "简约杂志风",
    load: () => import("./minimal-magazine.template").then((module) => module.default),
  },
  {
    id: "green-education",
    name: "高校赋能教研",
    load: () => import("./green-education.template").then((module) => module.default),
  },
] as const satisfies readonly TemplateRegistration[];

export type TemplateId = (typeof templateRegistry)[number]["id"];
