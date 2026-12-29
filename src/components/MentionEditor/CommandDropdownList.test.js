import { createRef } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import CommandDropdownList from "./CommandDropdownList";

const MODULES = [
  { moduleKey: "project", label: "Project" },
  { moduleKey: "task", label: "Task", icon: (props) => <svg data-testid="icon" {...props} /> },
  { moduleKey: "deal", label: "Deal" },
];
const GROUPS = [
  { entityType: "user", label: "Users", items: [{ id: 1, label: "Ana Lee", email: "ana@x.co" }, { id: 2, label: "Bo" }] },
  { entityType: "vendor", label: "Vendors", items: [{ id: 1, label: "Cy" }] },
];
const searchModules = (query = "") =>
  MODULES.filter(({ label }) => label.toLowerCase().includes(query.toLowerCase()));

const command = jest.fn();
// The row's label may be split (the typed part is emphasised); an e-mail follows it.
const rowOf = (label) =>
  screen.getAllByRole("button").find((row) => row.textContent.startsWith(label));
const isSelected = (label) => {
  const row = rowOf(label);
  return row.classList.contains("Mui-selected") || row.dataset.selected === "true";
};
const mount = (props) => {
  const ref = createRef();
  const view = render(<CommandDropdownList ref={ref} command={command} searchModules={searchModules} {...props} />);
  const press = (key) => {
    let handled;
    act(() => {
      handled = ref.current.onKeyDown({ event: { key } });
    });
    return handled;
  };
  return { ...view, press };
};
const settle = (ms = 300) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

describe("modules (the first /)", () => {
  it("lists them at once, the first one marked, with the host's icon", () => {
    mount({ mode: "module" });
    expect(isSelected("Project")).toBe(true);
    expect(isSelected("Task")).toBe(false);
    expect(rowOf("Task")).toContainElement(screen.getByTestId("icon"));
    expect(screen.getByTestId("icon")).toHaveAttribute("font-size", "small");
  });

  it("↓ and ↑ go round; Enter and Tab pick", () => {
    const { press } = mount({ mode: "module" });
    expect(press("ArrowUp")).toBe(true);
    expect(isSelected("Deal")).toBe(true);
    press("ArrowDown");
    expect(isSelected("Project")).toBe(true);
    press("ArrowDown");
    expect(press("Enter")).toBe(true);
    expect(command).toHaveBeenLastCalledWith({ mode: "module", moduleKey: "task", moduleLabel: "Task" });
    press("ArrowDown");
    expect(press("Tab")).toBe(true);
    expect(command).toHaveBeenLastCalledWith({ mode: "module", moduleKey: "deal", moduleLabel: "Deal" });
  });

  it("takes Escape and leaves other keys to the editor", () => {
    const { press } = mount({ mode: "module" });
    expect(press("Escape")).toBe(true);
    expect(press("a")).toBe(false);
  });

  it("a mouse press picks and leaves the focus in the editor", () => {
    mount({ mode: "module" });
    expect(fireEvent.mouseDown(rowOf("Deal"))).toBe(false); // default prevented
    expect(command).toHaveBeenCalledWith(expect.objectContaining({ moduleKey: "deal" }));
  });

  it("emphasises the typed part of a label", () => {
    mount({ mode: "module", query: "as" });
    const part = screen.getByText("as");
    expect(rowOf("Task")).toContainElement(part);
  });

  it("reads the mode and query the / trigger reports", () => {
    mount({ items: { mode: "module" }, query: "zz" });
    expect(screen.getByText("No modules available")).toBeInTheDocument();
  });

  it("says so without a data source", () => {
    mount({ mode: "module", searchModules: undefined });
    expect(screen.getByText("No modules available")).toBeInTheDocument();
  });
});

describe("people (@)", () => {
  it("waits for typing to pause, shows placeholders, then the groups", async () => {
    const searchMentions = jest.fn(async () => GROUPS);
    const { rerender, container } = mount({ mode: "grouped", searchMentions, query: "a" });
    expect(container.firstChild).not.toBeNull();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(<CommandDropdownList mode="grouped" command={command} searchMentions={searchMentions} query="an" />);
    await settle();
    expect(searchMentions).toHaveBeenCalledTimes(1);
    expect(searchMentions).toHaveBeenCalledWith("an");
    expect(screen.getByText("Users")).toBeInTheDocument();
    expect(screen.getByText("Vendors")).toBeInTheDocument();
    expect(screen.getByText("ana@x.co")).toBeInTheDocument();
  });

  it("steps over the headers", async () => {
    const { press } = mount({ mode: "grouped", searchMentions: () => GROUPS });
    await settle();
    expect(isSelected("Bo")).toBe(false);
    press("ArrowDown");
    press("ArrowDown");
    press("Enter");
    expect(command).toHaveBeenCalledWith({ id: 1, label: "Cy", entityType: "vendor" });
  });

  it("a header is not pickable", async () => {
    mount({ mode: "grouped", searchMentions: () => GROUPS });
    await settle();
    fireEvent.mouseDown(screen.getByText("Users"));
    expect(command).not.toHaveBeenCalled();
  });

  it("says when nobody matches", async () => {
    mount({ mode: "grouped", searchMentions: () => [] });
    await settle();
    expect(screen.getByText("No results found")).toBeInTheDocument();
  });

  it("a failed search offers Retry", async () => {
    const searchMentions = jest.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValue(GROUPS);
    mount({ mode: "grouped", searchMentions });
    await settle();
    expect(screen.getByText("Something went wrong.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await settle();
    expect(screen.getByText("Users")).toBeInTheDocument();
  });
});

describe("records of a module (the second /)", () => {
  const entity = (load, isEmpty = false) => ({
    items: { mode: "entity", moduleKey: "project", moduleLabel: "Project" },
    getEntityProvider: () => ({ isEmpty, load }),
  });

  it("picks a record with its module, id, code and label", async () => {
    const { press } = mount(entity(async () => [{ id: 7, label: "BMW", code: "P-7" }]));
    await settle();
    press("Enter");
    expect(command).toHaveBeenCalledWith({
      mode: "entity", moduleKey: "project", moduleLabel: "Project",
      entityId: 7, entityCode: "P-7", entityLabel: "BMW",
    });
  });

  it("tells none found from not available yet", async () => {
    const { unmount } = mount(entity(async () => []));
    await settle();
    expect(screen.getByText("No Project found")).toBeInTheDocument();
    unmount();
    mount(entity(async () => [], true));
    await settle();
    expect(screen.getByText("Project search coming soon")).toBeInTheDocument();
  });

  it("a slow answer to an older search is dropped", async () => {
    const load = jest.fn((query) => new Promise((done) => {
      setTimeout(() => done([{ id: query, label: `hit ${query}` }]), query === "a" ? 2000 : 10);
    }));
    const props = entity(load);
    const { rerender } = mount({ ...props, query: "a" });
    await settle();
    rerender(<CommandDropdownList {...props} command={command} query="ab" />);
    await settle(3000);
    expect(rowOf("hit ab")).toBeInTheDocument();
    expect(screen.queryByText(/hit a$/)).not.toBeInTheDocument();
  });

  it("draws only part of a very long list", async () => {
    mount(entity(async () => Array.from({ length: 500 }, (_, id) => ({ id, label: `Record ${id}` }))));
    await settle();
    const drawn = screen.getAllByText(/^Record \d+$/).length;
    expect(drawn).toBeGreaterThan(3);
    expect(drawn).toBeLessThan(100);
  });
});
