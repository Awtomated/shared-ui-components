import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EmojiPicker from "./EmojiPicker";
import { EMOJI_CATEGORIES } from "./emojiData";

const onSelect = jest.fn();
const onBehind = jest.fn();
const onEscapeOutside = jest.fn();

// As every caller uses it: a button that keeps itself as the anchor.
function Host() {
  const [anchor, setAnchor] = useState(null);
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div onKeyDown={(event) => event.key === "Escape" && onEscapeOutside()}>
      <button type="button" onClick={(event) => setAnchor(event.currentTarget)}>
        Emoji
      </button>
      <button type="button" onClick={onBehind}>
        Behind
      </button>
      <EmojiPicker
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        onSelect={onSelect}
      />
    </div>
  );
}

const search = () => screen.queryByPlaceholderText("Search emoji");
const closed = () => waitFor(() => expect(search()).not.toBeInTheDocument());
const open = async () => {
  const user = userEvent.setup();
  render(<Host />);
  await user.click(screen.getByText("Emoji"));
  return user;
};

describe("EmojiPicker", () => {
  beforeEach(() => jest.clearAllMocks());

  it("draws nothing while closed", () => {
    render(<Host />);
    expect(search()).not.toBeInTheDocument();
  });

  it("opens on the body with every category and emoji, the search focused", async () => {
    const { container } = render(<Host />);
    fireEvent.click(screen.getByText("Emoji"));
    expect(container).not.toContainElement(search());
    EMOJI_CATEGORIES.forEach(({ category, emojis }) => {
      expect(screen.getByText(category)).toBeInTheDocument();
      emojis.forEach(({ char }) =>
        expect(screen.getAllByText(char).length).toBeGreaterThan(0)
      );
    });
    await waitFor(() => expect(search()).toHaveFocus());
  });

  it("filters by name whatever the case, and says when nothing matches", async () => {
    const user = await open();
    await user.type(search(), "  JOY ");
    expect(screen.getByText("😂")).toBeInTheDocument();
    expect(screen.queryByText("😀")).not.toBeInTheDocument();
    await user.clear(search());
    await user.type(search(), "zzzz");
    expect(screen.getByText("No emoji found")).toBeInTheDocument();
  });

  it("clears the search with its button, shown only with a text", async () => {
    const user = await open();
    const clear = () => search().parentElement.querySelector("button");
    expect(clear()).toBeNull();
    await user.type(search(), "joy");
    await user.click(clear());
    expect(search()).toHaveValue("");
    expect(screen.getByText("😀")).toBeInTheDocument();
  });

  it("picks once, then closes and gives the focus back", async () => {
    const user = await open();
    await user.click(screen.getByText("😂"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("😂");
    await closed();
    expect(screen.getByText("Emoji")).toHaveFocus();
  });

  it("picks with the keyboard", async () => {
    const user = await open();
    await user.type(search(), "joy");
    await user.tab(); // the clear button
    await user.tab();
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith("😂");
    await closed();
  });

  it("keeps Tab inside", async () => {
    const user = await open();
    await user.type(search(), "joy");
    const popup = search().closest(".MuiPopover-root");
    for (let i = 0; i < 6; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await user.tab();
      expect(popup).toContainElement(document.activeElement);
    }
    await user.tab({ shift: true });
    expect(popup).toContainElement(document.activeElement);
  });

  it("Escape closes only the picker, not what it was opened from", async () => {
    const user = await open();
    await user.keyboard("{Escape}");
    await closed();
    expect(onEscapeOutside).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByText("Emoji")).toHaveFocus();
  });

  it("a press beside it only closes it", async () => {
    const user = await open();
    const popup = search().closest(".MuiPopover-root");
    // A sheet over the whole page takes the press.
    await user.click(popup.firstElementChild);
    await closed();
    expect(onBehind).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("keeps the search text for the next opening", async () => {
    const user = await open();
    await user.type(search(), "joy");
    await user.keyboard("{Escape}");
    await closed();
    await user.click(screen.getByText("Emoji"));
    expect(search()).toHaveValue("joy");
  });

  // main-app's side panels, dialogs and inline editors look for these names to
  // know that a press, the focus or Escape belongs to a popup opened from them.
  it("is marked as a popup for the overlays it opens over", async () => {
    await open();
    expect(search().closest(".MuiPopover-root")).not.toBeNull();
    expect(
      document.querySelector(".MuiModal-root:not([aria-hidden=true])")
    ).not.toBeNull();
  });

  // Radix's modal dialog listens on the document: it would close on Escape and
  // take the focus back from the search field.
  it("keeps Escape and focus moves from a dialog under it, only while open", async () => {
    const seen = jest.fn();
    const events = ["keydown", "focusin", "focusout"];
    const user = await open();
    const listen = (event) => {
      if (event.type !== "keydown" || event.key === "Escape") seen(event.type);
    };
    events.forEach((name) => document.addEventListener(name, listen));
    document.addEventListener("keydown", listen, true);
    await user.tab();
    await user.keyboard("{Escape}");
    await closed();
    expect(seen).not.toHaveBeenCalledWith("keydown");
    seen.mockClear();
    await user.keyboard("{Escape}");
    expect(seen).toHaveBeenCalledWith("keydown");
    events.forEach((name) => document.removeEventListener(name, listen));
    document.removeEventListener("keydown", listen, true);
  });

  it("typing in the search does not lose the focus to a dialog's focus trap", async () => {
    const user = userEvent.setup();
    render(<Host />);
    const trap = (event) => {
      if (event.target !== screen.getByText("Emoji")) screen.getByText("Emoji").focus();
    };
    document.addEventListener("focusin", trap);
    await user.click(screen.getByText("Emoji"));
    await user.type(search(), "joy");
    expect(search()).toHaveValue("joy");
    expect(search()).toHaveFocus();
    document.removeEventListener("focusin", trap);
  });
});
