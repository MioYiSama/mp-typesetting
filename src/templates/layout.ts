import type {
  ArticleLayoutSlot,
  InlineStyle,
  LayoutNode,
  LayoutTag,
  SectionLayoutSlot,
} from "./types";

export function slot<Slot extends string>(slotName: Slot): LayoutNode<Slot> {
  return { kind: "slot", slot: slotName };
}

export function container<Slot extends string>(
  style: InlineStyle,
  children: readonly LayoutNode<Slot>[],
  tag: LayoutTag = "div",
): LayoutNode<Slot> {
  return { kind: "container", tag, style, children };
}

export function decoration<Slot extends string>(
  attributes: Record<string, string>,
  innerHTML: string,
): LayoutNode<Slot> {
  return { kind: "decoration", tag: "svg", attributes, innerHTML };
}

export function imageDecoration<Slot extends string>(
  src: string,
  style: InlineStyle = {},
): LayoutNode<Slot> {
  return { kind: "image-decoration", src, style };
}

export function articleSlot(slotName: ArticleLayoutSlot): LayoutNode<ArticleLayoutSlot> {
  return slot(slotName);
}

export function sectionSlot(slotName: SectionLayoutSlot): LayoutNode<SectionLayoutSlot> {
  return slot(slotName);
}

export function articleContainer(
  style: InlineStyle,
  children: readonly LayoutNode<ArticleLayoutSlot>[],
  tag: LayoutTag = "div",
): LayoutNode<ArticleLayoutSlot> {
  return container(style, children, tag);
}

export function sectionContainer(
  style: InlineStyle,
  children: readonly LayoutNode<SectionLayoutSlot>[],
  tag: LayoutTag = "div",
): LayoutNode<SectionLayoutSlot> {
  return container(style, children, tag);
}
