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

export function readFileAsDataUrl(file: File): Promise<string> {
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

export function createBase64ImageUploader(
  onState: (state: ImageUploadState) => void,
): (file: File) => Promise<string> {
  return async (file) => {
    onState({ kind: "start", count: 1 });

    const validationError = getImageValidationError([file]);
    if (validationError) {
      onState({ kind: "error", message: validationError });
      throw new Error(validationError);
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      onState({ kind: "success", count: 1 });
      return dataUrl;
    } catch (error) {
      const failure = error instanceof Error ? error : new Error(String(error));
      onState({ kind: "error", message: failure.message });
      throw failure;
    }
  };
}
