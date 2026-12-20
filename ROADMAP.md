# Roadmap

Planned improvements for Art Exhibitor. Each one is developed on its own branch and merged through its own pull request.

## Planned

### 3. Play animated and video NFTs

Some NFTs have a video version (MP4s of 4–110 MB on OpenSea); today only their still preview is shown.

- Load only the current and next slides, since the files are large.
- Keep a video slide on screen until its video ends, instead of moving on after the interval.
- Add an on/off setting in the Display tab, for slow connections.
- Have the backend pass the video link to the frontend (it's dropped today).

### 5. Keep NFT lists up to date

The backend loads each wallet's NFTs from OpenSea once and keeps them in memory until it restarts. A newly bought or sold NFT only shows up after a restart.

- Refresh the NFT lists regularly, for example every hour.
- Add a "Refresh" button in the Wallets tab to update them right away.

### 8. Choose the size of the NFT details and their text

The details beside the artwork have one fixed size, for the panel and for the text.

- Add a panel size to the Display tab (small, medium, large), which decides how much of the screen the details take from the artwork.
- Add a separate text size (small, medium, large), for screens seen from close up or from across the room.
- Keep today's look as the medium size, and save both with the other display settings.

### 9. Show a chosen NFT right now

The slideshow only moves forward in order, so seeing a particular NFT means waiting for its turn.

- Let the user pick an NFT from the ones being played, in the Control Panel and so also from the phone.
- The display jumps to it straight away, keeps it for a full interval, then continues with the NFTs that follow it.

### 10. Reorder the NFTs in a collection

A collection plays in the order of the wallets and their NFTs, whatever order they were picked in.

- Let the user change the order in the collection editor: by dragging, also on a phone, and with move up / move down buttons.
- Keep the chosen order when the collection is edited later; newly added NFTs go at the end.

## Done

- **Collections, saved setup and editing from other devices** ([#7](https://github.com/eliafurl/ArtExhibitor/pull/7)): collections of NFTs from any wallet, played one after another. Wallets, settings and collections are saved by the backend. Changes made on another device show up within about 15 seconds.
- **Consistent UI and a floating settings button** ([#8](https://github.com/eliafurl/ArtExhibitor/pull/8)): one style across the app, based on the Collections panel. A small gear button that fades out when idle replaces the header bar.
- **IPFS "connection refused" errors** ([#4](https://github.com/eliafurl/ArtExhibitor/issues/4)): artwork is now loaded from OpenSea's image servers.
- **Image fallback, placeholder and 4K size** ([#10](https://github.com/eliafurl/ArtExhibitor/pull/10)): OpenSea's copy of each artwork shows first. For the slide on screen and the next one, the creator's original file (full quality) is downloaded in the background and swapped in once it has loaded. If OpenSea's copy fails, the original is tried, then an "Image unavailable" placeholder is shown instead of a broken image.
- **Phone as a remote** ([#12](https://github.com/eliafurl/ArtExhibitor/pull/12)): on a phone, the Control Panel fills the screen and the slideshow isn't loaded. Collection names are no longer cut short, and the collection editor shows 2–3 artworks per row.
- **One-command launcher** ([#13](https://github.com/eliafurl/ArtExhibitor/pull/13)): `python3 start.py` starts the backend and the frontend together and stops both with Ctrl+C. `python3 start.py --remote` also opens the app to phones on the same Wi-Fi, and prints the address to open, with a QR code. The backend's new remote mode accepts any private network address, so no IP address has to be typed.
- **NFT details and bigger artwork** ([#14](https://github.com/eliafurl/ArtExhibitor/pull/14)): the artwork fills the screen beside a details panel (artist, title, description, collection and year): to the right of the art on a landscape screen, below it on a portrait one. Each detail can be switched on or off in the Display tab. OpenSea has no artist or mint date per NFT, so the artist is the OpenSea username of the collection's owner and the date is the year the collection was created.
- **Phone changes show right away** ([#15](https://github.com/eliafurl/ArtExhibitor/pull/15)): the backend tells the display as soon as a change is saved (Server-Sent Events). The display still checks every 15 seconds, for when that connection drops. The same pull request makes the launcher's QR code use the Wi-Fi address when a VPN is on.
