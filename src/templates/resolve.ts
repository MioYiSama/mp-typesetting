import type { ResolvedTemplateDefinition, TemplateDefinition, TemplateTheme } from "./types";

export const defaultTemplateTheme: TemplateTheme = {
  primary: "#2B2B2B",
  secondary: "#666666",
  background: "#FFFFFF",
  surface: "#F5F5F5",
  text: "#2B2B2B",
  accent: "#999999",
};

export function resolveTemplateDefinition(
  definition: TemplateDefinition,
): ResolvedTemplateDefinition {
  const theme = definition.theme ?? defaultTemplateTheme;
  const styles =
    typeof definition.styles === "function" ? definition.styles(theme) : definition.styles;
  return { ...definition, theme, styles };
}
