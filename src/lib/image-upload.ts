import type { UploadOptions } from "@milkdown/kit/plugin/upload";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;

export type ImageUploadState =
  | { kind: "start" | "success"; count: number }
  | { kind: "error"; message: string };

const allowedImageTypes: Record<string, true> = {
  "image/png": true,
  "image/jpeg": true,
  "image/gif": true,
  "image/webp": true,
};

export function getImageValidationError(
  files: readonly Pick<File, "name" | "type" | "size">[],
): string | null {
  for (const file of files) {
    const name = file.name || "未命名文件";
    if (!Object.hasOwn(allowedImageTypes, file.type)) {
      return `不支持图片格式：${name}`;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return `图片“${name}”超过 5 MB，未插入。`;
    }
  }

  return null;
}

function readFileAsDataUrl(file: File): Promise<string> {
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  const reader = new FileReader();
  const errorMessage = `图片读取失败：${file.name || "未命名文件"}`;
  const rejectRead = () => reject(new Error(errorMessage));

  reader.addEventListener("load", () => {
    if (typeof reader.result === "string") {
      resolve(reader.result);
    } else {
      reject(new Error(errorMessage));
    }
  });
  reader.addEventListener("error", rejectRead);
  reader.addEventListener("abort", rejectRead);
  reader.readAsDataURL(file);

  return promise;
}

export function createBase64Uploader(
  onState: (state: ImageUploadState) => void,
): UploadOptions["uploader"] {
  return async (files, schema) => {
    const fileList = Array.from(files);
    onState({ kind: "start", count: fileList.length });

    const validationError = getImageValidationError(fileList);
    if (validationError) {
      onState({ kind: "error", message: validationError });
      throw new Error(validationError);
    }

    try {
      const dataUrls = await Promise.all(fileList.map((file) => readFileAsDataUrl(file)));
      const imageNodes = dataUrls.map((dataUrl, index) =>
        schema.nodes.image.create({
          src: dataUrl,
          alt: fileList[index]?.name || "粘贴图片",
        }),
      );
      onState({ kind: "success", count: imageNodes.length });
      return imageNodes;
    } catch (error) {
      const failure = error instanceof Error ? error : new Error(String(error));
      onState({ kind: "error", message: failure.message });
      throw failure;
    }
  };
}
