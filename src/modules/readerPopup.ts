import { translateTextStream } from "./translate";

export function registerReaderPopup() {
  Zotero.Reader.registerEventListener(
    "renderTextSelectionPopup",
    async (event) => {
      const { reader, doc, params, append } = event;
      const selectedText = params.annotation.text.trim();
      if (!selectedText || selectedText.length < 1) return;

      const popup = doc.querySelector(".selection-popup") as HTMLDivElement;
      if (popup) popup.style.maxWidth = "none";

      const uid = reader._instanceID;
      const container = buildInlineUI(doc, uid);
      append(container);

      const textarea = doc.getElementById(`dst-${uid}-text`) as HTMLTextAreaElement;
      const loadingEl = doc.getElementById(`dst-${uid}-loading`)!;
      const actionsEl = doc.getElementById(`dst-${uid}-actions`)!;

      loadingEl.style.display = "block";
      textarea.hidden = true;
      actionsEl.style.display = "none";

      await translateTextStream(selectedText, {
        onToken: (text) => {
          loadingEl.style.display = "none";
          textarea.hidden = false;
          textarea.value = text;
          autoGrowHeight(textarea);
        },
        onDone: (text) => {
          loadingEl.style.display = "none";
          textarea.hidden = false;
          textarea.value = text;
          autoGrowHeight(textarea);
          actionsEl.style.display = "flex";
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

function buildInlineUI(doc: Document, uid: number): HTMLElement {
  const frag = doc.createDocumentFragment() as any;

  const wrapper = doc.createElement("div");
  wrapper.style.cssText =
    "border-top:1px solid var(--color-secondary); margin-top:6px; padding-top:2px; width:100%;";

  // Header
  const header = doc.createElement("div");
  header.style.cssText = "color:#4a90d9; font-weight:600; font-size:11px;";
  header.textContent = "DeepSeek 翻译";
  wrapper.appendChild(header);

  // Loading
  const loading = doc.createElement("div");
  loading.id = `dst-${uid}-loading`;
  loading.style.cssText = "padding:4px 0; color:#999;";
  loading.textContent = "翻译中...";
  wrapper.appendChild(loading);

  // Textarea — fixed wide width, auto height, manual resize
  const ta = doc.createElement("textarea");
  ta.id = `dst-${uid}-text`;
  ta.readOnly = true;
  ta.rows = 4;
  ta.hidden = true;
  ta.style.cssText =
    "display:block; width:600px; min-height:60px; margin:4px 0 0; padding:8px; border:1px solid var(--color-secondary); border-radius:6px; background:var(--color-sidepane); font:inherit; font-size:13px; line-height:1.6; color:#333; resize:both; overflow:auto; white-space:pre-wrap; box-sizing:border-box;";
  wrapper.appendChild(ta);

  // Actions
  const actions = doc.createElement("div");
  actions.id = `dst-${uid}-actions`;
  actions.style.cssText =
    "display:none; justify-content:flex-end; gap:6px; margin-top:4px;";

  const copyBtn = doc.createElement("button");
  copyBtn.textContent = "复制译文";
  copyBtn.style.cssText =
    "padding:2px 10px; background:#4a90d9; color:#fff; border:none; border-radius:3px; font-size:11px; cursor:pointer;";
  copyBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    new ztoolkit.Clipboard().addText(ta.value, "text/plain").copy();
    copyBtn.textContent = "已复制";
    setTimeout(() => (copyBtn.textContent = "复制译文"), 1500);
  });
  actions.appendChild(copyBtn);
  wrapper.appendChild(actions);

  // Click textarea to open standalone popup
  ta.addEventListener("click", () => {
    showStandalonePopup(doc, ta.value);
  });

  ta.addEventListener("dblclick", () => {
    ta.select();
    new ztoolkit.Clipboard().addText(ta.value, "text/plain").copy();
  });
  ta.addEventListener("pointerup", (e) => e.stopPropagation());

  frag.appendChild(wrapper);
  return frag;
}

function autoGrowHeight(ta: HTMLTextAreaElement) {
  ta.style.height = "auto";
  ta.style.height = `${ta.scrollHeight + 6}px`;
}

function showStandalonePopup(doc: Document, result: string) {
  const existing = doc.querySelector(".dst-standalone-popup");
  if (existing) existing.remove();

  const overlay = doc.createElement("div");
  overlay.className = "dst-standalone-popup";
  overlay.style.cssText =
    "position:fixed; inset:0; background:rgba(0,0,0,.35); z-index:99999; display:flex; align-items:center; justify-content:center;";

  const panel = doc.createElement("div");
  panel.style.cssText =
    "background:#fff; border-radius:12px; box-shadow:0 8px 32px rgba(0,0,0,.2); width:90vw; max-width:720px; max-height:85vh; display:flex; flex-direction:column; overflow:hidden; resize:both; min-width:320px; min-height:200px;";

  const hdr = doc.createElement("div");
  hdr.style.cssText =
    "display:flex; justify-content:space-between; align-items:center; padding:12px 16px; background:#f5f5f5; border-bottom:1px solid #ddd; flex-shrink:0;";
  const ttl = doc.createElement("span");
  ttl.textContent = "DeepSeek 翻译";
  ttl.style.cssText = "font-weight:600; color:#333; font-size:14px;";
  const cls = doc.createElement("button");
  cls.textContent = "\u00D7";
  cls.style.cssText =
    "background:none; border:none; font-size:20px; cursor:pointer; color:#666; padding:0 4px; line-height:1;";
  cls.addEventListener("click", () => overlay.remove());
  hdr.appendChild(ttl);
  hdr.appendChild(cls);

  const body = doc.createElement("div");
  body.style.cssText =
    "padding:16px; overflow-y:auto; flex:1; font-size:13px; line-height:1.8; color:#333; white-space:pre-wrap; overflow-wrap:break-word; word-break:break-word;";
  body.textContent = result;

  const ftr = doc.createElement("div");
  ftr.style.cssText =
    "padding:10px 16px; border-top:1px solid #ddd; display:flex; justify-content:flex-end; gap:8px; background:#fafafa; flex-shrink:0;";

  const copyBtn = doc.createElement("button");
  copyBtn.textContent = "复制译文";
  copyBtn.style.cssText =
    "padding:6px 16px; background:#4a90d9; color:#fff; border:none; border-radius:4px; cursor:pointer; font-size:12px;";
  copyBtn.addEventListener("click", () => {
    new ztoolkit.Clipboard().addText(result, "text/plain").copy();
    copyBtn.textContent = "已复制!";
    setTimeout(() => (copyBtn.textContent = "复制译文"), 1500);
  });

  const closeBtn = doc.createElement("button");
  closeBtn.textContent = "关闭";
  closeBtn.style.cssText =
    "padding:6px 16px; background:#ddd; color:#333; border:none; border-radius:4px; cursor:pointer; font-size:12px;";
  closeBtn.addEventListener("click", () => overlay.remove());

  ftr.appendChild(copyBtn);
  ftr.appendChild(closeBtn);

  panel.appendChild(hdr);
  panel.appendChild(body);
  panel.appendChild(ftr);
  overlay.appendChild(panel);

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.remove();
  });

  doc.body.appendChild(overlay);
}

export function cleanup() {}
