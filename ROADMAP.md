# Roadmap

Planned improvements for Art Exhibitor. Each one is developed on its own branch and merged through its own pull request.

## Planned

### 2. More NFT details on the slideshow

- Show the artist and other details, such as the description and the NFT's collection.
- Each detail can be switched on or off in the Display tab.

### 3. Play animated and video NFTs

Some NFTs have a video version (MP4s of 4–110 MB on OpenSea); today only their still preview is shown.

- Load only the current and next slides, since the files are large.
- Keep a video slide on screen until its video ends, instead of moving on after the interval.
- Add an on/off setting in the Display tab, for slow connections.
- Have the backend pass the video link to the frontend (it's dropped today).

### 4. Bigger artwork on the display

Make the artwork as large as possible while keeping a calm, gallery-like feel. Today:

- the image is capped at 65% of the screen height and 1024 px wide;
- the title and counter sit below the image and take up space;
- the slideshow has padding all around.

Ideas: size the image to the space a slimmer caption leaves, let wide artworks use the full width, move the caption or fade it out when idle, and keep a margin around the art. Best designed together with item 2, since more details need room on screen.

### 5. Keep NFT lists up to date

The backend loads each wallet's NFTs from OpenSea once and keeps them in memory until it restarts. A newly bought or sold NFT only shows up after a restart.

- Refresh the NFT lists regularly, for example every hour.
- Add a "Refresh" button in the Wallets tab to update them right away.

### 6. One-command launcher

Today the backend and the frontend are started by hand in two terminals, and using a phone as a remote needs extra settings typed on one line (`FLASK_HOST`, `CORS_ORIGINS` with the computer's IP address). A mistake there leaves the phone with no data.

- A single command starts both the backend and the frontend, and stops both together.
- Two modes:
  - **Display only** (default): everything stays on this computer, as today.
  - **With remote**: also open to phones on the same Wi-Fi. The launcher finds the computer's IP address, sets `FLASK_HOST` and `CORS_ORIGINS` itself, and prints the address to open on the phone (perhaps as a QR code).
- The backend supports both modes without hand-edited settings, for example by allowing the page's own address on the network when remote mode is on.
- Update the README to use the launcher.

## Done

- **Collections, saved setup and editing from other devices** ([#7](https://github.com/eliafurl/ArtExhibitor/pull/7)): collections of NFTs from any wallet, played one after another. Wallets, settings and collections are saved by the backend. Changes made on another device show up within about 15 seconds.
- **Consistent UI and a floating settings button** ([#8](https://github.com/eliafurl/ArtExhibitor/pull/8)): one style across the app, based on the Collections panel. A small gear button that fades out when idle replaces the header bar.
- **IPFS "connection refused" errors** ([#4](https://github.com/eliafurl/ArtExhibitor/issues/4)): artwork is now loaded from OpenSea's image servers.
- **Image fallback, placeholder and 4K size** ([#10](https://github.com/eliafurl/ArtExhibitor/pull/10)): OpenSea's copy of each artwork shows first. For the slide on screen and the next one, the creator's original file (full quality) is downloaded in the background and swapped in once it has loaded. If OpenSea's copy fails, the original is tried, then an "Image unavailable" placeholder is shown instead of a broken image.
- **Phone as a remote** ([#12](https://github.com/eliafurl/ArtExhibitor/pull/12)): on a phone, the Control Panel fills the screen and the slideshow isn't loaded. Collection names are no longer cut short, and the collection editor shows 2–3 artworks per row.
