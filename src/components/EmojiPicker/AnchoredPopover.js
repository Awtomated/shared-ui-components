import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useSharedStyles } from "../../styles/useSharedStyles";

const MARGIN = 16;
const GAP = 4;
const FOCUSABLE = "input, button:not([disabled])";

const clamp = (start, size, viewport) =>
  Math.max(MARGIN, Math.min(start, viewport - MARGIN - size));

/**
 * A card under `anchorEl`, kept inside the window, over a clear sheet that
 * takes the press beside it. It does what MUI's Popover did for its callers:
 * drawn on the body, focus on the first field, Tab stays inside, Escape or a
 * press outside closes only it, and the focus goes back where it was.
 *
 * MUI's class names stay on the root as markers. main-app's overlays and
 * inline editors look for them to tell that a press, the focus or Escape
 * belongs to a popup opened from them (design-system/lib/layers.js, the
 * invoice's MessageField): without them those would close under the picker.
 */
function AnchoredPopover({ anchorEl, label, onClose, children }) {
  useSharedStyles();
  const rootRef = useRef(null);
  const cardRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useLayoutEffect(() => {
    const card = cardRef.current;
    const place = () => {
      const anchor = anchorEl.getBoundingClientRect();
      card.style.top = `${clamp(anchor.bottom + GAP, card.offsetHeight, window.innerHeight)}px`;
      card.style.left = `${clamp(anchor.left, card.offsetWidth, window.innerWidth)}px`;
    };
    // Grown past the window's edge (a search was cleared): moves up. It does
    // not follow a list that got shorter.
    const keepInside = () => {
      const top = parseFloat(card.style.top);
      card.style.top = `${clamp(top, card.offsetHeight, window.innerHeight)}px`;
    };
    if (anchorEl) place();
    window.addEventListener("resize", place);
    const observer = new ResizeObserver(keepInside);
    observer.observe(card);
    return () => {
      window.removeEventListener("resize", place);
      observer.disconnect();
    };
  }, [anchorEl]);

  // A dialog under the card keeps the focus, Escape and scrolling to itself,
  // through listeners on the document (Radix's modal dialogs; MUI's focus
  // trap). While the card is open, what happens in it stops short of them.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const page = document.documentElement;
    const inside = (node) => node instanceof Node && root.contains(node);

    const onEscape = (event) => {
      // 229: Escape that ends an input method's composition.
      if (event.key !== "Escape" || event.which === 229) return;
      event.preventDefault();
      event.stopPropagation();
      onCloseRef.current();
    };
    // On <html>: after React's own listeners, before the document's.
    const onFocusMove = (event) => {
      if (inside(event.target) || inside(event.relatedTarget)) event.stopPropagation();
    };
    const onScroll = (event) => {
      event.stopPropagation();
      // The page behind does not scroll under the sheet.
      if (!cardRef.current.contains(event.target)) event.preventDefault();
    };

    window.addEventListener("keydown", onEscape, true);
    page.addEventListener("focusin", onFocusMove);
    page.addEventListener("focusout", onFocusMove);
    root.addEventListener("wheel", onScroll, { passive: false });
    root.addEventListener("touchmove", onScroll, { passive: false });
    return () => {
      window.removeEventListener("keydown", onEscape, true);
      page.removeEventListener("focusin", onFocusMove);
      page.removeEventListener("focusout", onFocusMove);
      root.removeEventListener("wheel", onScroll);
      root.removeEventListener("touchmove", onScroll);
    };
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const before = document.activeElement;
    (root.querySelector(FOCUSABLE) || cardRef.current).focus({ preventScroll: true });
    return () => {
      // Unless the pick already moved the focus on (into the editor).
      const now = document.activeElement;
      const stillHere = !now || now === document.body || root.contains(now);
      if (stillHere && before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  const keepTabInside = (event) => {
    if (event.key !== "Tab") return;
    const items = [...cardRef.current.querySelectorAll(FOCUSABLE)];
    const edge = event.shiftKey ? items[0] : items[items.length - 1];
    const active = document.activeElement;
    if (active === edge || active === cardRef.current) {
      event.preventDefault();
      (event.shiftKey ? items[items.length - 1] : items[0])?.focus();
    }
  };

  return createPortal(
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={rootRef}
      className="MuiPopover-root MuiModal-root awt-sui awt-sui-popover"
      data-layer=""
      onKeyDown={keepTabInside}
    >
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div
        className="awt-sui-backdrop"
        aria-hidden="true"
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClose}
      />
      <div
        ref={cardRef}
        className="awt-sui-card awt-sui-popover-card"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}

export default AnchoredPopover;
