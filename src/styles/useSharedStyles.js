import { useInsertionEffect } from "react";

/*
 * The look of the parts that no longer use MUI (emoji picker, "@" and "/"
 * lists, record picker, editor body, StandaloneUnavailable), as one <style>
 * element added when the first of them is drawn.
 *
 * - Colours and fonts are main-app's design tokens (CSS variables on :root,
 *   which micro-frontends inherit from the host). The fallbacks are their
 *   values, for an app opened on its own.
 * - `@layer mui`: the place MUI's own styles have in main-app's cascade
 *   (public/assets/css-layers.css), so a screen's overrides and Tailwind
 *   classes win over these exactly as they did over MUI's.
 * - Sizes in px: a host may set its own root font size.
 */
const CSS = `
@layer mui {
.awt-sui, .awt-sui *, .awt-sui *::before { box-sizing: border-box; }
.awt-sui {
  font-family: var(--font-family-sans, Inter, system-ui, sans-serif);
  font-size: 14px;
  line-height: 20px;
  font-weight: 400;
  letter-spacing: normal;
  text-align: left;
  color: var(--popover-foreground, #1c1a22);
}
.awt-sui button { margin: 0; padding: 0; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; }
.awt-sui button:focus-visible, .awt-sui-search:focus-within {
  outline: 2px solid var(--ring, #8049cc);
  outline-offset: -1px;
}
.awt-sui-card {
  border: 1px solid var(--border, #e6e6e9);
  border-radius: 6px;
  background: var(--popover, #fff);
  box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
}
.awt-sui-muted { color: var(--muted-foreground, #6a6577); }
.awt-sui-input {
  display: block; width: 100%; min-width: 0; margin: 0; padding: 0;
  border: 0; outline: 0; background: transparent; box-shadow: none;
  font: inherit; color: inherit;
}
.awt-sui-input::placeholder { color: var(--muted-foreground, #6a6577); opacity: 1; }

/* Popover */
.awt-sui-popover { position: fixed; inset: 0; z-index: 1400; pointer-events: auto; }
.awt-sui-backdrop { position: absolute; inset: 0; touch-action: none; }
.awt-sui-popover-card {
  position: absolute; padding: 12px; outline: 0; overflow-y: auto;
  max-width: calc(100% - 32px); max-height: calc(100% - 32px);
  overscroll-behavior: contain;
  animation: awt-sui-in 0.1s ease-out;
}
@keyframes awt-sui-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .awt-sui-popover-card { animation: none; } }

/* Emoji picker */
.awt-sui-search {
  display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 10px;
  border: 1px solid var(--input, #d6d2df); border-radius: 6px;
}
.awt-sui-search > svg { flex: none; color: var(--muted-foreground, #6a6577); }
.awt-sui-search > button {
  display: flex; flex: none; align-items: center; justify-content: center;
  width: 24px; height: 24px; margin-right: -4px; border-radius: 4px;
  color: var(--muted-foreground, #6a6577);
}
.awt-sui-emojis { margin-top: 12px; max-height: 222px; overflow-y: auto; overscroll-behavior: contain; }
.awt-sui-emoji-group { margin-bottom: 12px; }
.awt-sui-heading {
  font-size: 11px; line-height: 14px; font-weight: 600; text-transform: uppercase;
  color: var(--muted-foreground, #6a6577);
}
.awt-sui-emoji-row { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.awt-sui .awt-sui-emoji { width: 32px; height: 32px; border-radius: 6px; font-size: 18px; line-height: 1; text-align: center; }
.awt-sui-search > button:hover, .awt-sui .awt-sui-emoji:hover { background: var(--accent, #f6f2fc); }
.awt-sui-none { padding: 16px 0; text-align: center; }

/* "@" and "/" lists */
.awt-sui-list { width: 260px; overflow: hidden; }
.awt-sui-scroll { padding: 4px 0; overflow-y: auto; }
.awt-sui-message { min-width: 220px; padding: 12px; }
.awt-sui .awt-sui-retry {
  margin: 8px 0 0 -8px; padding: 4px 8px; border-radius: 6px;
  font-weight: 500; color: var(--primary, #460d91);
}
.awt-sui-group { display: flex; align-items: center; padding: 0 16px; }
.awt-sui-row-slot { padding: 0 4px; }
.awt-sui-row {
  display: flex; align-items: center; gap: 8px; padding: 2px 12px;
  border-radius: 4px; cursor: pointer; user-select: none;
}
.awt-sui-row:hover, .awt-sui .awt-sui-retry:hover { background: var(--accent, #f6f2fc); }
.awt-sui-row[data-selected] { background: var(--primary-subtle, #f6f2fc); }
.awt-sui-row-icon { display: flex; flex: none; align-items: center; width: 24px; color: var(--muted-foreground, #6a6577); }
.awt-sui-row-text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.awt-sui-row-text b { font-weight: 700; color: var(--primary, #460d91); }
.awt-sui-row-email { font-size: 11px; line-height: 14px; }
/* Rows of a very long list have a fixed height: two lines, or a name and
   its e-mail. */
.awt-sui-virtual .awt-sui-row { padding-top: 0; padding-bottom: 0; }
.awt-sui-virtual .awt-sui-row-text > div:only-child {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  overflow: hidden; line-height: 18px;
}
.awt-sui-virtual .awt-sui-row-text > div:not(:only-child) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.awt-sui-skeletons { display: flex; flex-direction: column; gap: 4px; padding: 8px; }
.awt-sui-skeleton { border-radius: 6px; background: var(--muted, #f2f2f4); animation: awt-sui-pulse 2s ease-in-out infinite; }
@keyframes awt-sui-pulse { 50% { opacity: 0.5; } }
.awt-sui-picker { width: 260px; outline: 0; }
.awt-sui-picker-search { margin-bottom: 4px; padding: 8px 12px; }

/* The editor's text. :where() keeps these weaker than a screen's own
   ".x .ProseMirror" rules. */
.awt-sui-editor { font-size: 15px; }
:where(.awt-sui-editor) .ProseMirror { outline: none; min-height: var(--awt-sui-min-height); overflow-wrap: anywhere; }
:where(.awt-sui-editor) .ProseMirror p { line-height: 28px; }
:where(.awt-sui-editor) .ProseMirror ul:not([data-type="taskList"]) { list-style: disc; padding-left: 24px; }
:where(.awt-sui-editor) .ProseMirror ol { list-style: decimal; padding-left: 24px; }
:where(.awt-sui-editor) .ProseMirror ul[data-type="taskList"] { list-style: none; padding-left: 0; }
:where(.awt-sui-editor) .ProseMirror ul[data-type="taskList"] li { display: flex; align-items: flex-start; gap: 6px; }
:where(.awt-sui-editor) .ProseMirror ul[data-type="taskList"] li > label { margin-top: 6px; user-select: none; }
:where(.awt-sui-editor) .ProseMirror ul[data-type="taskList"] li > div { flex: 1; }
:where(.awt-sui-editor) .ProseMirror ul[data-type="taskList"] li[data-checked="true"] > div {
  color: var(--awt-neutral-400, #aba6b8); text-decoration: line-through;
}
:where(.awt-sui-editor) .ProseMirror p.is-editor-empty { overflow: hidden; }
:where(.awt-sui-editor) .ProseMirror p.is-editor-empty::before {
  content: attr(data-placeholder); color: var(--awt-neutral-400, #aba6b8);
  float: left; height: 0; pointer-events: none;
}
.awt-sui-error {
  margin: 3px 14px 0; font-family: var(--font-family-sans, Inter, system-ui, sans-serif);
  font-size: 12px; line-height: 16px; color: var(--destructive, #dc2626);
}

/* StandaloneUnavailable */
.awt-sui-standalone {
  display: flex; align-items: center; justify-content: center;
  min-height: 100vh; padding: 0 16px; background: var(--background, #fff);
}
.awt-sui-standalone > div { max-width: 420px; text-align: center; }
.awt-sui-standalone svg { display: block; margin: 0 auto; color: var(--warning, #b45309); }
.awt-sui-standalone h3 { margin: 16px 0 0; font-size: 40px; line-height: 44px; font-weight: 700; }
.awt-sui-standalone h6 { margin: 16px 0 0; font-size: 20px; line-height: 28px; font-weight: 600; }
.awt-sui-standalone p { margin: 16px 0 0; font-size: 16px; line-height: 24px; color: var(--muted-foreground, #6a6577); }
}
`;

let styleEl = null;

/** Adds the stylesheet above to the page, once. */
export function useSharedStyles() {
  useInsertionEffect(() => {
    if (styleEl?.isConnected) return;
    styleEl = document.createElement("style");
    styleEl.setAttribute("data-awt-shared-ui", "");
    document.head.appendChild(styleEl);
    try {
      // One rule: the whole @layer block.
      styleEl.sheet.insertRule(CSS.trim(), 0);
    } catch {
      // A test browser (jsdom) that does not know @layer: no styles there.
    }
  }, []);
}
