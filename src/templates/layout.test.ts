import { describe, expect, it } from "vite-plus/test";

import {
  articleContainer,
  articleSlot,
  decoration,
  imageDecoration,
  sectionContainer,
  sectionSlot,
} from "./layout";
import type { ArticleLayoutSlot, LayoutNode, SectionLayoutSlot } from "./types";

describe("template layout helpers", () => {
  it("builds typed article and section trees without arbitrary tags", () => {
    const icon = decoration<ArticleLayoutSlot>(
      { viewBox: "0 0 10 10", "aria-hidden": "true" },
      '<circle cx="5" cy="5" r="4" fill="#FFFFFF" />',
    );
    const image = imageDecoration<ArticleLayoutSlot>("data:image/png;base64,AAAA", {
      display: "block",
    });
    const article = articleContainer(
      { padding: "16px" },
      [
        icon,
        image,
        articleSlot("title"),
        articleSlot("summary"),
        articleSlot("intro"),
        articleSlot("sections"),
      ],
      "section",
    );
    const section = sectionContainer(
      {},
      [sectionSlot("heading"), sectionSlot("body")] as readonly LayoutNode<SectionLayoutSlot>[],
      "section",
    );

    if (article.kind !== "container") {
      throw new Error("article helper did not create a container");
    }
    expect(article.tag).toBe("section");
    expect(article.children).toHaveLength(6);
    expect(section).toMatchObject({ kind: "container", tag: "section" });
  });
});
