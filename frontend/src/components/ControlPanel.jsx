import { useEffect, useRef, useState } from "react";
import { CloseIcon, PlusIcon, RefreshIcon, TrashIcon } from "./icons";
import CollectionsTab from "./CollectionsTab";
import PlayTab from "./PlayTab";
import {
  Button,
  ChoicePills,
  ConfirmRow,
  focusRing,
  IconButton,
  MiddleEllipsis,
  Row,
  RowList,
  StatusLine,
  textField,
} from "./ui";
import CollectionEditor from "./CollectionEditor";
import { FullScreenContext } from "./FullScreenContext";
import { nextCollectionName } from "../utils/collections";
import { ALL_DETAILS, DEFAULT_SIZE, DETAILS, SIZES } from "../utils/details";

const MIN_INTERVAL_SECONDS = 1;

const BACKGROUND_PRESETS = [
  { name: "White", value: "#ffffff" },
  { name: "Light gray", value: "#e5e5e5" },
  { name: "Dark gray", value: "#262626" },
  { name: "Black", value: "#000000" },
];

const TABS = [
  { id: "wallets", label: "Wallets" },
  { id: "display", label: "Display" },
  { id: "collections", label: "Collections" },
  { id: "play", label: "Play" },
];

/**
 * The settings: a dialog over the slideshow, or with `fullScreen` the whole page
 * (on a phone, used as a remote). Without `onClose` there's no close button.
 */
