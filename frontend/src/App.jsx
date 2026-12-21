import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Slideshow from "./components/Slideshow";
import ControlPanel from "./components/ControlPanel";
import Notice from "./components/Notice";
import { GearIcon } from "./components/icons";
import { focusRing } from "./components/ui";
import { useExhibitorState } from "./hooks/useExhibitorState";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { useUserActive } from "./hooks/useUserActive";
import { useWalletNFTs } from "./hooks/useWalletNFTs";
import { buildPlaylist } from "./utils/playlist";

// The settings button fades out after this long without mouse, touch or keyboard
// activity, leaving only the artwork on screen.
export const IDLE_MS = 3000;
// Pressing this key opens the Control Panel.
export const SETTINGS_KEY = "s";
// Screens that act as a remote for the exhibit rather than as a display: phones,
// held upright (narrow) or sideways (short, touch).
export const REMOTE_QUERY = "(max-width: 639px), (pointer: coarse) and (max-height: 499px)";

// True when the key press is meant for a text field or another control.
const isTyping = (target) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

function App() {
  // Wallets, display settings and collections, loaded from and saved to the backend.
  const {
    wallets,
    settings,
    collections,
    nftsVersion,
    refreshNFTs,
    jump,
    showNow,
    notice,
    dismissNotice,
    addWallet,
    removeWallet,
    updateSettings,
    setPaused,
    createCollection,
    updateCollection,
    renameCollection,
    toggleCollection,
    deleteCollection,
  } = useExhibitorState();
  const [panelOpen, setPanelOpen] = useState(false);
  const gearRef = useRef(null);
  // On a phone the Control Panel is the whole page: no slideshow, nothing to close.
  const remote = useMediaQuery(REMOTE_QUERY);

  // NFT data is loaded once here and shared by the slideshow and the Control Panel.
  const { walletNFTs, loading: nftsLoading, error: nftsError } = useWalletNFTs(wallets, nftsVersion);
  // With no collection enabled, every NFT is shown.
  const playlist = useMemo(() => buildPlaylist(walletNFTs, collections), [walletNFTs, collections]);
  const collectionsEnabled = collections.some((c) => c.enabled);

  const active = useUserActive(IDLE_MS);
  // Keep the button visible while it's needed; otherwise only while the user is active.
  const showSettingsButton = active || wallets.length === 0;

  // Keyboard shortcut for the Control Panel.
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.key || "").toLowerCase() !== SETTINGS_KEY || e.metaKey || e.ctrlKey || e.altKey) return;
      if (remote || panelOpen || isTyping(e.target)) return;
      e.preventDefault();
      setPanelOpen(true);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [remote, panelOpen]);

  const closePanel = useCallback(() => {
    setPanelOpen(false);
    gearRef.current?.focus(); // Return focus to the button that opened the panel
  }, []);

  const controlPanel = (
    <ControlPanel
      fullScreen={remote}
      onAddWallet={addWallet}
      onRemoveWallet={removeWallet}
      onRefreshNFTs={refreshNFTs}
      onUpdateSettings={updateSettings}
      onClose={remote ? undefined : closePanel}
      wallets={wallets}
      interval={settings.interval}
      background={settings.background}
      details={settings.details}
      panelSize={settings.panelSize}
      textSize={settings.textSize}
      showPosition={settings.showPosition}
      videos={settings.videos}
      collections={collections}
      walletNFTs={walletNFTs}
      nftsLoading={nftsLoading}
      playlist={playlist}
      paused={settings.paused}
      onSetPaused={setPaused}
      onShowNow={showNow}
      onCreateCollection={createCollection}
      onUpdateCollection={updateCollection}
      onRenameCollection={renameCollection}
      onToggleCollection={toggleCollection}
      onDeleteCollection={deleteCollection}
    />
  );

  if (remote) {
    return (
      <div className="min-h-[100dvh] bg-panel">
        <h1 className="sr-only">Art Exhibitor</h1>
        <main>{controlPanel}</main>
        <Notice message={notice} onDismiss={dismissNotice} />
      </div>
    );
  }

  return (
    // The cursor hides with the button, so an idle exhibit shows only the artwork.
    <div className={`flex min-h-screen flex-col bg-white ${showSettingsButton || panelOpen ? "" : "cursor-none"}`}>
      <h1 className="sr-only">Art Exhibitor</h1>

      {/* A small floating button instead of a header bar. It fades in on any mouse,
          touch or keyboard activity (or keyboard focus), and out after IDLE_MS. */}
      <button
        ref={gearRef}
        type="button"
        onClick={() => setPanelOpen(true)}
        aria-label="Open control panel"
        aria-haspopup="dialog"
        aria-expanded={panelOpen}
        aria-keyshortcuts="S"
        title="Settings (S)"
        data-visible={showSettingsButton}
        className={`fixed right-4 top-4 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-panel/70 text-white/80 shadow-lg ring-1 ring-white/10 backdrop-blur transition duration-300 hover:bg-panel hover:text-white focus-visible:opacity-100 ${focusRing} ${
          showSettingsButton ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <GearIcon className="h-6 w-6" />
      </button>

      <main className="flex flex-1 flex-col">
        <Slideshow
          items={playlist}
          jump={jump}
          loading={nftsLoading}
          error={nftsError}
          interval={settings.interval}
          background={settings.background}
          details={settings.details}
          panelSize={settings.panelSize}
          textSize={settings.textSize}
          paused={settings.paused}
          showPosition={settings.showPosition}
          videos={settings.videos}
          emptyMessage={
            collectionsEnabled
              ? "The enabled collections have no NFTs available right now."
              : undefined
          }
        />
      </main>

      {panelOpen && controlPanel}

      <Notice message={notice} onDismiss={dismissNotice} />
    </div>
  );
}

export default App;
