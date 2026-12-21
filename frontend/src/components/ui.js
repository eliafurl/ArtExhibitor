import React, { createContext, useContext } from "react";

/**
 * Shared building blocks for the Control Panel, following the style of the
 * Collections tab: a short status line, items as soft rounded rows, quiet icon
 * buttons, and pill-shaped buttons for actions.
 */

/**
 * True when the Control Panel fills the page (on a phone): lists then grow with
 * the page instead of scrolling inside a box.
 */
export const FullScreenContext = createContext(false);

export const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

const BUTTON_VARIANTS = {
  // The main action of a screen, e.g. "Create".
  primary: "bg-chrome font-medium text-panel hover:bg-white",
  // Secondary actions, e.g. "New collection", "Cancel".
  secondary: "border-2 border-chrome text-chrome hover:bg-chrome hover:text-panel",
  // Confirms a destructive action.
  danger: "bg-red-400 font-medium text-panel hover:bg-red-300",
};

const BUTTON_SIZES = {
  md: "px-5 py-1 text-lg",
  sm: "px-4 py-0.5 text-base",
};

/** A pill-shaped button. */
export function Button({ variant = "secondary", size = "md", icon: Icon, className = "", children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full transition disabled:cursor-not-allowed disabled:opacity-40 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${focusRing} ${className}`}
    >
      {Icon && <Icon className="h-5 w-5" />}
      {children}
    </button>
  );
}

/** A small icon-only button, muted until hovered. `label` is its accessible name. */
export function IconButton({ icon: Icon, label, danger = false, className = "", ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className={`shrink-0 rounded p-1 text-white/60 transition ${danger ? "hover:text-red-300" : "hover:text-white"} ${focusRing} ${className}`}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}

/** Classes for a light, pill-shaped text field. */
export const textField =
  "rounded-full bg-chrome px-4 py-1 text-lg text-ink placeholder:text-ink/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white";

/** The muted line at the top of a tab, saying what the tab currently does. */
export function StatusLine({ children }) {
  return <p className="text-center text-sm text-white/70">{children}</p>;
}

/**
 * Text that, when too long for its box, is cut in the middle ("0x23C3A9…F857DE")
 * instead of at the end, so both ends of a wallet address stay visible. When it
 * fits, it shows in full. Pure CSS: the head shrinks with an ellipsis, the last
 * `tail` characters never shrink. Screen readers get the whole text in one piece.
 */
export function MiddleEllipsis({ text, tail = 6, className = "" }) {
  if (text.length <= tail * 2) {
    return (
      <span className={`min-w-0 truncate ${className}`} title={text}>
        {text}
      </span>
    );
  }
  return (
    <span className={`flex min-w-0 ${className}`} title={text}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="min-w-0 truncate">
        {text.slice(0, -tail)}
      </span>
      <span aria-hidden="true" className="shrink-0">
        {text.slice(-tail)}
      </span>
    </span>
  );
}

/** A list of rows; scrolls when long. */
export function RowList({ children, label }) {
  const fullScreen = useContext(FullScreenContext);
  return (
    <ul
      aria-label={label}
      className={`mt-5 w-full space-y-2 px-1 py-1 ${fullScreen ? "" : "max-h-[40vh] overflow-y-auto"}`}
    >
      {children}
    </ul>
  );
}

/** One item in a list: a soft rounded card. */
export function Row({ children, className = "", as: Tag = "li" }) {
  return <Tag className={`flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-2.5 ${className}`}>{children}</Tag>;
}

/** Replaces a row while asking to confirm a destructive action. */
export function ConfirmRow({ question, confirmLabel, onConfirm, onCancel }) {
  return (
    <Row className="flex-wrap justify-between bg-red-500/15">
      <span className="min-w-0 truncate">{question}</span>
      <span className="flex shrink-0 gap-2">
        <Button variant="danger" size="sm" onClick={onConfirm} autoFocus>
          {confirmLabel}
        </Button>
        <Button size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </span>
    </Row>
  );
}

/**
 * A pill with a few choices side by side, one of them chosen. `options` is
 * [{ value, label }, …]; name it with `label`, or `labelledBy` (an element's id).
 */
export function ChoicePills({ name, label, labelledBy, options, value, onChange }) {
  return (
    <span
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
      className="flex rounded-full border-2 border-chrome p-0.5"
    >
      {options.map((option) => (
        <label key={option.value} className="cursor-pointer">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="peer sr-only"
          />
          <span className="block rounded-full px-3 py-0.5 text-base text-chrome transition hover:bg-white/10 peer-checked:bg-chrome peer-checked:text-panel peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white">
            {option.label}
          </span>
        </label>
      ))}
    </span>
  );
}

/** An on/off switch. */
export function Switch({ checked, disabled, label, title, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${
        checked ? "bg-emerald-400" : "bg-white/25"
      } disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
    >
      <span
        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}
