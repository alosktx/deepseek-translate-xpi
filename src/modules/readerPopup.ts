import { translateText } from "./translate";

/**
 * Register reader popup event listener.
 * Uses Zotero 7+ Reader API: "renderTextSelectionPopup".
 */
export function registerReaderPopup() {
  Zotero.Reader.registerEventListener(
    "renderTextSelectionPopup",
    async (event) => {
      const { reader, doc, params, append } = event;
      const selectedText = params.annotation.text.trim();

      if (!selectedText || selectedText.length < 2) return;

      // Create loading indicator
      const loadingBtn = createLoadingButton(doc);
      append(loadingBtn);

      try {
        const result = await translateText(selectedText);

        // Replace loading with result
        const resultBtn = createResultButton(doc, result, selectedText);
        loadingBtn.replaceWith(resultBtn);
      } catch (e) {
        ztoolkit.log("DeepSeek translate error:", e);
        loadingBtn.replaceWith(createErrorButton(doc, String(e)));
      }
    },
    addon.data.config.addonID,
  );
}

function createLoadingButton(doc: Document): HTMLElement {
  const btn = doc.createElement("div");
  btn.className = "deep-translate-loading";
  btn.style.cssText =
    "padding: 4px 8px; color: #666; font-size: 12px; cursor: default;";
  btn.textContent = "DeepSeek 翻译中...";
  return btn;
}

function createResultButton(
  doc: Document,
  result: string,
  source: string,
): HTMLElement {
  const container = doc.createElement("div");
  container.className = "deep-translate-result";
  container.style.cssText =
    "display: flex; align-items: center; gap: 6px; padding: 4px 8px; cursor: pointer; font-size: 12px; color: #4a90d9; border-radius: 4px;";

  const label = doc.createElement("span");
  label.textContent = "DeepSeek:[译]";
  label.style.cssText = "font-weight: 600; color: #4a90d9;";

  const preview = doc.createElement("span");
  const shortResult = result.length > 60 ? result.substring(0, 60) + "..." : result;
  preview.textContent = shortResult;
  preview.style.cssText = "color: #333;";

  container.appendChild(label);
  container.appendChild(preview);

  // Click to show full translation
  container.addEventListener("click", () => {
    showTranslationPopup(doc, source, result);
  });

  container.addEventListener("mouseover", () => {
    container.style.backgroundColor = "#f0f7ff";
  });
  container.addEventListener("mouseout", () => {
    container.style.backgroundColor = "";
  });

  return container;
}

function createErrorButton(doc: Document, error: string): HTMLElement {
  const btn = doc.createElement("div");
  btn.className = "deep-translate-error";
  btn.style.cssText = "padding: 4px 8px; color: #e74c3c; font-size: 12px;";
  btn.textContent = "翻译失败";
  btn.title = error;
  return btn;
}

function showTranslationPopup(
  doc: Document,
  source: string,
  result: string,
) {
  // Remove existing popup if any
  const existing = doc.querySelector(".deep-translate-full-popup");
  if (existing) existing.remove();

  const popup = doc.createElement("div");
  popup.className = "deep-translate-full-popup";
  popup.style.cssText = `
    position: fixed;
    top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(0,0,0,0.3);
    z-index: 99999;
    display: flex;
    align-items: center;
    justify-content: center;
  `;

  const content = doc.createElement("div");
  content.style.cssText = `
    background: #fff;
    border-radius: 12px;
    box-shadow: 0 8px 32px rgba(0,0,0,0.2);
    max-width: 600px;
    max-height: 80vh;
    width: 90%;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  `;

  // Header
  const header = doc.createElement("div");
  header.style.cssText = `
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 16px;
    background: #f5f5f5;
    border-bottom: 1px solid #ddd;
    flex-shrink: 0;
  `;
  const title = doc.createElement("span");
  title.textContent = "DeepSeek 翻译结果";
  title.style.cssText = "font-weight: 600; color: #333; font-size: 14px;";
  const closeBtn = doc.createElement("button");
  closeBtn.textContent = "\u00D7";
  closeBtn.style.cssText =
    "background: none; border: none; font-size: 20px; cursor: pointer; color: #666; padding: 0 4px; line-height: 1;";
  closeBtn.addEventListener("click", () => popup.remove());
  header.appendChild(title);
  header.appendChild(closeBtn);

  // Body
  const body = doc.createElement("div");
  body.style.cssText =
    "padding: 16px; overflow-y: auto; flex: 1; font-size: 13px; line-height: 1.8; color: #333;";

  const sourceLabel = doc.createElement("div");
  sourceLabel.style.cssText =
    "font-size: 11px; color: #999; margin-bottom: 4px;";
  sourceLabel.textContent = "原文：";

  const sourceDiv = doc.createElement("div");
  sourceDiv.textContent = source;
  sourceDiv.style.cssText =
    "margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid #eee; color: #555;";

  const resultLabel = doc.createElement("div");
  resultLabel.style.cssText =
    "font-size: 11px; color: #999; margin-bottom: 4px;";
  resultLabel.textContent = "译文：";

  const resultDiv = doc.createElement("div");
  resultDiv.textContent = result;
  resultDiv.style.cssText = "color: #222; white-space: pre-wrap;";

  body.appendChild(sourceLabel);
  body.appendChild(sourceDiv);
  body.appendChild(resultLabel);
  body.appendChild(resultDiv);

  // Footer
  const footer = doc.createElement("div");
  footer.style.cssText = `
    padding: 10px 16px;
    border-top: 1px solid #ddd;
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    background: #fafafa;
    flex-shrink: 0;
  `;

  const copyBtn = doc.createElement("button");
  copyBtn.textContent = "复制译文";
  copyBtn.style.cssText = `
    padding: 6px 16px;
    background: #4a90d9;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 12px;
  `;
  copyBtn.addEventListener("click", () => {
    new ztoolkit.Clipboard().addText(result, "text/unicode").copy();
    copyBtn.textContent = "已复制!";
    setTimeout(() => {
      copyBtn.textContent = "复制译文";
    }, 1500);
  });

  const okBtn = doc.createElement("button");
  okBtn.textContent = "关闭";
  okBtn.style.cssText = `
    padding: 6px 16px;
    background: #ddd;
    color: #333;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 12px;
  `;
  okBtn.addEventListener("click", () => popup.remove());

  footer.appendChild(copyBtn);
  footer.appendChild(okBtn);

  content.appendChild(header);
  content.appendChild(body);
  content.appendChild(footer);
  popup.appendChild(content);

  // Click backdrop to close
  popup.addEventListener("click", (e) => {
    if (e.target === popup) popup.remove();
  });

  doc.body.appendChild(popup);
}

export function cleanup() {
  // No longer need iframe listener cleanup
}
