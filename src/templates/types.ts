export type TemplateId = "red-government" | "campus-fresh" | "tech-blue" | "minimal-magazine";

export type StyleSlot =
  | "root"
  | "title"
  | "summary"
  | "sectionHeading"
  | "subsectionHeading"
  | "paragraph"
  | "strong"
  | "emphasis"
  | "image";

export type AllowedCssProperty =
  | "background-color"
  | "border"
  | "border-bottom"
  | "border-left"
  | "border-radius"
  | "box-sizing"
  | "color"
  | "display"
  | "font-family"
  | "font-size"
  | "font-style"
  | "font-weight"
  | "height"
  | "letter-spacing"
  | "line-height"
  | "margin"
  | "max-width"
  | "padding"
  | "text-align"
  | "text-indent"
  | "width";

export type InlineStyle = Partial<Record<AllowedCssProperty, string>>;

export interface ArticleTemplate {
  id: TemplateId;
  name: string;
  styles: Record<StyleSlot, InlineStyle>;
}
