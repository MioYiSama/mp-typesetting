export type TemplateId = "red-government" | "campus-fresh" | "tech-blue" | "minimal-magazine";

export type StyleSlot =
  | "root"
  | "title"
  | "summary"
  | "sectionHeading"
  | "subsectionHeading"
  | "minorHeading"
  | "paragraph"
  | "blockquote"
  | "list"
  | "listItem"
  | "strong"
  | "emphasis"
  | "del"
  | "link"
  | "code"
  | "codeBlock"
  | "table"
  | "tableHeader"
  | "tableCell"
  | "hr"
  | "image"
  | "formula";

export type AllowedCssProperty =
  | "background-color"
  | "border"
  | "border-bottom"
  | "border-top"
  | "border-collapse"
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
  | "overflow-x"
  | "padding"
  | "text-align"
  | "text-decoration"
  | "text-decoration-thickness"
  | "text-indent"
  | "vertical-align"
  | "white-space"
  | "width"
  | "word-break";

export type InlineStyle = Partial<Record<AllowedCssProperty, string>>;

export interface ArticleTemplate {
  id: TemplateId;
  name: string;
  styles: Record<StyleSlot, InlineStyle>;
}
