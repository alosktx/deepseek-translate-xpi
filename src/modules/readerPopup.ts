import { translateTextStream } from "./translate";

export function registerReaderPopup() {
  Zotero.Reader.registerEventListener(
    "renderTextSelectionPopup",
    async (event) => {
      const { reader, doc, params, append } = event;
      const selectedText = params.annotation.text.trim();
      if (!selectedText || selectedText.length < 1) return;

      // Remove popup width constraint
      const popup = doc.querySelector(".selection-popup") as HTMLDivElement;
      if (popup) popup.style.maxWidth = "none";

      // Build inline UI
      const container = buildInlineUI(doc, reader._instanceID);
      append(container);

      const textarea = doc.getElementById(
        `dst-${reader._instanceID}-text`,
      ) as HTMLTextAreaElement;
      const loadingEl = doc.getElementById(
        `dst-${reader._instanceID}-loading`,
      ) as HTMLElement;
      const copyBtn = doc.getElementById(
        `dst-${reader._instanceID}-copy`,
      ) as HTMLElement;

      // Auto-translate immediately
      loadingEl.style.display = "block";
      textarea.hidden = true;
      copyBtn.style.display = "none";

      await translateTextStream(selectedText, {
        onToken: (text) => {
          loadingEl.style.display = "none";
          textarea.hidden = false;
          textarea.value = text;
          autoGrow(textarea);
        },
        onDone: (text) => {
          loadingEl.style.display = "none";
          textarea.hidden = false;
          textarea.value = text;
          autoGrow(textarea);
          copyBtn.style.display = "inline-block";
        },
        onError: (error) => {
          loadingEl.style.display = "none";
          textarea.hidden = false;
          textarea.value = error;
          textarea.style.color = "#e74c3c";
        },
      });
    },
    addon.data.config.addonID,
  );
}

function buildInlineUI(doc: Document, instanceID: number): HTMLElement {
  const frag = doc.createDocumentFragment() as any;

  // Divider
  const div = doc.createElement("div");
  div.style.cssText =
    "border-top:1px solid var(--color-secondary); margin-top:6px; padding-top:2px; width:100%;";

  // Header
  const header = doc.createElement("div");
  header.style.cssText =
    "color:#4a90d9; font-weight:600; font-size:11px;";
  header.textContent = "DeepSeek 翻译";
  div.appendChild(header);

  // Loading
  const loading = doc.createElement("div");
  loading.id = `dst-${instanceID}-loading`;
  loading.style.cssText = "padding:4px 0; color:#999;";
  loading.textContent = "翻译中...";
  div.appendChild(loading);

  // Textarea
  const ta = doc.createElement("textarea");
  ta.id = `dst-${instanceID}-text`;
  ta.readOnly = true;
  ta.rows = 2;
  ta.hidden = true;
  ta.style.cssText =
    "display:block; width:100%; box-sizing:border-box; min-height:36px; margin:4px 0 0; padding:6px; border:1px solid var(--color-secondary); border-radius:6px; background:var(--color-sidepane); font:inherit; font-size:13px; line-height:1.6; color:#333; resize:both; overflow:auto; white-space:pre-wrap;";
  div.appendChild(ta);

  // Copy button
  const copy = doc.createElement("button");
  copy.id = `dst-${instanceID}-copy`;
  copy.textContent = "复制译文";
  copy.style.cssText =
    "display:none; margin-top:4px; padding:2px 10px; background:#4a90d9; color:#fff; border:none; border-radius:3px; font-size:11px; cursor:pointer;";
  copy.addEventListener("click", (e) => {
    e.stopPropagation();
    new ztoolkit.Clipboard().addText(ta.value, "text/plain").copy();
    copy.textContent = "已复制";
    setTimeout(() => (copy.textContent = "复制译文"), 1500);
  });
  div.appendChild(copy);

  // Double-click to select all + copy
  ta.addEventListener("dblclick", () => {
    ta.select();
    new ztoolkit.Clipboard().addText(ta.value, "text/plain").copy();
  });

  // Prevent popup close on interaction
  ta.addEventListener("pointerup", (e) => e.stopPropagation());

  frag.appendChild(div);
  return frag;
}

/**
 * Grow textarea to fit content exactly.
 * Uses scrollHeight which is reliable in Gecko.
 */
function autoGrow(ta: HTMLTextAreaElement) {
  ta.style.height = "auto";
  const newH = Math.min(ta.scrollHeight, 500);
  ta.style.height = `${newH}px`;
}

export function cleanup() {}
