# DeepSeek Translate - Zotero Plugin

A Zotero 7+ plugin that translates selected English text in the PDF reader using the DeepSeek API with streaming output.

## Build Commands

```bash
# Build the plugin (generates XPI in build/)
npm run build

# Start dev server with hot reload
npm run start

# Type check only
tsc --noEmit

# Build and release
npm run release
```

Requires Node.js >= 22. The build uses `zotero-plugin-scaffold` which produces output in `build/` and packages the XPI from there.

## Architecture

```
src/
├── index.ts          # Entry point, runs in sandbox, registers globals
├── addon.ts          # Addon class (data, hooks, api)
├── hooks.ts          # Lifecycle hooks (startup, shutdown, menu, shortcuts)
├── modules/
│   ├── translate.ts       # DeepSeek API client (streaming + non-streaming)
│   ├── readerPopup.ts     # Text selection popup in PDF reader
│   ├── preferenceScript.ts # Preferences pane setup
│   └── examples.ts        # Template examples (unused)
└── utils/
    ├── locale.ts    # i18n helpers
    ├── prefs.ts     # Zotero.Prefs wrappers
    └── ztoolkit.ts   # ZToolkit singleton factory

addon/
├── bootstrap.js            # Plugin lifecycle, chrome: registration, sandbox
├── manifest.json           # Template with __placeholders__
├── prefs.js                # Default preference values
├── locale/
│   ├── en-US/              # English FTL strings
│   └── zh-CN/              # Chinese FTL strings
└── chrome/content/
    ├── icons/              # Favicon PNGs
    ├── preferences.xhtml   # Preferences UI
    └── zoteroPane.css      # Main window styles
```

## Build Pipeline (zotero-plugin-scaffold)

1. **`zotero-plugin.config.ts`** defines build config:
   - Source dirs: `src` and `addon`
   - Output dist: `build/`
   - `define` injects `__addonName__`, `__addonID__`, `__addonRef__`, `__prefsPrefix__` etc. into template files
   - esbuild bundles `src/index.ts` → `build/addon/chrome/content/scripts/deeptranslate.js` targeting `firefox115`

2. Template replacement: Files under `addon/` with `__placeholders__` (e.g., `__addonName__`, `__prefsPrefix__`) get replaced during build.

3. XPI packaging: All files in `build/addon/` are zipped into the final XPI.

## Key Technical Details

### Plugin Lifecycle

`addon/bootstrap.js` runs in a sandboxed context. It:
- Registers `chrome://` URI via `nsIChromeRegistry`
- Loads `chrome/content/scripts/deeptranslate.js` into a sandbox with `_globalThis = ctx`
- `src/index.ts` accesses `_globalThis` to register `Zotero`, `ztoolkit`, `addon` globals
- Calls `addon.hooks.onStartup()` which triggers all initialization

### Preferences

- Default values in `addon/prefs.js` using `pref("extensions.zotero.deeptranslate.xxx", ...)`
- Runtime access via `Zotero.Prefs.get("extensions.zotero.deeptranslate.apiKey")`
- Preferences pane registered in `hooks.ts:registerPrefs()` via `Zotero.PreferencePanes.register()`
- Path must be: `rootURI + "chrome/content/preferences.xhtml"` (NOT `"content/"`)

### Text Selection (Zotero 7+ Reader API)

Use `Zotero.Reader.registerEventListener("renderTextSelectionPopup", ...)` — this is the only working approach for Zotero 7+. The event provides `{ reader, doc, params, append }` where `append()` adds DOM elements to the selection popup.

### DeepSeek API Integration

- Endpoint: `https://api.deepseek.com/chat/completions` (OpenAI-compatible)
- Streaming: `stream: true` with SSE parsing via ReadableStream
- Reads `apiKey`, `apiEndpoint`, `model`, `prompt` from Zotero prefs
- Model: `deepseek-v4-pro`

### XPI Compatibility Requirements

- `strict_min_version` must be `"7.9.9"` or lower for Zotero 7
- `strict_max_version` at least `"10.9.9"`
- Icon paths must be `chrome/content/icons/...` (not `content/icons/...`)
- `update_url` in manifest.json is auto-generated from package.json repository URL
- No `"type": "module"` in package.json (breaks Firefox 115)

### File Paths (Critical)

All `addon/` files are placed under `addon/chrome/content/` at build time. When referencing files in code:
- `rootURI + "chrome/content/..."` for runtime file paths
- `chrome://deeptranslate/content/..."` for chrome URIs

## Dependencies

- **zotero-plugin-toolkit** (^5.x): Utility library for Zotero plugins (menu, keyboard, clipboard, UI)
- **zotero-plugin-scaffold** (^0.8.x): Build system and dev tools
- **zotero-types** (^4.1.x): TypeScript type definitions for Zotero
- **esbuild**: JavaScript bundler targeting Firefox 115
