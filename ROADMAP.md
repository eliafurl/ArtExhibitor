# Roadmap

Planned improvements for Art Exhibitor. Each one is developed on its own branch and merged through its own pull request.

## Planned

1. **Serve a finished build, not the development server.** `start.py` runs `npm start`, React's development server, which watches and rebuilds files, uses more memory and CPU, and isn't made to run for days. Instead, the launcher builds the frontend once and the Flask backend serves it: one server and one port, lighter on a machine that stays on.
2. **Move from Create React App to Vite.** Create React App was retired in 2025 and `react-scripts` hasn't been updated since 2022: `npm audit` lists 95 known vulnerabilities in its development server and build tools, and `--remote` mode opens that server to the whole Wi-Fi. Vite gives faster starts and rebuilds and current dependencies; Vitest keeps the tests close to unchanged. Planned together with item 1, since both change how the frontend is built and served.
3. **Pin the Python dependencies.** `backend/requirements.txt` names packages without versions, so a new release of Flask or `requests` can change behaviour or break the tests with no change here. Pin exact versions so every install, including CI, gets the same ones.
4. **Small cleanups.** The README asks for Node 16 or later and puts `.env` in the project root (it lives in `backend/`); `run_tests.sh` looks for the virtual environment in `backend/` only. Add linting to the GitHub checks: ESLint for the frontend, Ruff for the backend.
5. **Shuffle.** A switch to play the NFTs in random order instead of the order set in the collections.
6. **A PIN for the remote.** Today anyone on the same network can change the setup. An optional PIN, asked once per device, would protect it on a shared network or at an exhibition.

## Maybe

Ideas to weigh later.

- **A schedule.** Turn the display off or dim it at night and wake it in the morning, so an always-on screen doesn't burn in or light up the room.
- **Run like an appliance.** Open full screen, start when the computer boots, and come back by itself after a crash or power cut, for a dedicated screen or a Raspberry Pi behind a frame.
- **More chains than Ethereum.** The backend only asks OpenSea for Ethereum NFTs; OpenSea also covers chains such as Base and Polygon.
- **ENS names.** Accept a `name.eth` when adding a wallet, and show the name in place of the address.

## Done

- **Collections, saved setup and editing from other devices** ([#7](https://github.com/eliafurl/ArtExhibitor/pull/7)): collections of NFTs from any wallet, played one after another. Wallets, settings and collections are saved by the backend. Changes made on another device show up within about 15 seconds.
- **Consistent UI and a floating settings button** ([#8](https://github.com/eliafurl/ArtExhibitor/pull/8)): one style across the app, based on the Collections panel. A small gear button that fades out when idle replaces the header bar.
- **IPFS "connection refused" errors** ([#4](https://github.com/eliafurl/ArtExhibitor/issues/4)): artwork is now loaded from OpenSea's image servers.
- **Image fallback, placeholder and 4K size** ([#10](https://github.com/eliafurl/ArtExhibitor/pull/10)): OpenSea's copy of each artwork shows first. For the slide on screen and the next one, the creator's original file (full quality) is downloaded in the background and swapped in once it has loaded. If OpenSea's copy fails, the original is tried, then an "Image unavailable" placeholder is shown instead of a broken image.
- **Phone as a remote** ([#12](https://github.com/eliafurl/ArtExhibitor/pull/12)): on a phone, the Control Panel fills the screen and the slideshow isn't loaded. Collection names are no longer cut short, and the collection editor shows 2–3 artworks per row.
- **One-command launcher** ([#13](https://github.com/eliafurl/ArtExhibitor/pull/13)): `python3 start.py` starts the backend and the frontend together and stops both with Ctrl+C. `python3 start.py --remote` also opens the app to phones on the same Wi-Fi, and prints the address to open, with a QR code. The backend's new remote mode accepts any private network address, so no IP address has to be typed.
- **NFT details and bigger artwork** ([#14](https://github.com/eliafurl/ArtExhibitor/pull/14)): the artwork fills the screen beside a details panel (artist, title, description, collection and year): to the right of the art on a landscape screen, below it on a portrait one. Each detail can be switched on or off in the Display tab. OpenSea has no artist or mint date per NFT, so the artist is the OpenSea username of the collection's owner and the date is the year the collection was created.
- **Phone changes show right away** ([#15](https://github.com/eliafurl/ArtExhibitor/pull/15)): the backend tells the display as soon as a change is saved (Server-Sent Events). The display still checks every 15 seconds, for when that connection drops. The same pull request makes the launcher's QR code use the Wi-Fi address when a VPN is on.
- **Size of the NFT details and their text** ([#16](https://github.com/eliafurl/ArtExhibitor/pull/16)): the Display tab has a panel size (how much of the screen the details take) and a separate text size, each small, medium or large.
- **Show a chosen NFT right now** ([#17](https://github.com/eliafurl/ArtExhibitor/pull/17)): the Control Panel's Play tab lists the NFTs being played. Choosing one, also from the phone, shows it on the display straight away for a full interval, then the show continues from there. When the setup changes, the display now stays on the NFT it was showing.
- **Order of the NFTs in a collection** ([#18](https://github.com/eliafurl/ArtExhibitor/pull/18)): the collection editor has an Order view, where each NFT moves by dragging it, also on a phone, or with up and down buttons. The order is kept on later edits, and newly added NFTs go at the end, in the order they were chosen.
- **NFT lists kept up to date** ([#19](https://github.com/eliafurl/ArtExhibitor/pull/19)): the backend fetches each wallet's NFTs again every hour, and right away with the Refresh button in the Wallets tab. Open pages show the new lists without a reload. If OpenSea can't be reached, the NFTs already loaded stay.
- **Play and pause** ([#20](https://github.com/eliafurl/ArtExhibitor/pull/20)): the Play tab has a Play / Pause button, also on the phone. While paused, the display stays on the NFT it shows, and "Paused" appears next to the counter; an NFT chosen in the Play tab is shown and stays. Pausing is saved like the other display settings.
- **Hide the corner text** ([#21](https://github.com/eliafurl/ArtExhibitor/pull/21)): a "Corner text" switch in the Display tab shows or hides the text at the bottom right of the display (collection, NFT number and "Paused").
- **Animated and video NFTs** ([#23](https://github.com/eliafurl/ArtExhibitor/pull/23)): NFTs with a video on OpenSea play it, muted, in place of their still image. Only the slide on screen and the next one load their video. A video slide stays until its video ends, and at least for the interval: a shorter video plays again until then. A video that hasn't started by the end of the interval, or stops loading for 30 seconds, is skipped; one that can't be played shows its still image. While paused, the video keeps playing. A "Videos" switch in the Display tab turns them off, for slow connections.
- **Whole wallet addresses on phones** ([#24](https://github.com/eliafurl/ArtExhibitor/pull/24)): a wallet address too long for the screen is cut in the middle (`0x23C3a9b1D0…F857DE`) instead of at the end, so both ends stay visible, in the Wallets tab and the collection editor.
- **App icon** ([#24](https://github.com/eliafurl/ArtExhibitor/pull/24)): the browser tab, the iPhone home screen and installed apps show Art Exhibitor's own icon, a framed landscape in the app's greys, instead of the React logo. The page description and the app's installed name no longer come from the React template.
- **Tests on GitHub** ([#25](https://github.com/eliafurl/ArtExhibitor/pull/25)): every pull request and every push to `main` runs the backend and frontend tests on GitHub Actions, for free. The tests that call the real OpenSea API run only on a machine whose `backend/.env` has an API key.
