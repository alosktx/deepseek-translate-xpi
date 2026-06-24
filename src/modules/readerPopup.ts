import { translateTextStream } from "./translate";

/**
 * Register reader popup event listener.
 * Uses Zotero 7+ Reader API: "renderTextSelectionPopup".
 * Shows streaming translation inline below the selection popup.
 */
export function registerReaderPopup() {
  Zotero.Reader.registerEventListener(
    "renderTextSelectionPopup",
    async (event) => {
      const { reader, doc, params, append } = event;
      const selectedText = params.annotation.text.trim();

      if (!selectedText || selectedText.length < 1) return;

      // Create translation container
      const container = createTranslationContainer(doc);
      append(container);

      const loadingEl = container.querySelector(".dst-loading")! as HTMLElement;
      const resultEl = container.querySelector(".dst-result")! as HTMLElement;
      const actionsEl = container.querySelector(".dst-actions")! as HTMLElement;

      // Show loading
      loadingEl.style.display = "block";
      resultEl.style.display = "none";
      actionsEl.style.display = "none";

      let fullResult = "";

      await translateTextStream(selectedText, {
        onToken: (text) => {
          fullResult = text;
          loadingEl.style.display = "none";
          resultEl.style.display = "block";
          resultEl.textContent = text;
        },
        onDone: (text) => {
          fullResult = text;
          loadingEl.style.display = "none";
          resultEl.style.display = "block";
          resultEl.textContent = text;
          actionsEl.style.display = "flex";
        },
        onError: (error) => {
          loadingEl.style.display = "none";
          resultEl.style.display = "block";
          resultEl.textContent = error;
          resultEl.style.color = "#e74c3c";
        },
      });

      // Store result for later use
      (container as any)._translationResult = fullResult;
      (container as any)._sourceText = selectedText;
    },
    addon.data.config.addonID,
  );
}

function createTranslationContainer(doc: Document): HTMLElement {
  const container = doc.createElement("div");
  container.className = "deep-translate-container";
  container.style.cssText = `
    margin-top: 6px;
    padding: 0;
    font-size: 12px;
    line-height: 1.6;
    border-top: 1px solid var(--color-secondary);
  `;
  container.style.setProperty("box-sizing", "border-box", "important");
  container.style.setProperty("max-width", "100%", "important");
  container.style.setProperty("overflow", "hidden", "important");

  // Header
  const header = doc.createElement("div");
  header.className = "dst-header";
  header.style.cssText = `
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 4px 0 2px;
    color: #4a90d9;
    font-weight: 600;
    font-size: 11px;
  `;
  header.textContent = "DeepSeek 翻译";
  container.appendChild(header);

  // Loading indicator
  const loading = doc.createElement("div");
  loading.className = "dst-loading";
  loading.style.cssText = "padding: 4px 0; color: #999; font-style: italic;";
  container.appendChild(loading);

  // Result area (auto-grows, forces wrapping with !important)
  const result = doc.createElement("div");
  result.className = "dst-result";
  result.style.cssText = "color: #333; padding: 4px 0; cursor: pointer;";
  result.style.setProperty("white-space", "pre-wrap", "important");
  result.style.setProperty("overflow-wrap", "anywhere", "important");
  result.style.setProperty("word-break", "break-all", "important");
  result.style.setProperty("box-sizing", "border-box", "important");
  result.style.setProperty("max-width", "100%", "important");
  result.style.setProperty("overflow", "hidden", "important");
  result.style.setProperty("min-width", "0", "important");
  result.title = "点击此处查看完整翻译";
  result.addEventListener("click", () => {
    const source = (container as any)._sourceText || "";
    const resultText = (container as any)._translationResult || "";
    showTranslationPopup(doc, source, resultText);
  });
  container.appendChild(result);

  // Actions bar (copy + expand buttons)
  const actions = doc.createElement("div");
  actions.className = "dst-actions";
  actions.style.cssText = `
    display: none;
    justify-content: flex-end;
    gap: 6px;
    padding: 4px 0 2px;
    border-top: 1px solid var(--color-secondary);
    margin-top: 4px;
  `;

  const expandBtn = doc.createElement("button");
  expandBtn.textContent = "查看全文";
  expandBtn.style.cssText = `
    padding: 2px 10px;
    background: #f0f0f0;
    color: #333;
    border: 1px solid #ddd;
    border-radius: 3px;
    cursor: pointer;
    font-size: 11px;
  `;
  expandBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const source = (container as any)._sourceText || "";
    const resultText = (container as any)._translationResult || "";
    showTranslationPopup(doc, source, resultText);
  });

  const copyBtn = doc.createElement("button");
  copyBtn.textContent = "复制译文";
  copyBtn.style.cssText = `
    padding: 2px 10px;
    background: #4a90d9;
    color: white;
    border: none;
    border-radius: 3px;
    cursor: pointer;
    font-size: 11px;
  `;
  copyBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const text = (container as any)._translationResult || "";
    new ztoolkit.Clipboard().addText(text, "text/unicode").copy();
    copyBtn.textContent = "已复制";
    setTimeout(() => {
      copyBtn.textContent = "复制译文";
    }, 1500);
  });

  actions.appendChild(expandBtn);
  actions.appendChild(copyBtn);
  container.appendChild(actions);

  return container;
}

