import "@milkdown/kit/prose/view/style/prosemirror.css";
import {
  commandsCtx,
  defaultValueCtx,
  Editor,
  editorViewCtx,
  editorViewOptionsCtx,
  rootCtx,
  serializerCtx,
} from "@milkdown/kit/core";
import { block, BlockProvider } from "@milkdown/kit/plugin/block";
import { clearDiffReviewCmd, diff, startDiffReviewFromDocCmd } from "@milkdown/kit/plugin/diff";
import { clipboard } from "@milkdown/kit/plugin/clipboard";
import { cursor } from "@milkdown/kit/plugin/cursor";
import { history } from "@milkdown/kit/plugin/history";
import { indent } from "@milkdown/kit/plugin/indent";
import { listener, listenerCtx } from "@milkdown/kit/plugin/listener";
import { slashFactory, SlashProvider } from "@milkdown/kit/plugin/slash";
import { streaming } from "@milkdown/kit/plugin/streaming";
import { tooltipFactory, TooltipProvider } from "@milkdown/kit/plugin/tooltip";
import { trailing } from "@milkdown/kit/plugin/trailing";
import { upload, uploadConfig } from "@milkdown/kit/plugin/upload";
import {
  createCodeBlockCommand,
  wrapInBlockquoteCommand,
  wrapInBulletListCommand,
  wrapInHeadingCommand,
  toggleEmphasisCommand,
  toggleStrongCommand,
  commonmark,
} from "@milkdown/kit/preset/commonmark";
import { gfm } from "@milkdown/kit/preset/gfm";
import type { Node } from "@milkdown/kit/prose/model";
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
const diffButtonCandidate = document.querySelector<HTMLButtonElement>("#diff-button");
const statusElementCandidate = document.querySelector<HTMLParagraphElement>("#status");

if (
  !editorElementCandidate ||
  !templateSelectCandidate ||
  !previewElementCandidate ||
  !copyButtonCandidate ||
  !diffButtonCandidate ||
  !statusElementCandidate
) {
  throw new Error("公众号 Markdown 排版初始化失败。");
}

const editorElement = editorElementCandidate;
const templateSelect = templateSelectCandidate;
const previewElement = previewElementCandidate;
const copyButton = copyButtonCandidate;
const diffButton = diffButtonCandidate;
const statusElement = statusElementCandidate;

for (const option of templateOptions) {
  const optionElement = document.createElement("option");
  optionElement.value = option.id;
  optionElement.textContent = option.name;
  templateSelect.append(optionElement);
}

templateSelect.value = "red-government";

const blockHandle = document.createElement("button");
blockHandle.type = "button";
blockHandle.className = "milkdown-block-handle";
blockHandle.setAttribute("aria-label", "拖动块");
blockHandle.title = "拖动块";
blockHandle.textContent = "⋮⋮";

const slashMenu = document.createElement("div");
slashMenu.className = "milkdown-slash-menu";
slashMenu.setAttribute("role", "listbox");
slashMenu.setAttribute("aria-label", "插入块");
slashMenu.innerHTML = `
  <button type="button" role="option" data-slash-action="heading">二级标题</button>
  <button type="button" role="option" data-slash-action="bullet">无序列表</button>
  <button type="button" role="option" data-slash-action="quote">引用</button>
  <button type="button" role="option" data-slash-action="code">代码块</button>
  <button type="button" role="option" data-slash-action="formula">公式</button>
`;

const formatTooltip = document.createElement("div");
formatTooltip.className = "milkdown-format-tooltip";
formatTooltip.setAttribute("role", "toolbar");
formatTooltip.setAttribute("aria-label", "文字格式");
formatTooltip.innerHTML = `
  <button type="button" data-format-action="strong" aria-label="加粗"><strong>B</strong></button>
  <button type="button" data-format-action="emphasis" aria-label="斜体"><em>I</em></button>
`;

const [slashSpec, slashPlugin] = slashFactory("article");
const [tooltipSpec, tooltipPlugin] = tooltipFactory("format");
let slashProvider: SlashProvider;
slashProvider = new SlashProvider({
  content: slashMenu,
  root: document.body,
  offset: 8,
  shouldShow: (view) => slashProvider.getContent(view)?.endsWith("/") ?? false,
});
const tooltipProvider = new TooltipProvider({
  content: formatTooltip,
  root: document.body,
  offset: 8,
  shouldShow: (view) => !view.state.selection.empty,
});

