import "@milkdown/crepe/theme/common/style.css";
import "@milkdown/crepe/theme/classic.css";
import { Crepe } from "@milkdown/crepe";
import defaultMarkdown from "../../examples/minimal.md?raw";
import { copyRichHtml } from "../lib/clipboard";
import { createBase64ImageUploader, type ImageUploadState } from "../lib/image-upload";
import { renderWechatHtml } from "../lib/render-wechat";
import { loadTemplate, templateOptions } from "../templates/catalog";
import type { ArticleTemplate } from "../templates/types";
import type { TemplateId } from "../templates/registry";

const workspaceElementCandidate = document.querySelector<HTMLDivElement>("#workspace");
const workspaceDividerCandidate = document.querySelector<HTMLDivElement>("#workspace-divider");
const editorPanelCandidate = document.querySelector<HTMLElement>(".editor-panel");
const editorElementCandidate = document.querySelector<HTMLDivElement>("#editor");
const templateSelectCandidate = document.querySelector<HTMLSelectElement>("#template-select");
const previewElementCandidate = document.querySelector<HTMLDivElement>("#preview");
const copyButtonCandidate = document.querySelector<HTMLButtonElement>("#copy-button");
const copyFeedbackCandidate = document.querySelector<HTMLSpanElement>("#copy-feedback");

if (
  !workspaceElementCandidate ||
  !workspaceDividerCandidate ||
  !editorPanelCandidate ||
  !editorElementCandidate ||
  !templateSelectCandidate ||
  !previewElementCandidate ||
  !copyButtonCandidate ||
  !copyFeedbackCandidate
) {
  throw new Error("公众号 Markdown 排版初始化失败。");
}

const workspace = workspaceElementCandidate;
const workspaceDivider = workspaceDividerCandidate;
const editorPanel = editorPanelCandidate;
const editorElement = editorElementCandidate;
const templateSelect = templateSelectCandidate;
const previewElement = previewElementCandidate;
const copyButton = copyButtonCandidate;
const copyFeedback = copyFeedbackCandidate;

for (const option of templateOptions) {
  const optionElement = document.createElement("option");
  optionElement.value = option.id;
  optionElement.textContent = option.name;
  templateSelect.append(optionElement);
}

templateSelect.value = "red-government";

let currentTemplate: ArticleTemplate<TemplateId> | null = null;
let currentMarkdown = defaultMarkdown;
let templateLoading = true;
let pendingImageUploads = 0;
let templateRequestSequence = 0;
let renderTimer: number | undefined;
let copyIconTimer: number | undefined;

function updateCopyState(): void {
  copyButton.disabled =
    templateLoading || !currentTemplate || pendingImageUploads > 0 || !currentMarkdown.trim();
}

function setCopyFeedback(message: string, state: "pending" | "success" | "error" | "" = ""): void {
  copyFeedback.textContent = message;
  if (state) {
    copyFeedback.dataset.state = state;
  } else {
    delete copyFeedback.dataset.state;
  }
}

function setCopyIconState(copied: boolean): void {
  if (copyIconTimer !== undefined) {
    window.clearTimeout(copyIconTimer);
    copyIconTimer = undefined;
  }

  if (!copied) {
    delete copyButton.dataset.copied;
    return;
  }

  copyButton.dataset.copied = "true";
  copyIconTimer = window.setTimeout(() => {
    delete copyButton.dataset.copied;
    copyIconTimer = undefined;
  }, 1000);
}

const minimumPanelSize = 280;

function getEditorSizeLimits(): {
  minimumEditorSize: number;
  maximumEditorSize: number;
  availableSize: number;
} | null {
  const isVertical = getComputedStyle(workspaceDivider).cursor === "row-resize";
  const dividerRect = workspaceDivider.getBoundingClientRect();
  const workspaceRect = workspace.getBoundingClientRect();
  const dividerSize = isVertical ? dividerRect.height : dividerRect.width;
  const availableSize = (isVertical ? workspaceRect.height : workspaceRect.width) - dividerSize;
  if (availableSize <= 0) {
    return null;
  }

  const minimumEditorSize = Math.min(minimumPanelSize, availableSize / 2);
  return {
    minimumEditorSize,
    maximumEditorSize: availableSize - minimumEditorSize,
    availableSize,
  };
}

function setEditorSize(size: number): void {
  const limits = getEditorSizeLimits();
  if (!limits) {
    return;
  }

  const isVertical = getComputedStyle(workspaceDivider).cursor === "row-resize";
  const nextSize = Math.min(limits.maximumEditorSize, Math.max(limits.minimumEditorSize, size));
  workspace.style.setProperty(isVertical ? "--editor-height" : "--editor-width", `${nextSize}px`);
  workspaceDivider.setAttribute(
    "aria-valuenow",
    String(Math.round((nextSize / limits.availableSize) * 100)),
  );
}

function resizeEditorFromPointer(event: PointerEvent): void {
  const isVertical = getComputedStyle(workspaceDivider).cursor === "row-resize";
  const workspaceBounds = workspace.getBoundingClientRect();
  const dividerBounds = workspaceDivider.getBoundingClientRect();
  const pointerPosition = isVertical
    ? event.clientY - workspaceBounds.top - dividerBounds.height / 2
    : event.clientX - workspaceBounds.left - dividerBounds.width / 2;
  setEditorSize(pointerPosition);
}