function showTranslationPopup(
  doc: Document,
  source: string,
  result: string,
) {
  const existing = doc.querySelector(".deep-translate-full-popup");
  if (existing) existing.remove();

  const overlay = doc.createElement("div");
  overlay.className = "deep-translate-full-popup";
  overlay.style.cssText = `
    position: fixed;
    top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(0,0,0,0.35);
    z-index: 99999;
    display: flex;
    align-items: center;
    justify-content: center;
  `;

  const panel = doc.createElement("div");
  panel.style.cssText = `
    background: #fff;
    border-radius: 12px;
    box-shadow: 0 8px 32px rgba(0,0,0,0.2);
    width: 90vw;
    max-width: 720px;
    max-height: 85vh;
    display: flex;
    flex-direction: column;
    overflow: hidden;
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
  title.textContent = "DeepSeek 翻译";
  title.style.cssText = "font-weight: 600; color: #333; font-size: 14px;";
  const closeBtn = doc.createElement("button");
  closeBtn.textContent = "\u00D7";
  closeBtn.style.cssText =
    "background: none; border: none; font-size: 20px; cursor: pointer; color: #666; padding: 0 4px; line-height: 1;";
  closeBtn.addEventListener("click", () => overlay.remove());
  header.appendChild(title);
  header.appendChild(closeBtn);

  // Body (scrollable)
  const body = doc.createElement("div");
  body.style.cssText = `
    padding: 16px;
    overflow-y: auto;
    flex: 1;
    font-size: 13px;
    line-height: 1.8;
    color: #333;
  `;

  const srcLabel = doc.createElement("div");
  srcLabel.style.cssText = "font-size: 11px; color: #999; margin-bottom: 4px;";
  srcLabel.textContent = "原文：";

  const srcDiv = doc.createElement("div");
  srcDiv.textContent = source;
  srcDiv.style.cssText = `
    margin-bottom: 16px;
    padding-bottom: 12px;
    border-bottom: 1px solid #eee;
    color: #555;
    white-space: pre-wrap;
    overflow-wrap: break-word;
    word-break: break-word;
  `;

  const resLabel = doc.createElement("div");
  resLabel.style.cssText = "font-size: 11px; color: #999; margin-bottom: 4px;";
  resLabel.textContent = "译文：";

  const resDiv = doc.createElement("div");
  resDiv.textContent = result;
  resDiv.style.cssText = `
    color: #222;
    white-space: pre-wrap;
    overflow-wrap: break-word;
    word-break: break-word;
  `;

  body.appendChild(srcLabel);
  body.appendChild(srcDiv);
  body.appendChild(resLabel);
  body.appendChild(resDiv);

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
    background: #4a90d9; color: white;
    border: none; border-radius: 4px;
    cursor: pointer; font-size: 12px;
  `;
  copyBtn.addEventListener("click", () => {
    new ztoolkit.Clipboard().addText(result, "text/unicode").copy();
    copyBtn.textContent = "已复制!";
    setTimeout(() => (copyBtn.textContent = "复制译文"), 1500);
  });

  const closeButton = doc.createElement("button");
  closeButton.textContent = "关闭";
  closeButton.style.cssText = `
    padding: 6px 16px;
    background: #ddd; color: #333;
    border: none; border-radius: 4px;
    cursor: pointer; font-size: 12px;
  `;
  closeButton.addEventListener("click", () => overlay.remove());

  footer.appendChild(copyBtn);
  footer.appendChild(closeButton);

  panel.appendChild(header);
  panel.appendChild(body);
  panel.appendChild(footer);
  overlay.appendChild(panel);

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.remove();
  });

  doc.body.appendChild(overlay);
}

export function cleanup() {
  // Cleanup handled by Zotero reader lifecycle
}
