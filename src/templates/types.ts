export type StyleSlot =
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
  | "imageCaption"
  | "formula"
  | "callout";

export type AllowedCssProperty =
  | "align-items"
  | "background-color"
  | "background-image"
  | "background-position"
  | "background-size"
  | "border"
  | "border-bottom"
  | "border-top"
  | "border-collapse"
  | "border-left"
  | "border-radius"
  | "box-sizing"
  | "color"
  | "display"
  | "flex-direction"
  | "flex-wrap"
  | "font-family"
  | "font-size"
  | "font-style"
  | "font-weight"
  | "gap"
  | "height"
  | "justify-content"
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

export interface TemplateTheme {
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  text: string;
  accent: string;
}

export type TemplateStyleMap = Record<StyleSlot, InlineStyle>;
export type TemplateStyleFactory = (theme: TemplateTheme) => TemplateStyleMap;

export const articleLayoutSlots = ["title", "summary", "intro", "sections"] as const;
export const sectionLayoutSlots = ["heading", "body"] as const;

export type ArticleLayoutSlot = (typeof articleLayoutSlots)[number];
export type SectionLayoutSlot = (typeof sectionLayoutSlots)[number];
export type LayoutTag = "section" | "div";

export type LayoutNode<Slot extends string> =
  | { kind: "slot"; slot: Slot }
  | {
      kind: "container";
      tag: LayoutTag;
      style: InlineStyle;
      children: readonly LayoutNode<Slot>[];
    }
  | {
      kind: "decoration";
      tag: "svg";
      attributes: Record<string, string>;
      innerHTML: string;
    }
  | {
      kind: "image-decoration";
      src: string;
      style: InlineStyle;
    };

export interface TemplateLayout {
  article: LayoutNode<ArticleLayoutSlot>;
  section: LayoutNode<SectionLayoutSlot>;
}

export interface TemplateDefinition {
  theme?: TemplateTheme;
  styles: TemplateStyleMap | TemplateStyleFactory;
  layout: TemplateLayout;
}

export interface ResolvedTemplateDefinition extends Omit<TemplateDefinition, "styles"> {
  styles: TemplateStyleMap;
}

export interface ArticleTemplate<Id extends string> extends ResolvedTemplateDefinition {
  id: Id;
  name: string;
}
