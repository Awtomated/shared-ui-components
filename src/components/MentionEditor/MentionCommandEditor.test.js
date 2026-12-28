import { createRef } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import MentionCommandEditor from "./MentionCommandEditor";
import { openEntityPickerPopup } from "./entityPickerPopup";
import { EMPTY_DESCRIPTION_VALUE } from "./mentionSerializer";

const MODULES = [{ moduleKey: "project", label: "Project" }, { moduleKey: "task", label: "Task" }];
const searchModules = (q) => MODULES.filter(({ label }) => label.toLowerCase().includes(q.toLowerCase()));
const getEntityProvider = () => ({ isEmpty: false, load: async (q) => [{ id: 7, label: "BMW", code: "P-7" }, { id: 8, label: "Audi" }].filter(({ label }) => label.toLowerCase().includes(q.toLowerCase())) });
const searchMentions = () => [{ entityType: "user", label: "Users", items: [{ id: 1, label: "Ana" }] }];
const onChange = jest.fn();

const mount = async (props) => {
  const ref = createRef();
  const view = render(
    <MentionCommandEditor ref={ref} value={EMPTY_DESCRIPTION_VALUE} onChange={onChange} placeholder="Write here"
      searchModules={searchModules} getEntityProvider={getEntityProvider} searchMentions={searchMentions} {...props} />
  );
  await waitFor(() => expect(ref.current.getEditor()).toBeTruthy());
  const type = (text) => act(async () => { ref.current.getEditor().commands.insertContent(text); });
  const press = (key) => act(async () => { fireEvent.keyDown(ref.current.getEditor().view.dom, { key }); });
  return { ...view, ref, type, press, editor: ref.current.getEditor() };
};
const popup = () => [...document.body.children].find((el) => el.style.zIndex === "1400");
const lastValue = () => onChange.mock.calls.at(-1)[0];

// jsdom has no selection to collapse after a mention is inserted.
beforeAll(() => {
  window.Selection.prototype.collapseToEnd = () => {};
});
beforeEach(() => jest.clearAllMocks());

describe("MentionCommandEditor", () => {
  it("@ picks a person, who is stored with id and kind", async () => {
    const { type, press } = await mount();
    await type("@");
    expect(await screen.findByText("Ana")).toBeInTheDocument();
    expect(popup()).toContainElement(screen.getByText("Ana"));
    expect(popup().style.position).toBe("absolute");
    await press("Enter");
    await waitFor(() => expect(popup()).toBeUndefined());
    expect(JSON.stringify(lastValue().content)).toMatch(/"mention"/);
    expect(lastValue().plainText).toContain("@Ana");
  });

  it("/ picks a module, a second / one of its records", async () => {
    const { type, press, editor } = await mount();
    await type("/");
    await press("Enter");
    await type("/");
    expect(await screen.findByText("BMW")).toBeInTheDocument();
    await press("ArrowDown");
    await press("Tab");
    const nodes = editor.getJSON().content[0].content;
    expect(nodes.map((n) => n.type)).toEqual(["moduleChip", "entityChip"]);
    expect(nodes[1].attrs).toMatchObject({ moduleKey: "project", entityId: 8, entityLabel: "Audi" });
  });

  it("Escape hides the list, typing on does not bring it back", async () => {
    const { type, press } = await mount();
    await type("/");
    await press("Escape");
    expect(popup().style.display).toBe("none");
    await type("t");
    expect(popup().style.display).toBe("none");
  });

  it("the list goes away with the editor", async () => {
    const { type, unmount } = await mount();
    await type("/");
    expect(popup()).toBeDefined();
    await act(async () => unmount());
    await waitFor(() => expect(popup()).toBeUndefined());
  });

  it("shows the placeholder, and the error only with one", async () => {
    const { container, rerender } = await mount({ helperText: "Required" });
    expect(container.querySelector("p.is-editor-empty")).toHaveAttribute("data-placeholder", "Write here");
    expect(screen.queryByText("Required")).not.toBeInTheDocument();
    rerender(<MentionCommandEditor value={EMPTY_DESCRIPTION_VALUE} onChange={onChange} error helperText="Required" />);
    expect(screen.getByText("Required")).toBeInTheDocument();
  });

  it("the ref inserts text and links", async () => {
    const { ref, editor } = await mount();
    act(() => ref.current.insertText("😀"));
    act(() => ref.current.insertEntityLink({ moduleKey: "task", entityId: 3, entityLabel: "Proof" }));
    expect(editor.getText()).toBe("😀Proof");
  });
});

describe("openEntityPickerPopup (Insert link)", () => {
  const firstStep = () => popup().querySelector('[tabindex="-1"]');
  const start = async () => {
    const { editor } = await mount();
    const anchorEl = document.body.appendChild(document.createElement("button"));
    let picked;
    await act(async () => { picked = openEntityPickerPopup({ anchorEl, editor, searchModules, getEntityProvider }); });
    await act(async () => { await new Promise((r) => { setTimeout(r, 5); }); });
    return { picked };
  };

  it("module by keyboard, then a searched record", async () => {
    const { picked } = await start();
    fireEvent.keyDown(firstStep(), { key: "Enter" });
    const search = await screen.findByPlaceholderText("Search Project...");
    await waitFor(() => expect(search).toHaveFocus());
    fireEvent.change(search, { target: { value: "bm" } });
    await waitFor(() => expect(popup().textContent).toBe("BMW"));
    fireEvent.keyDown(search, { key: "Enter" });
    await expect(picked).resolves.toEqual({ moduleKey: "project", moduleLabel: "Project", entityId: 7, entityCode: "P-7", entityLabel: "BMW" });
    expect(popup()).toBeUndefined();
  });

  it("Escape or a press outside gives null", async () => {
    let { picked } = await start();
    fireEvent.keyDown(firstStep(), { key: "Escape" });
    await expect(picked).resolves.toBeNull();
    ({ picked } = await start());
    fireEvent.mouseDown(document.body);
    await expect(picked).resolves.toBeNull();
  });
});
