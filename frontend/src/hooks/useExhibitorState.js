import { useCallback, useEffect, useRef, useState } from "react";
import {
  addWalletAPI,
  createCollectionAPI,
  deleteCollectionAPI,
  errorMessage,
  fetchStateAPI,
  removeWalletAPI,
  updateCollectionAPI,
  updateSettingsAPI,
} from "../services/api";
import {
  createCollection as createCollectionLocal,
  deleteCollection as deleteCollectionLocal,
  renameCollection as renameCollectionLocal,
  setCollectionEnabled,
  updateCollection as updateCollectionLocal,
} from "../utils/collections";

export const DEFAULT_SETTINGS = { interval: 3000, background: "#ffffff" };
// Typing an interval or dragging the color picker saves once the user pauses.
export const SETTINGS_SAVE_DELAY_MS = 500;

// Ethereum addresses are case-insensitive, so compare them lowercased.
const sameWallet = (a, b) => a.toLowerCase() === b.toLowerCase();

const replaceById = (list, item) => list.map((c) => (c.id === item.id ? item : c));

/**
 * The user's setup (wallets, display settings, collections), saved on the backend.
 *
 * Every change shows immediately and is saved in the background. If saving fails,
 * only that change is undone and `notice` explains why.
 */
export function useExhibitorState() {
  const [wallets, setWallets] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [collections, setCollections] = useState([]);
  const [notice, setNotice] = useState(null);

  // Settings are saved with a short delay; these track what is saved and pending.
  const savedSettings = useRef(DEFAULT_SETTINGS); // last values the backend confirmed
  const pendingSettings = useRef({});
  const saveTimer = useRef(null);

  // Saves to the same thing (one collection, or the settings) are sent one after
  // another, so the server applies them in the order they were made.
  const queues = useRef(new Map());
  const enqueue = useCallback((key, send) => {
    const run = (queues.current.get(key) || Promise.resolve()).then(send);
    const tail = run.catch(() => {});
    queues.current.set(key, tail);
    tail.then(() => {
      if (queues.current.get(key) === tail) queues.current.delete(key);
    });
    return run;
  }, []);

  const report = useCallback((what, error) => setNotice(`${what}: ${errorMessage(error)}`), []);
  const dismissNotice = useCallback(() => setNotice(null), []);

  // ---- load ----------------------------------------------------------------------

  useEffect(() => {
    let cancelled = false;
    fetchStateAPI()
      .then((state) => {
        if (cancelled || !state) return;
        const tracked = Array.isArray(state.wallets) ? state.wallets : [];
        // Merge, so wallets added before the request finished aren't lost.
        setWallets((prev) => [...tracked, ...prev.filter((w) => !tracked.some((t) => sameWallet(t, w)))]);
        if (state.settings) {
          setSettings((prev) => ({ ...prev, ...state.settings }));
          savedSettings.current = { ...savedSettings.current, ...state.settings };
        }
        if (Array.isArray(state.collections)) setCollections(state.collections);
      })
      .catch((error) => {
        if (!cancelled) report("Couldn't load your saved setup", error);
      });
    return () => {
      cancelled = true;
    };
  }, [report]);

  // ---- wallets -------------------------------------------------------------------

  /** Returns false (synchronously) if the wallet is already in the list. */
  const addWallet = (wallet) => {
    if (wallets.some((w) => sameWallet(w, wallet))) return false;
    setWallets((prev) => [...prev, wallet]);
    addWalletAPI(wallet).catch((error) => {
      setWallets((prev) => prev.filter((w) => w !== wallet));
      report(`Couldn't add ${wallet}`, error);
    });
    return true;
  };

  const removeWallet = async (wallet) => {
    const index = wallets.indexOf(wallet);
    setWallets((prev) => prev.filter((w) => w !== wallet));
    try {
      await removeWalletAPI(wallet);
    } catch (error) {
      // 404: the backend isn't tracking it (e.g. its NFT fetch failed), so it's already gone.
      if (error.response?.status === 404) return;
      setWallets((prev) => {
        if (prev.includes(wallet)) return prev;
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, wallet);
        return next;
      });
      report(`Couldn't remove ${wallet}`, error);
    }
  };

  // ---- settings (debounced) ------------------------------------------------------


  const flushSettings = useCallback(() => {
    saveTimer.current = null;
    const changes = pendingSettings.current;
    pendingSettings.current = {};
    if (Object.keys(changes).length === 0) return;
    enqueue("settings", () => updateSettingsAPI(changes))
      .then((saved) => {
        savedSettings.current = { ...savedSettings.current, ...saved };
      })
      .catch((error) => {
        // Undo only the keys this save covered, unless they've been changed again since.
        setSettings((prev) => {
          const next = { ...prev };
          for (const key of Object.keys(changes)) {
            if (!(key in pendingSettings.current)) next[key] = savedSettings.current[key];
          }
          return next;
        });
        report("Couldn't save the display settings", error);
      });
  }, [enqueue, report]);

  const updateSettings = (changes) => {
    setSettings((prev) => ({ ...prev, ...changes }));
    pendingSettings.current = { ...pendingSettings.current, ...changes };
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flushSettings, SETTINGS_SAVE_DELAY_MS);
  };

  // Don't drop a pending save when the app unmounts.
  useEffect(
    () => () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        flushSettings();
      }
    },
    [flushSettings]
  );

  // ---- collections ---------------------------------------------------------------

  // A successful save leaves local state alone: the backend normalizes collections the
  // same way, and applying its (possibly older) response could undo a newer change.

  /** Saves a change to one collection; on failure restores `previous`. */
  const saveCollection = (request, previous, what) =>
    request.catch((error) => {
      setCollections((prev) => replaceById(prev, previous));
      report(what, error);
    });

  const createCollection = (data) => {
    const [next, created] = createCollectionLocal(collections, data);
    setCollections(next);
    enqueue(created.id, () => createCollectionAPI(created)).catch((error) => {
      setCollections((prev) => prev.filter((c) => c.id !== created.id));
      report(`Couldn't create “${created.name}”`, error);
    });
  };

  const updateCollection = (id, data) => {
    const previous = collections.find((c) => c.id === id);
    const next = updateCollectionLocal(collections, id, data);
    const updated = next.find((c) => c.id === id);
    if (!previous || !updated) return;
    setCollections(next);
    saveCollection(
      enqueue(id, () => updateCollectionAPI(id, { name: updated.name, items: updated.items })),
      previous,
      `Couldn't save “${updated.name}”`
    );
  };

  const renameCollection = (id, name) => {
    const previous = collections.find((c) => c.id === id);
    const next = renameCollectionLocal(collections, id, name);
    const updated = next.find((c) => c.id === id);
    if (!previous || !updated || updated.name === previous.name) return;
    setCollections(next);
    saveCollection(enqueue(id, () => updateCollectionAPI(id, { name: updated.name })), previous, `Couldn't rename “${previous.name}”`);
  };

  const toggleCollection = (id, enabled) => {
    const previous = collections.find((c) => c.id === id);
    const next = setCollectionEnabled(collections, id, enabled);
    const updated = next.find((c) => c.id === id);
    if (!previous || !updated || updated.enabled === previous.enabled) return;
    setCollections(next);
    saveCollection(
      enqueue(id, () => updateCollectionAPI(id, { enabled: updated.enabled })),
      previous,
      `Couldn't ${updated.enabled ? "enable" : "disable"} “${previous.name}”`
    );
  };

  const deleteCollection = (id) => {
    const index = collections.findIndex((c) => c.id === id);
    if (index < 0) return;
    const previous = collections[index];
    setCollections(deleteCollectionLocal(collections, id));
    enqueue(id, () => deleteCollectionAPI(id)).catch((error) => {
      // Already gone on the server: nothing to undo.
      if (error.response?.status === 404) return;
      setCollections((prev) => {
        if (prev.some((c) => c.id === id)) return prev;
        const restored = [...prev];
        restored.splice(Math.min(index, restored.length), 0, previous);
        return restored;
      });
      report(`Couldn't delete “${previous.name}”`, error);
    });
  };

  return {
    wallets,
    settings,
    collections,
    notice,
    dismissNotice,
    addWallet,
    removeWallet,
    updateSettings,
    createCollection,
    updateCollection,
    renameCollection,
    toggleCollection,
    deleteCollection,
  };
}
