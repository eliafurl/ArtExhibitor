import axios from "axios";

const BASE_URL = "http://localhost:5001";

const logError = (label, error) => {
  if (error.response) {
    console.error(`${label}:`, error.response.data);
  } else if (error.request) {
    console.error(`${label}: No response received`);
  } else {
    console.error(`${label}:`, error.message);
  }
};

export const fetchNFTsAPI = async (wallet) => {
  try {
    const response = await axios.get(`${BASE_URL}/api/nfts`, {
      params: { wallet },
    });
    return response.data;
  } catch (error) {
    logError("Error fetching NFTs", error);
    throw error;
  }
};

export const fetchWalletsAPI = async () => {
  try {
    const response = await axios.get(`${BASE_URL}/api/wallets`);
    return response.data;
  } catch (error) {
    logError("Error fetching wallets", error);
    throw error;
  }
};

export const removeWalletAPI = async (wallet) => {
  try {
    return await axios.delete(`${BASE_URL}/api/wallets/${encodeURIComponent(wallet)}`);
  } catch (error) {
    logError("Error removing wallet", error);
    throw error;
  }
};
