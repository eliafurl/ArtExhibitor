import React, { useEffect, useRef, useState } from "react";
import { CloseIcon } from "./icons";
import CollectionsTab from "./CollectionsTab";
import CollectionEditor from "./CollectionEditor";
import { nextCollectionName } from "../utils/collections";

export const MIN_INTERVAL_SECONDS = 1;

export const BACKGROUND_PRESETS = [
  { name: "White", value: "#ffffff" },
  { name: "Light gray", value: "#e5e5e5" },
  { name: "Dark gray", value: "#262626" },
  { name: "Black", value: "#000000" },
];

const TABS = [
  { id: "wallets", label: "Wallets" },
  { id: "display", label: "Display" },
  { id: "collections", label: "Collections" },
];

function ControlPanel({
  onAddWallet,
  onRemoveWallet,
  onUpdateSettings,
  onClose,
  wallets,
  interval,
  background,
  collections = [],
  walletNFTs = [],
  nftsLoading = false,
  onCreateCollection,
  onUpdateCollection,
  onRenameCollection,
  onToggleCollection,
  onDeleteCollection,
}) {
  const [tab, setTab] = useState("wallets");
  // The collection being edited: { id } for an existing one, { id: null } for a new one.
  const [editing, setEditing] = useState(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  // Escape leaves the collection editor first, then closes the panel.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (editing) setEditing(null);
      else onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [editing, onClose]);

  const editedCollection = editing?.id ? collections.find((c) => c.id === editing.id) : null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-start justify-center px-6 ${editing ? "pt-[5vh]" : "pt-[22vh]"}`}
      // Clicking the empty area around the panel closes it, except while editing a
      // collection, where a stray click would throw away the selection.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !editing) onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="control-panel-title"
        tabIndex={-1}
        className={`relative flex w-full flex-col rounded-[2rem] bg-panel px-6 pt-7 text-white shadow-2xl outline-none ${
          editing ? "max-h-[90vh] max-w-6xl pb-7 sm:px-10" : "max-w-2xl pb-9 sm:px-14"
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close control panel"
          className="absolute -right-5 top-0 flex h-10 w-10 items-center justify-center rounded-full bg-chrome text-white transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          <CloseIcon className="h-6 w-6" />
        </button>

        <h2 id="control-panel-title" className="text-center text-2xl font-medium">
          Control Panel
        </h2>

        {editing ? (
          <>
            <p className="mb-5 mt-1 text-center text-white/70">
              {editedCollection ? `Choose the NFTs in “${editedCollection.name}”` : "New collection"}
            </p>
            <CollectionEditor
              key={editing.id ?? "new"}
              isNew={!editedCollection}
              initialName={editedCollection ? editedCollection.name : nextCollectionName(collections)}
              initialItems={editedCollection ? editedCollection.items : []}
              walletNFTs={walletNFTs}
              loading={nftsLoading}
              onCancel={() => setEditing(null)}
              onSave={(data) => {
                if (editedCollection) onUpdateCollection(editedCollection.id, data);
                else onCreateCollection(data);
                setEditing(null);
              }}
            />
          </>
        ) : (
          <>
            <div role="tablist" aria-label="Control panel sections" className="mt-6 flex justify-center gap-8">
              {TABS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`tab-${id}`}
                  aria-selected={tab === id}
                  aria-controls={`panel-${id}`}
                  onClick={() => setTab(id)}
                  className={`text-lg font-medium underline-offset-4 transition hover:text-white ${
                    tab === id ? "text-white underline decoration-2" : "text-white/90"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-8">
              {tab === "wallets" && (
                <WalletsTab wallets={wallets} onAddWallet={onAddWallet} onRemoveWallet={onRemoveWallet} />
              )}
              {tab === "display" && (
                <DisplayTab interval={interval} background={background} onUpdateSettings={onUpdateSettings} />
              )}
              {tab === "collections" && (
                <CollectionsTab
                  collections={collections}
                  onNew={() => setEditing({ id: null })}
                  onEdit={(id) => setEditing({ id })}
                  onRename={onRenameCollection}
                  onToggle={onToggleCollection}
                  onDelete={onDeleteCollection}
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function WalletsTab({ wallets, onAddWallet, onRemoveWallet }) {
  const [walletInput, setWalletInput] = useState("");
  const [walletError, setWalletError] = useState("");

  const handleAddWallet = (e) => {
    e.preventDefault();
    const wallet = walletInput.trim();
    if (!wallet) return;
    if (onAddWallet(wallet) === false) {
      setWalletError("This wallet is already in the list.");
      return;
    }
    setWalletError("");
    setWalletInput("");
  };

  return (
    <div className="flex flex-col items-center">
      {wallets.length > 0 ? (
        <ul className="w-full space-y-3">
          {wallets.map((wallet) => (
            <li key={wallet} className="flex items-center justify-center gap-4 text-lg">
              <span className="min-w-0 truncate" title={wallet}>
                {wallet}
              </span>
              <button
                type="button"
                onClick={() => onRemoveWallet(wallet)}
                aria-label={`Remove ${wallet}`}
                className="shrink-0 rounded text-white/90 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                <CloseIcon className="h-6 w-6" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-white/70">No wallets yet. Add one below.</p>
      )}

      <form onSubmit={handleAddWallet} className="mt-9 flex w-full max-w-md">
        <input
          type="text"
          value={walletInput}
          onChange={(e) => {
            setWalletInput(e.target.value);
            setWalletError("");
          }}
          placeholder="Enter wallet address"
          aria-label="Wallet address"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-l-full bg-chrome px-5 py-1.5 text-xl text-ink placeholder:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        />
        <button
          type="submit"
          className="rounded-r-full border-2 border-chrome px-5 py-1 text-xl text-chrome transition hover:bg-chrome hover:text-panel focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          Add
        </button>
      </form>
      {walletError && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {walletError}
        </p>
      )}
    </div>
  );
}

function DisplayTab({ interval, background, onUpdateSettings }) {
  // Keep the raw text so the field can be cleared or edited freely.
  const [secondsInput, setSecondsInput] = useState(String(interval / 1000));
  // Follow changes made elsewhere (e.g. on a phone), unless the field already shows that value.
  useEffect(() => {
    setSecondsInput((prev) => (Math.round(Number(prev) * 1000) === interval ? prev : String(interval / 1000)));
  }, [interval]);
  const seconds = Number(secondsInput);
  const valid = secondsInput.trim() !== "" && Number.isFinite(seconds) && seconds >= MIN_INTERVAL_SECONDS;

  const handleChange = (e) => {
    const value = e.target.value;
    setSecondsInput(value);
    const next = Number(value);
    if (value.trim() !== "" && Number.isFinite(next) && next >= MIN_INTERVAL_SECONDS) {
      onUpdateSettings({ interval: Math.round(next * 1000) });
    }
  };

  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center gap-4">
        <label htmlFor="interval-input" className="text-xl font-medium">
          Interval:
        </label>
        <div className="flex">
          <input
            id="interval-input"
            type="number"
            min={MIN_INTERVAL_SECONDS}
            step="1"
            value={secondsInput}
            onChange={handleChange}
            aria-invalid={!valid}
            aria-describedby="interval-unit interval-help"
            className="w-28 rounded-l-full bg-chrome py-1 text-center text-2xl text-ink [appearance:textfield] focus:outline-none focus-visible:ring-2 focus-visible:ring-white [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <span
            id="interval-unit"
            className="flex items-center rounded-r-full border-2 border-chrome px-2 text-xl text-chrome"
          >
            s
          </span>
        </div>
      </div>
      <p id="interval-help" className={`mt-3 text-sm ${valid ? "invisible" : "text-red-300"}`}>
        Enter at least {MIN_INTERVAL_SECONDS} second.
      </p>

      <BackgroundPicker
        value={background}
        onChange={(color) => onUpdateSettings({ background: color })}
      />
    </div>
  );
}

function BackgroundPicker({ value, onChange }) {
  const current = (value || "").toLowerCase();
  const isPreset = BACKGROUND_PRESETS.some((p) => p.value === current);
  const swatch =
    "h-9 w-9 shrink-0 rounded-full border-2 border-chrome transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
  const selected = "ring-2 ring-white ring-offset-2 ring-offset-panel";

  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
      <span id="background-label" className="text-xl font-medium">
        Background:
      </span>
      <div role="radiogroup" aria-labelledby="background-label" className="flex items-center gap-3">
        {BACKGROUND_PRESETS.map(({ name, value: color }) => (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={current === color}
            aria-label={name}
            title={name}
            onClick={() => onChange(color)}
            className={`${swatch} ${current === color ? selected : ""}`}
            style={{ backgroundColor: color }}
          />
        ))}
        {/* Native color picker, styled as a swatch. Selected when the color isn't a preset. */}
        <label
          title="Custom color"
          className={`relative cursor-pointer ${swatch} ${!isPreset ? selected : ""} focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white`}
          style={{
            background: isPreset
              ? "conic-gradient(#f87171, #facc15, #4ade80, #38bdf8, #a78bfa, #f472b6, #f87171)"
              : current,
          }}
        >
          <input
            type="color"
            aria-label="Custom background color"
            value={/^#[0-9a-f]{6}$/.test(current) ? current : "#ffffff"}
            onChange={(e) => onChange(e.target.value.toLowerCase())}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}

export default ControlPanel;
