// The NFT details the slideshow can show next to the artwork. Each one is switched
// on or off in the Display tab and saved with the other display settings.
export const DETAILS = [
  { key: "title", label: "Title" },
  { key: "artist", label: "Artist" },
  { key: "description", label: "Description" },
  { key: "collection", label: "Collection" },
  { key: "date", label: "Date" },
];

// Sizes for the details panel and for its text, chosen separately.
export const SIZES = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];
export const DEFAULT_SIZE = "medium";

export const ALL_DETAILS = Object.fromEntries(DETAILS.map(({ key }) => [key, true]));
