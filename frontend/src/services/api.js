import axios from "axios";

/**
 * The backend runs on port 5001 of the same machine that serves the page. Using the
 * page's own host (rather than "localhost") lets a phone that opened
 * http://<computer-ip>:3000 reach http://<computer-ip>:5001.
 * Set REACT_APP_API_URL to point somewhere else.
 */
export const BASE_URL =
  process.env.REACT_APP_API_URL || `${window.location.protocol}//${window.location.hostname}:5001`;

const logError = (label, error) => {
  if (error.response) {
    console.error(`${label}:`, error.response.data);
  } else if (error.request) {
    console.error(`${label}: No response received`);
  } else {
    console.error(`${label}:`, error.message);
  }
};

/** A readable message for a failed request: the backend's error, or a network hint. */
export const errorMessage = (error) =>
  error?.response?.data?.error ||
  (error?.request && !error?.response ? "The server can't be reached" : error?.message) ||
  "Unknown error";

// Wraps a request so failures are logged once and rethrown for the caller to handle.
const request = (label, fn) =>
  fn().catch((error) => {
    logError(label, error);
    throw error;
  });

// ---- state -----------------------------------------------------------------------

/** { wallets, settings, collections } saved on the backend, plus showNow and nftsVersion. */
export const fetchStateAPI = () =>
  request("Error loading saved setup", () => axios.get(`${BASE_URL}/api/state`)).then((r) => r.data);

/**
 * Calls `onChange` when the setup is saved from any device, and each time the connection
 * opens (changes may have been missed before that). Reconnects by itself.
 * Returns a function that stops listening.
 */
export const subscribeToChanges = (onChange) => {
  if (typeof EventSource === "undefined") return () => {};
  const source = new EventSource(`${BASE_URL}/api/events`);
  source.addEventListener("open", onChange);
  source.addEventListener("change", onChange);
  return () => source.close();
};

// ---- wallets and NFTs ------------------------------------------------------------

export const fetchNFTsAPI = (wallet) =>
  request("Error fetching NFTs", () => axios.get(`${BASE_URL}/api/nfts`, { params: { wallet } })).then(
    (r) => r.data
  );

/** Fetches every wallet's NFTs from OpenSea again; resolves to { failed: [wallet, …] }. */
export const refreshNFTsAPI = () =>
  request("Error refreshing NFTs", () => axios.post(`${BASE_URL}/api/refresh`)).then((r) => r.data);

/** Adds a wallet; resolves to { address } as the backend tracks it. */
export const addWalletAPI = (address) =>
  request("Error adding wallet", () => axios.post(`${BASE_URL}/api/wallets`, { address })).then((r) => r.data);

export const removeWalletAPI = (wallet) =>
  request("Error removing wallet", () => axios.delete(`${BASE_URL}/api/wallets/${encodeURIComponent(wallet)}`));

// ---- display settings ------------------------------------------------------------

/** Saves some settings; resolves to all saved settings. */
export const updateSettingsAPI = (changes) =>
  request("Error saving settings", () => axios.patch(`${BASE_URL}/api/settings`, changes)).then((r) => r.data);

// ---- show an NFT now ---------------------------------------------------------------

/** Asks every display to jump to an NFT; resolves to { id, key, collection }. */
export const showNowAPI = (key, collection = null) =>
  request("Error showing the NFT", () => axios.post(`${BASE_URL}/api/show-now`, { key, collection })).then(
    (r) => r.data
  );

// ---- collections -----------------------------------------------------------------

export const createCollectionAPI = (collection) =>
  request("Error creating collection", () => axios.post(`${BASE_URL}/api/collections`, collection)).then(
    (r) => r.data
  );

export const updateCollectionAPI = (id, changes) =>
  request("Error saving collection", () =>
    axios.patch(`${BASE_URL}/api/collections/${encodeURIComponent(id)}`, changes)
  ).then((r) => r.data);

export const deleteCollectionAPI = (id) =>
  request("Error deleting collection", () => axios.delete(`${BASE_URL}/api/collections/${encodeURIComponent(id)}`));