let currentTemplate: ArticleTemplate | null = null;
let currentMarkdown = defaultMarkdown;
let templateLoading = true;
let pendingImageUploads = 0;
let templateRequestSequence = 0;
let renderTimer: number | undefined;
let initialDocument: Node | null = null;
let diffReviewActive = false;

function updateCopyState(): void {
  copyButton.disabled =
    templateLoading || !currentTemplate || pendingImageUploads > 0 || !currentMarkdown.trim();
  diffButton.disabled = templateLoading || !initialDocument || !currentMarkdown.trim();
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
    ctx.set(block.key, {
      view: () => {
        const provider = new BlockProvider({
          ctx,
          content: blockHandle,
          root: document.body,
          getOffset: () => 8,
        });
        return {
          update: provider.update,
          destroy: provider.destroy,
        };
      },
    });
    ctx.set(slashSpec.key, {
      view: () => ({
        update: slashProvider.update,
        destroy: slashProvider.destroy,
      }),
    });
    ctx.set(tooltipSpec.key, {
      view: () => ({
        update: tooltipProvider.update,
        destroy: tooltipProvider.destroy,
      }),
    });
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
  .use(gfm)
  .use(block)
  .use(diff)
  .use(history)
  .use(cursor)
  .use(indent)
  .use(slashSpec)
  .use(slashPlugin)
  .use(streaming)
  .use(tooltipSpec)
  .use(tooltipPlugin)
  .use(trailing)
  .use(upload)
  .use(clipboard)
  .use(listener);

slashMenu.addEventListener("mousedown", (event) => {
  event.preventDefault();
});

formatTooltip.addEventListener("mousedown", (event) => {
  event.preventDefault();
});

formatTooltip.addEventListener("click", (event) => {
  const target =
    event.target instanceof HTMLElement
      ? event.target.closest<HTMLButtonElement>("[data-format-action]")
      : null;
  const action = target?.dataset.formatAction;
  if (!action) {
    return;
  }

  editor.action((ctx) => {
    const commands = ctx.get(commandsCtx);
    if (action === "strong") {
      commands.call(toggleStrongCommand.key);
    } else {
      commands.call(toggleEmphasisCommand.key);
    }
  });
});

slashMenu.addEventListener("click", (event) => {
  const target =
    event.target instanceof HTMLElement
      ? event.target.closest<HTMLButtonElement>("[data-slash-action]")
      : null;
  const action = target?.dataset.slashAction;
  if (!action) {
    return;
  }

  editor.action((ctx) => {
    const view = ctx.get(editorViewCtx);
    const { empty, from } = view.state.selection;
    if (empty && from > 0 && view.state.doc.textBetween(from - 1, from) === "/") {
      view.dispatch(view.state.tr.delete(from - 1, from));
      const commands = ctx.get(commandsCtx);
      switch (action) {
        case "heading":
          commands.call(wrapInHeadingCommand.key, 2);
          break;
        case "bullet":
          commands.call(wrapInBulletListCommand.key);
          break;
        case "quote":
          commands.call(wrapInBlockquoteCommand.key);
          break;
        case "code":
          commands.call(createCodeBlockCommand.key);
          break;
        case "formula":
          view.dispatch(view.state.tr.insertText("$x^2$"));
          break;
      }
    }
  });
  slashProvider.hide();
});

diffButton.addEventListener("click", () => {
  const baseline = initialDocument;
  if (!baseline) {
    return;
  }

  try {
    editor.action((ctx) => {
      const commands = ctx.get(commandsCtx);
      if (diffReviewActive) {
        commands.call(clearDiffReviewCmd.key);
      } else {
        commands.call(startDiffReviewFromDocCmd.key, baseline);
      }
    });
    diffReviewActive = !diffReviewActive;
    diffButton.textContent = diffReviewActive ? "关闭差异" : "查看差异";
    setStatus(diffReviewActive ? "已开启差异审阅。" : "已关闭差异审阅。");
  } catch {
    setStatus("差异审阅启动失败，请重试。");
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
    initialDocument = editor.action((ctx) => ctx.get(editorViewCtx).state.doc);
    updateCopyState();
    await requestTemplate("red-government");
  } catch {
    templateLoading = false;
    updateCopyState();
    setStatus("编辑器加载失败，请刷新页面。");
  }
}

void initialize();