function updateDividerOrientation(): void {
  const isVertical = getComputedStyle(workspaceDivider).cursor === "row-resize";
  workspaceDivider.setAttribute("aria-orientation", isVertical ? "horizontal" : "vertical");
  workspaceDivider.setAttribute(
    "aria-label",
    isVertical ? "调整编辑器和预览高度" : "调整编辑器和预览宽度",
  );

  const limits = getEditorSizeLimits();
  if (!limits) {
    return;
  }

  const editorBounds = editorPanel.getBoundingClientRect();
  const currentSize = isVertical ? editorBounds.height : editorBounds.width;
  workspaceDivider.setAttribute(
    "aria-valuenow",
    String(Math.round((currentSize / limits.availableSize) * 100)),
  );
}

function showRenderedPreview(markdown: string, template: ArticleTemplate<TemplateId>): void {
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
      break;
    case "success":
      pendingImageUploads = Math.max(0, pendingImageUploads - 1);
      break;
    case "error":
      pendingImageUploads = Math.max(0, pendingImageUploads - 1);
      break;
  }
  updateCopyState();
}

async function requestTemplate(id: TemplateId): Promise<void> {
  const requestSequence = ++templateRequestSequence;
  templateLoading = true;
  updateCopyState();

  try {
    const template = await loadTemplate(id);
    if (requestSequence !== templateRequestSequence) {
      return;
    }

    currentTemplate = template;
    templateLoading = false;
    showRenderedPreview(currentMarkdown, template);
  } catch {
    if (requestSequence !== templateRequestSequence) {
      return;
    }

    templateLoading = false;
    if (currentTemplate) {
      templateSelect.value = currentTemplate.id;
    }
    updateCopyState();
  }
}

const crepe = new Crepe({
  root: editorElement,
  defaultValue: defaultMarkdown,
  featureConfigs: {
    [Crepe.Feature.ImageBlock]: {
      onUpload: createBase64ImageUploader(handleImageUploadState),
    },
  },
});

crepe.on((listener) => {
  listener.markdownUpdated((_ctx, markdown) => {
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
});

updateDividerOrientation();

let isResizing = false;

workspaceDivider.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || getComputedStyle(workspaceDivider).display === "none") {
    return;
  }

  event.preventDefault();
  workspaceDivider.focus({ preventScroll: true });
  isResizing = true;
  workspace.classList.add("is-resizing");
  workspaceDivider.setPointerCapture(event.pointerId);
  resizeEditorFromPointer(event);
});

const updateResize = (event: PointerEvent): void => {
  if (isResizing) {
    resizeEditorFromPointer(event);
  }
};

const finishResize = (event: PointerEvent): void => {
  if (!isResizing) {
    return;
  }

  isResizing = false;
  workspace.classList.remove("is-resizing");
  if (workspaceDivider.hasPointerCapture(event.pointerId)) {
    workspaceDivider.releasePointerCapture(event.pointerId);
  }
};

window.addEventListener("pointermove", updateResize);
window.addEventListener("pointerup", finishResize);
window.addEventListener("pointercancel", finishResize);

workspaceDivider.addEventListener("keydown", (event) => {
  if (getComputedStyle(workspaceDivider).display === "none") {
    return;
  }

  const limits = getEditorSizeLimits();
  if (!limits) {
    return;
  }

  const isVertical = getComputedStyle(workspaceDivider).cursor === "row-resize";
  const editorBounds = editorPanel.getBoundingClientRect();
  const currentSize =
    (isVertical ? editorBounds.height : editorBounds.width) || limits.availableSize / 2;
  const step = Math.max(24, limits.availableSize * 0.05);
  const decreaseKey = isVertical ? "ArrowUp" : "ArrowLeft";
  const increaseKey = isVertical ? "ArrowDown" : "ArrowRight";
  let nextSize: number | undefined;

  if (event.key === decreaseKey) {
    nextSize = currentSize - step;
  } else if (event.key === increaseKey) {
    nextSize = currentSize + step;
  } else if (event.key === "Home") {
    nextSize = limits.minimumEditorSize;
  } else if (event.key === "End") {
    nextSize = limits.maximumEditorSize;
  } else {
    return;
  }

  event.preventDefault();
  setEditorSize(nextSize);
});

window.addEventListener("resize", () => {
  updateDividerOrientation();

  const isVertical = getComputedStyle(workspaceDivider).cursor === "row-resize";
  const sizeProperty = isVertical ? "--editor-height" : "--editor-width";
  if (workspace.style.getPropertyValue(sizeProperty)) {
    const editorBounds = editorPanel.getBoundingClientRect();
    setEditorSize(isVertical ? editorBounds.height : editorBounds.width);
  }
});

templateSelect.addEventListener("change", () => {
  void requestTemplate(templateSelect.value as TemplateId);
});

copyButton.addEventListener("click", () => {
  const template = currentTemplate;
  if (copyButton.disabled || !template) {
    return;
  }

  setCopyIconState(true);
  setCopyFeedback("", "");

  let rendered: { html: string; text: string };
  try {
    const serializedMarkdown = crepe.getMarkdown();
    currentMarkdown = serializedMarkdown;
    if (!serializedMarkdown.trim()) {
      showRenderedPreview(serializedMarkdown, template);
      return;
    }
    rendered = renderWechatHtml(serializedMarkdown, template);
    previewElement.innerHTML = rendered.html;
    updateCopyState();
  } catch {
    setCopyIconState(false);
    setCopyFeedback("复制失败", "error");
    return;
  }

  void copyRichHtml(rendered.html, rendered.text)
    .then(() => {
      setCopyFeedback("", "");
    })
    .catch(() => {
      setCopyIconState(false);
      setCopyFeedback("复制失败", "error");
    });
});

window.addEventListener("pagehide", () => {
  void crepe.destroy();
});

async function initialize(): Promise<void> {
  try {
    await crepe.create();
    updateCopyState();
    await requestTemplate("red-government");
  } catch {
    templateLoading = false;
    updateCopyState();
  }
}

void initialize();