function ControlPanel({
  fullScreen = false,
  onAddWallet,
  onRemoveWallet,
  onRefreshNFTs,
  onUpdateSettings,
  onClose,
  wallets,
  interval,
  background,
  details = ALL_DETAILS,
  panelSize = DEFAULT_SIZE,
  textSize = DEFAULT_SIZE,
  showPosition = true,
  videos = true,
  collections = [],
  walletNFTs = [],
  nftsLoading = false,
  playlist = [],
  paused = false,
  onSetPaused,
  onShowNow,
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

  const outer = fullScreen
    ? // The page itself. While editing, exactly one screen tall: the NFT grid
      // scrolls and the Save button stays in view.
      `flex flex-col bg-panel ${editing ? "h-[100dvh]" : "min-h-[100dvh]"}`
    : // Scrolls when the panel is taller than a short screen.
      `fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-6 pb-6 ${editing ? "pt-20" : "pt-[15vh]"}`;
  const panel = fullScreen
    ? // As wide as the desktop dialog at most (e.g. a phone held sideways); the
      // collection editor uses the full width for more tiles per row.
      `mx-auto flex min-h-0 w-full flex-1 flex-col px-4 pt-6 text-white outline-none ${
        editing ? "pb-4" : "max-w-2xl pb-8"
      }`
    : `relative flex w-full flex-col rounded-[2rem] bg-panel px-6 pt-7 text-white shadow-2xl outline-none ${
        editing ? "max-h-[calc(100vh-6rem)] max-w-6xl pb-7 sm:px-10" : "max-w-2xl pb-9 sm:px-12"
      }`;

  return (
    <FullScreenContext.Provider value={fullScreen}>
      <div
        className={outer}
        // Clicking the empty area around the panel closes it, except while editing a
        // collection, where a stray click would throw away the selection.
        onMouseDown={(e) => {
          if (!fullScreen && e.target === e.currentTarget && !editing) onClose?.();
        }}
      >
        <div
          ref={dialogRef}
          // Full screen it's the page's content, not a dialog over something else.
          role={fullScreen ? "region" : "dialog"}
          aria-modal={fullScreen ? undefined : "true"}
          aria-labelledby="control-panel-title"
          tabIndex={-1}
          className={panel}
        >
          {onClose && (
            <IconButton icon={CloseIcon} label="Close control panel" onClick={onClose} className="absolute right-5 top-5" />
          )}

          <h2 id="control-panel-title" className="text-center text-2xl font-medium">
            Control Panel
          </h2>

          {editing ? (
            <>
              <p className="mb-5 mt-1 text-center text-white/70">
                {editedCollection ? `Choose and order the NFTs in “${editedCollection.name}”` : "New collection"}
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
              <div role="tablist" aria-label="Control panel sections" className="mt-6 flex justify-center gap-4 sm:gap-8">
                {TABS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`tab-${id}`}
                    aria-selected={tab === id}
                    aria-controls={`panel-${id}`}
                    onClick={() => setTab(id)}
                    className={`rounded text-lg font-medium underline-offset-8 transition ${focusRing} ${
                      tab === id
                        ? "text-white underline decoration-emerald-400 decoration-2"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-8">
                {tab === "wallets" && (
                  <WalletsTab
                    wallets={wallets}
                    walletNFTs={walletNFTs}
                    loading={nftsLoading}
                    onAddWallet={onAddWallet}
                    onRemoveWallet={onRemoveWallet}
                    onRefreshNFTs={onRefreshNFTs}
                  />
                )}
                {tab === "display" && (
                  <DisplayTab
                    interval={interval}
                    background={background}
                    details={details}
                    panelSize={panelSize}
                    textSize={textSize}
                    showPosition={showPosition}
                    videos={videos}
                    onUpdateSettings={onUpdateSettings}
                  />
                )}
                {tab === "play" && (
                  <PlayTab
                    playlist={playlist}
                    loading={nftsLoading}
                    paused={paused}
                    onSetPaused={onSetPaused}
                    onShowNow={onShowNow}
                  />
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
    </FullScreenContext.Provider>
  );
}

// "0x23C3…857DE": enough to tell wallets apart; the full address is in the tooltip.
const shortAddress = (wallet) => (wallet.length > 14 ? `${wallet.slice(0, 6)}…${wallet.slice(-5)}` : wallet);

function WalletsTab({ wallets, walletNFTs = [], loading = false, onAddWallet, onRemoveWallet, onRefreshNFTs }) {
  const [walletInput, setWalletInput] = useState("");
  const [walletError, setWalletError] = useState("");
  const [confirming, setConfirming] = useState(null);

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
      <StatusLine>
        {wallets.length === 0
          ? "Add a wallet to show the NFTs it holds."
          : `Showing NFTs from ${wallets.length} wallet${wallets.length === 1 ? "" : "s"}.`}
      </StatusLine>

      {wallets.length > 0 ? (
        <RowList>
          {wallets.map((wallet) =>
            confirming === wallet ? (
              <ConfirmRow
                key={wallet}
                question={`Remove ${shortAddress(wallet)}?`}
                confirmLabel="Remove"
                onConfirm={() => {
                  onRemoveWallet(wallet);
                  setConfirming(null);
                }}
                onCancel={() => setConfirming(null)}
              />
            ) : (
              <Row key={wallet}>
                <MiddleEllipsis text={wallet} className="flex-1 font-mono text-base" />
                <WalletStatus group={walletNFTs.find((g) => g.wallet === wallet)} loading={loading} />
                <IconButton
                  icon={TrashIcon}
                  label={`Remove ${wallet}`}
                  title="Remove"
                  danger
                  onClick={() => setConfirming(wallet)}
                />
              </Row>
            )
          )}
        </RowList>
      ) : (
        <p className="mt-5 text-white/70">No wallets yet.</p>
      )}

      <form onSubmit={handleAddWallet} className="mt-6 flex w-full max-w-lg gap-3">
        <input
          type="text"
          value={walletInput}
          onChange={(e) => {
            setWalletInput(e.target.value);
            setWalletError("");
          }}
          placeholder="Enter wallet address"
          aria-label="Wallet address"
          aria-invalid={Boolean(walletError)}
          spellCheck={false}
          className={`min-w-0 flex-1 ${textField}`}
        />
        <Button type="submit" icon={PlusIcon}>
          Add
        </Button>
      </form>
      {walletError && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {walletError}
        </p>
      )}

      {wallets.length > 0 && <RefreshRow onRefresh={onRefreshNFTs} />}
    </div>
  );
}

/** Fetches the NFT lists again, for an NFT bought or sold a moment ago. */
function RefreshRow({ onRefresh }) {
  const [status, setStatus] = useState("idle"); // "idle", "refreshing" or "done"

  const refresh = async () => {
    if (status === "refreshing") return;
    setStatus("refreshing");
    // When it fails, a notice says why.
    setStatus((await onRefresh()) ? "done" : "idle");
  };

  return (
    <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
      <div aria-live="polite">
        <StatusLine>
          {status === "refreshing"
            ? "Checking for new NFTs…"
            : status === "done"
              ? "The NFTs are up to date."
              : "The NFTs are updated every hour."}
        </StatusLine>
      </div>
      {/* aria-disabled rather than disabled, so the button keeps the focus. */}
      <Button
        size="sm"
        icon={RefreshIcon}
        aria-disabled={status === "refreshing"}
        onClick={refresh}
        className={status === "refreshing" ? "cursor-wait opacity-40" : ""}
      >
        Refresh
      </Button>
    </div>
  );
}

/** How many NFTs a wallet holds, or why that isn't known. */
function WalletStatus({ group, loading }) {
  const base = "shrink-0 text-sm tabular-nums";
  if (group?.failed) return <span className={`${base} text-red-300`}>Couldn't load</span>;
  if (!group) return <span className={`${base} text-white/60`}>{loading ? "Loading…" : ""}</span>;
  const count = group.nfts.length;
  return (
    <span className={`${base} text-white/60`}>
      {count} NFT{count === 1 ? "" : "s"}
    </span>
  );
}

function DisplayTab({ interval, background, details, panelSize, textSize, showPosition, videos, onUpdateSettings }) {
  // Keep the raw text so the field can be cleared or edited freely.
  const [secondsInput, setSecondsInput] = useState(String(interval / 1000));
  // Follow changes made elsewhere (e.g. on a phone), unless the field already shows that value.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows a value saved elsewhere, at most once per change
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
      <StatusLine>Changes are saved and shown on every screen.</StatusLine>

      <ul className="mt-5 w-full space-y-2 px-1">
        <Row className="flex-wrap">
          <label htmlFor="interval-input" className="min-w-0 flex-1 text-lg">
            Interval
          </label>
          <input
            id="interval-input"
            type="number"
            min={MIN_INTERVAL_SECONDS}
            step="1"
            value={secondsInput}
            onChange={handleChange}
            aria-invalid={!valid}
            aria-describedby="interval-unit interval-help"
            className={`w-20 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${textField} ${
              valid ? "" : "ring-2 ring-red-300"
            }`}
          />
          <span id="interval-unit" className="w-16 text-sm text-white/60">
            seconds
          </span>
        </Row>
        <Row className="flex-wrap">
          <span id="background-label" className="min-w-0 flex-1 text-lg">
            Background
          </span>
          <BackgroundPicker value={background} onChange={(color) => onUpdateSettings({ background: color })} />
        </Row>
        <li>
          <SwitchRow checked={showPosition} onChange={(on) => onUpdateSettings({ showPosition: on })}>
            Corner text
            <span className="block text-sm text-white/60">Collection, NFT number and “Paused”, bottom right</span>
          </SwitchRow>
        </li>
        <li>
          <SwitchRow checked={videos} onChange={(on) => onUpdateSettings({ videos: on })}>
            Videos
            <span className="block text-sm text-white/60">Animated NFTs play their video. Off: their still image</span>
          </SwitchRow>
        </li>
      </ul>
      {/* Kept in the DOM (it describes the field) but only shown when needed. */}
      <p id="interval-help" role={valid ? undefined : "alert"} className={valid ? "sr-only" : "mt-3 text-sm text-red-300"}>
        Enter at least {MIN_INTERVAL_SECONDS} second.
      </p>

      <DetailSwitches details={details} onChange={(next) => onUpdateSettings({ details: next })}>
        <SizeRow label="Panel size" value={panelSize} onChange={(size) => onUpdateSettings({ panelSize: size })} />
        <SizeRow label="Text size" value={textSize} onChange={(size) => onUpdateSettings({ textSize: size })} />
      </DetailSwitches>
    </div>
  );
}

/** A whole row that switches something on or off; `children` name it. */
function SwitchRow({ checked, onChange, children }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center gap-3 rounded-2xl bg-white/5 px-4 py-2.5 text-left text-lg transition hover:bg-white/10 ${focusRing}`}
    >
      <span className="min-w-0 flex-1">{children}</span>
      <span
        aria-hidden="true"
        className={`flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-chrome p-[3px] transition ${
          checked ? "justify-end bg-chrome" : "justify-start"
        }`}
      >
        <span className={`h-[18px] w-[18px] rounded-full ${checked ? "bg-panel" : "bg-chrome"}`} />
      </span>
    </button>
  );
}

/** A switch per NFT detail shown next to the artwork, below the `children` rows (the sizes). */
function DetailSwitches({ details, onChange, children }) {
  const current = { ...ALL_DETAILS, ...details };
  const count = DETAILS.filter(({ key }) => current[key]).length;

  return (
    <div className="mt-8 flex w-full flex-col items-center">
      <h3 id="details-heading" className="text-lg font-medium">
        Details
      </h3>
      <StatusLine>
        {count === 0 ? "Only the artwork is shown." : `Shown next to each artwork: ${count} of ${DETAILS.length}.`}
      </StatusLine>
      <ul className="mt-4 w-full space-y-2 px-1">{children}</ul>
      <ul aria-labelledby="details-heading" className="mt-2 grid w-full grid-cols-1 gap-2 px-1 sm:grid-cols-2">
        {DETAILS.map(({ key, label }) => (
          <li key={key}>
            <SwitchRow checked={current[key]} onChange={(on) => onChange({ ...current, [key]: on })}>
              {label}
            </SwitchRow>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Small / Medium / Large, as native radio buttons styled as one pill. */
function SizeRow({ label, value, onChange }) {
  const name = label.toLowerCase().replace(" ", "-");
  return (
    <Row className="flex-wrap">
      <span id={`${name}-label`} className="min-w-0 flex-1 whitespace-nowrap text-lg">
        {label}
      </span>
      <ChoicePills name={name} labelledBy={`${name}-label`} options={SIZES} value={value} onChange={onChange} />
    </Row>
  );
}

function BackgroundPicker({ value, onChange }) {
  const current = (value || "").toLowerCase();
  const isPreset = BACKGROUND_PRESETS.some((p) => p.value === current);
  const swatch = `h-7 w-7 shrink-0 rounded-full border border-white/30 transition ${focusRing}`;
  const selected = "ring-2 ring-emerald-400 ring-offset-2 ring-offset-panel";

  return (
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
  );
}

export default ControlPanel;
