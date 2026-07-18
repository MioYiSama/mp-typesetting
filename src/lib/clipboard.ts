const UNSUPPORTED_CLIPBOARD_MESSAGE =
  "当前浏览器不支持 HTML 剪贴板，请使用最新版 Chrome、Edge、Firefox 或 Safari。";

export async function copyRichHtml(html: string, text: string): Promise<void> {
  const supportsHtmlClipboard = (() => {
    if (typeof navigator === "undefined" || !navigator.clipboard) {
      return false;
    }
    if (typeof ClipboardItem === "undefined") {
      return false;
    }
    if (typeof ClipboardItem.supports !== "function") {
      return false;
    }
    try {
      return ClipboardItem.supports("text/html");
    } catch {
      return false;
    }
  })();

  if (!supportsHtmlClipboard) {
    throw new Error(UNSUPPORTED_CLIPBOARD_MESSAGE);
  }

  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      }),
    ]);
  } catch (error) {
    if (error && typeof error === "object" && "name" in error && error.name === "NotAllowedError") {
      throw new Error("复制失败：请在 HTTPS 或 localhost 页面中点击按钮并允许剪贴板权限。");
    }
    throw new Error("复制失败，请重试。");
  }
}
