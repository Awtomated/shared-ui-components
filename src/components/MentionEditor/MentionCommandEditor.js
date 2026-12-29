import { forwardRef, useEffect, useImperativeHandle, useMemo } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { useSharedStyles } from "../../styles/useSharedStyles";
import { createMentionExtension } from "./mentionExtension";
import { ModuleChip } from "./moduleChipExtension";
import { EntityChip } from "./entityChipExtension";
import { EntityLink } from "./entityLinkExtension";
import { createSlashCommandExtension } from "./slashCommandExtension";
import { createRichTextExtensions } from "../RichTextFormattingToolbar/extensions";
import {
  docJSONToStructured,
  EMPTY_DESCRIPTION_VALUE,
} from "./mentionSerializer";

/**
 * Rich text description field with "@" mention (people picker) and "/"
 * command (module -> entity picker) support. Stores structured content
 * ({ content: [...], plainText }) instead of a plain string - see
 * mentionSerializer.js for the shape.
 *
 * This component renders UI and emits `onChange` only - it has no built-in
 * notion of who "@" resolves to or what modules/entities "/" links against.
 * Wire those in via:
 *   - searchMentions(query) => Promise<groups[]> | groups[], each group
 *     { entityType, label, items: [{ id, label, email? }] } - powers "@".
 *   - searchModules(query) => [{ moduleKey, label, icon }] - powers the
 *     first "/" (module picker).
 *   - getEntityProvider(moduleKey) => { isEmpty, load(query) => Promise<[{id,label}]> }
 *     - powers the second "/" (entity picker scoped to the chosen module).
 *   - onNavigateEntity({ moduleKey, entityId, entityLabel }) - called when an
 *     inserted entityLink (Insert Link button) or entityChip ("/" command) is
 *     clicked. This package has no visibility into a host app's route table,
 *     so it only forwards the click; the host decides how/where to navigate.
 *   - accentColor - hex/css color for mention & chip text, since Tiptap's
 *     renderHTML runs outside React and can't read a theme hook.
 * Any of these can be omitted if a host app only needs a subset (e.g. just
 * "@" mentions, no "/" commands) - the missing trigger simply renders empty
 * results instead of erroring.
 *
 * A ref exposes `insertText(text)`, inserting plain text at the current
 * cursor position (falling back to the end of the doc if the editor never
 * had focus) - e.g. for an emoji-picker button that lives outside the
 * editor and can't reach Tiptap's own command API otherwise -
 * `insertEntityLink({ moduleKey, moduleLabel, entityId, entityLabel })`,
 * inserting a clickable entityLink node (the Composer's "Insert link" button
 * calls this after entityPickerPopup.js resolves a picked entity), and
 * `getEditor()`, returning the live Tiptap `Editor` instance for anything
 * that needs the real command API, such as RichTextFormattingToolbar or
 * entityPickerPopup.js (which needs a live editor to anchor its
 * ReactRenderer). `onEditorReady(editor)` fires once the instance exists,
 * for callers that need it via state/props instead of imperatively through
 * the ref.
 *
 * Bold/italic/strike/underline/lists/checklist/alignment/font-family are
 * enabled so RichTextFormattingToolbar has matching extensions to drive -
 * see createRichTextExtensions in ../RichTextFormattingToolbar/extensions.js.
 * Headings/blockquote/code-block/horizontal-rule stay off; this editor is
 * only meant for the single-paragraph-style note/comment body, not a full
 * document.
 */
const MentionCommandEditor = forwardRef(function MentionCommandEditor({
  value,
  onChange,
  onBlur,
  onEditorReady,
  error,
  helperText,
  placeholder,
  searchMentions,
  searchModules,
  getEntityProvider,
  onNavigateEntity,
  accentColor,
  minHeight = "24px",
}, ref) {
  useSharedStyles();
  const extensions = useMemo(
    () => [
      StarterKit.configure({
        code: false,
        codeBlock: false,
        blockquote: false,
        heading: false,
        horizontalRule: false,
        dropcursor: false,
        gapcursor: false,
      }),
      Placeholder.configure({ placeholder }),
      ...createRichTextExtensions(),
      createMentionExtension({ searchMentions, accentColor }),
      accentColor ? ModuleChip.configure({ accentColor }) : ModuleChip,
      EntityChip.configure({
        onNavigateEntity,
        ...(accentColor ? { accentColor } : {}),
      }),
      EntityLink.configure({
        onNavigateEntity,
        ...(accentColor ? { accentColor } : {}),
      }),
      createSlashCommandExtension({ searchModules, getEntityProvider }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [placeholder, searchMentions, searchModules, getEntityProvider, onNavigateEntity, accentColor]
  );

  const editor = useEditor({
    extensions,
    content: "",
    onUpdate: ({ editor: editorInstance }) => {
      onChange(docJSONToStructured(editorInstance.getJSON()));
    },
    onBlur: () => onBlur?.(),
  });

  // Tiptap is uncontrolled internally, so when the surrounding form resets
  // (modal close/reopen) we have to clear the editor's own state by hand.
  useEffect(() => {
    if (editor && value === EMPTY_DESCRIPTION_VALUE && !editor.isEmpty) {
      editor.commands.clearContent();
    }
  }, [editor, value]);

  useEffect(() => () => editor?.destroy(), [editor]);

  useEffect(() => {
    if (editor) onEditorReady?.(editor);
  }, [editor, onEditorReady]);

  useImperativeHandle(ref, () => ({
    insertText: (text) => {
      if (!editor) return;
      editor.chain().focus().insertContent(text).run();
    },
    insertEntityLink: (payload) => {
      if (!editor) return;
      editor
        .chain()
        .focus()
        .insertContent({ type: "entityLink", attrs: payload })
        .run();
    },
    getEditor: () => editor,
  }), [editor]);

  return (
    <div>
      <div
        className="awt-sui-editor"
        style={{
          "--awt-sui-min-height":
            typeof minHeight === "number" ? `${minHeight}px` : minHeight,
        }}
      >
        <EditorContent editor={editor} />
      </div>
      {error && <p className="awt-sui-error">{helperText}</p>}
    </div>
  );
});

export default MentionCommandEditor;
