import { describe, expect, it } from "vite-plus/test";

import { ALLOWED_IMAGE_TYPES, getImageValidationError, MAX_IMAGE_BYTES } from "./image-upload";

describe("getImageValidationError", () => {
  it("accepts every allowed MIME type at exactly 5 MiB", () => {
    const files = ALLOWED_IMAGE_TYPES.map((type) => ({
      name: `${type.replace("image/", "")}.image`,
      type,
      size: MAX_IMAGE_BYTES,
    }));

    expect(getImageValidationError(files)).toBeNull();
  });

  it("rejects an image that exceeds 5 MiB with the exact size message", () => {
    expect(
      getImageValidationError([
        { name: "oversize.png", type: "image/png", size: MAX_IMAGE_BYTES + 1 },
      ]),
    ).toBe("图片“oversize.png”超过 5 MB，未插入。");
  });

  it("rejects SVG with the exact format message", () => {
    expect(
      getImageValidationError([{ name: "vector.svg", type: "image/svg+xml", size: 1024 }]),
    ).toBe("不支持图片格式：vector.svg");
  });

  it("returns the first validation error in clipboard order", () => {
    expect(
      getImageValidationError([
        { name: "ok.png", type: "image/png", size: 1 },
        {
          name: "oversize.jpg",
          type: "image/jpeg",
          size: MAX_IMAGE_BYTES + 1,
        },
        { name: "vector.svg", type: "image/svg+xml", size: 1 },
      ]),
    ).toBe("图片“oversize.jpg”超过 5 MB，未插入。");
  });
});
