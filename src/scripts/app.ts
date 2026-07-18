import "@milkdown/kit/prose/view/style/prosemirror.css";
import {
  defaultValueCtx,
  Editor,
  editorViewCtx,
  editorViewOptionsCtx,
  rootCtx,
  serializerCtx,
} from "@milkdown/kit/core";
import { commonmark } from "@milkdown/kit/preset/commonmark";
import { clipboard } from "@milkdown/kit/plugin/clipboard";
import { listener, listenerCtx } from "@milkdown/kit/plugin/listener";
import { upload, uploadConfig } from "@milkdown/kit/plugin/upload";

import defaultMarkdown from "../../examples/minimal.md?raw";
import { copyRichHtml } from "../lib/clipboard";
import { createBase64Uploader, type ImageUploadState } from "../lib/image-upload";
import { renderWechatHtml } from "../lib/render-wechat";
import { loadTemplate, templateOptions } from "../templates/catalog";
import type { ArticleTemplate, TemplateId } from "../templates/types";

const editorElementCandidate = document.querySelector<HTMLDivElement>("#editor");
const templateSelectCandidate = document.querySelector<HTMLSelectElement>("#template-select");
const previewElementCandidate = document.querySelector<HTMLDivElement>("#preview");
const copyButtonCandidate = document.querySelector<HTMLButtonElement>("#copy-button");
const statusElementCandidate = document.querySelector<HTMLParagraphElement>("#status");

if (
  !editorElementCandidate ||
  !templateSelectCandidate ||
  !previewElementCandidate ||
  !copyButtonCandidate ||
  !statusElementCandidate
) {
  throw new Error("公众号 Markdown 排版初始化失败。");
}

const editorElement = editorElementCandidate;
const templateSelect = templateSelectCandidate;
const previewElement = previewElementCandidate;
const copyButton = copyButtonCandidate;
const statusElement = statusElementCandidate;

for (const option of templateOptions) {
  const optionElement = document.createElement("option");
  optionElement.value = option.id;
  optionElement.textContent = option.name;
  templateSelect.append(optionElement);
}

templateSelect.value = "red-government";

let currentTemplate: ArticleTemplate | null = null;
let currentMarkdown = defaultMarkdown;
let templateLoading = true;
let pendingImageUploads = 0;
let templateRequestSequence = 0;
let renderTimer: number | undefined;

function updateCopyState(): void {
  copyButton.disabled =
    templateLoading || !currentTemplate || pendingImageUploads > 0 || !currentMarkdown.trim();
}

function setStatus(message: string): void {
  statusElement.textContent = message;
}

function showRenderedPreview(markdown: string, template: ArticleTemplate): void {
  currentMarkdown = markdown;

  if (!markdown.trim()) {
    previewElement.replaceChildren();
    previewElement.textContent = "请输入 Markdown 内容。";
    updateCopyState();
    return;
  }

  const rendered = renderWechatHtml(markdown, template);
  previewElement.innerHTML = rendered.html;
  updateCopyState();
}

function handleImageUploadState(state: ImageUploadState): void {
  switch (state.kind) {
    case "start":
      pendingImageUploads += 1;
      setStatus(`正在处理 ${state.count} 张图片…`);
      break;
    case "success":
      pendingImageUploads = Math.max(0, pendingImageUploads - 1);
      setStatus(`已插入 ${state.count} 张图片。`);
      break;
    case "error":
      pendingImageUploads = Math.max(0, pendingImageUploads - 1);
      setStatus(state.message);
      break;
  }
  updateCopyState();
}

async function requestTemplate(id: TemplateId): Promise<void> {
  const requestSequence = ++templateRequestSequence;
  templateLoading = true;
  setStatus("正在加载模板…");
  updateCopyState();

  try {
    const template = await loadTemplate(id);
    if (requestSequence !== templateRequestSequence) {
      return;
    }

    currentTemplate = template;
    templateLoading = false;
    showRenderedPreview(currentMarkdown, template);
    setStatus("");
  } catch {
    if (requestSequence !== templateRequestSequence) {
      return;
    }

    templateLoading = false;
    if (currentTemplate) {
      templateSelect.value = currentTemplate.id;
    }
    setStatus("模板加载失败，请重试。");
    updateCopyState();
  }
}

const uploader = createBase64Uploader(handleImageUploadState);
const editor = Editor.make()
  .config((ctx) => {
    ctx.set(rootCtx, editorElement);
    ctx.set(defaultValueCtx, defaultMarkdown);
    ctx.update(editorViewOptionsCtx, (options) => ({
      ...options,
      attributes: {
        "aria-label": "Markdown 文章编辑器",
      },
    }));
    ctx.update(uploadConfig.key, (current) => ({
      ...current,
      uploader,
      enableHtmlFileUploader: true,
    }));
    ctx.get(listenerCtx).markdownUpdated((_ctx, markdown) => {
      currentMarkdown = markdown;
      if (renderTimer !== undefined) {
        window.clearTimeout(renderTimer);
      }
      renderTimer = window.setTimeout(() => {
        if (currentTemplate) {
          showRenderedPreview(markdown, currentTemplate);
        } else {
          updateCopyState();
        }
      }, 200);
    });
  })
  .use(commonmark)
  .use(upload)
  .use(clipboard)
  .use(listener);

templateSelect.addEventListener("change", () => {
  void requestTemplate(templateSelect.value as TemplateId);
});

copyButton.addEventListener("click", () => {
  const template = currentTemplate;
  if (copyButton.disabled || !template) {
    return;
  }

  let rendered: { html: string; text: string };
  try {
    const serializedMarkdown = editor.action((ctx) =>
      ctx.get(serializerCtx)(ctx.get(editorViewCtx).state.doc),
    );
    currentMarkdown = serializedMarkdown;
    if (!serializedMarkdown.trim()) {
      showRenderedPreview(serializedMarkdown, template);
      return;
    }
    rendered = renderWechatHtml(serializedMarkdown, template);
    previewElement.innerHTML = rendered.html;
    updateCopyState();
  } catch {
    setStatus("复制失败，请重试。");
    return;
  }

  void copyRichHtml(rendered.html, rendered.text)
    .then(() => {
      setStatus("已复制，可粘贴到公众号编辑器。");
    })
    .catch((error: unknown) => {
      setStatus(error instanceof Error ? error.message : "复制失败，请重试。");
    });
});

window.addEventListener("pagehide", () => {
  void editor.destroy();
});

async function initialize(): Promise<void> {
  try {
    await editor.create();
    await requestTemplate("red-government");
  } catch {
    templateLoading = false;
    updateCopyState();
    setStatus("编辑器加载失败，请刷新页面。");
  }
}

void initialize();
