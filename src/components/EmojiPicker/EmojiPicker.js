import { useMemo, useRef, useState } from "react";
import AnchoredPopover from "./AnchoredPopover";
import { EMOJI_CATEGORIES } from "./emojiData";

const ICON = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  width: 16,
  height: 16,
  "aria-hidden": true,
};

// Controlled emoji picker (anchorEl/open/onClose owned by the caller) so it
// can be triggered from more than one place (composer toolbar, a reaction "+"
// button) without each owning a copy of the popover-open state. The search
// text lives here, so it is still there at the next opening.
function EmojiPicker({ anchorEl, open, onClose, onSelect }) {
  const [query, setQuery] = useState("");
  const inputRef = useRef(null);

  const categories = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return EMOJI_CATEGORIES;
    return EMOJI_CATEGORIES.map((group) => ({
      ...group,
      emojis: group.emojis.filter((emoji) => emoji.name.includes(term)),
    })).filter((group) => group.emojis.length > 0);
  }, [query]);

  const handleSelect = (char) => {
    onSelect(char);
    onClose();
  };

  if (!open) return null;

  return (
    <AnchoredPopover anchorEl={anchorEl} label="Emoji" onClose={onClose}>
      {/* 280 with the card's padding and border. */}
      <div style={{ width: 254, maxWidth: "100%" }}>
        <div className="awt-sui-search">
          <svg {...ICON}>
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            className="awt-sui-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search emoji"
            aria-label="Search emoji"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                inputRef.current.focus();
              }}
            >
              <svg {...ICON}>
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
        <div className="awt-sui-emojis">
          {categories.map((group) => (
            <div key={group.category} className="awt-sui-emoji-group">
              <div className="awt-sui-heading">{group.category}</div>
              <div className="awt-sui-emoji-row">
                {group.emojis.map((emoji) => (
                  <button
                    key={emoji.char}
                    type="button"
                    className="awt-sui-emoji"
                    onClick={() => handleSelect(emoji.char)}
                  >
                    {emoji.char}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {categories.length === 0 && (
            <div className="awt-sui-none awt-sui-muted">No emoji found</div>
          )}
        </div>
      </div>
    </AnchoredPopover>
  );
}

export default EmojiPicker;
