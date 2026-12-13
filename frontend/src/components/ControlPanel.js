import React, { useEffect, useRef, useState } from "react";
import { CloseIcon } from "./icons";

export const MIN_INTERVAL_SECONDS = 1;

const TABS = [
  { id: "wallets", label: "Wallets" },
  { id: "display", label: "Display" },
];

function ControlPanel({
  onAddWallet,
  onRemoveWallet,
  onUpdateSettings,
  onClose,
  wallets,
  interval,
}) {
  const [tab, setTab] = useState("wallets");
  const dialogRef = useRef(null);

  // Focus the dialog when it opens and close it with Escape.
  useEffect(() => {
    dialogRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-6 pt-[22vh]"
      // Clicking the empty area around the panel closes it.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="control-panel-title"
        tabIndex={-1}
        className="relative w-full max-w-2xl rounded-[2rem] bg-panel px-6 pb-9 pt-7 text-white shadow-2xl outline-none sm:px-14"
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
          {tab === "wallets" ? (
            <WalletsTab wallets={wallets} onAddWallet={onAddWallet} onRemoveWallet={onRemoveWallet} />
          ) : (
            <DisplayTab interval={interval} onUpdateSettings={onUpdateSettings} />
          )}
        </div>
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

function DisplayTab({ interval, onUpdateSettings }) {
  // Keep the raw text so the field can be cleared or edited freely.
  const [secondsInput, setSecondsInput] = useState(String(interval / 1000));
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
    </div>
  );
}

export default ControlPanel;
