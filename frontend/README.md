# Art Exhibitor — Frontend

React app built with [Vite](https://vite.dev): the slideshow and the Control Panel. Styles use Tailwind CSS; tests use [Vitest](https://vitest.dev) and Testing Library.

Usually you don't run anything here: `python3 start.py` in the project root builds the page when its files change, and the backend serves it at `http://localhost:5001`. See the root README.

Needs Node.js 24 (see `.nvmrc` in the project root; 22.19 or later also works).

## Scripts

| Command | What it does |
|---|---|
| `npm run build` | Builds the page into `build/`, which the backend serves. |
| `npm run dev` | Development server at `http://localhost:3000`: reloads on every change, and passes `/api` on to the backend at `http://127.0.0.1:5001`. `python3 start.py --dev` runs it next to the backend. |
| `npm test` | Runs the tests once. |
| `npm run test:watch` | Runs the tests again on every change. |
| `npm run test:browser` | Opens the built page in Chromium and WebKit (Safari's engine) and checks that the slideshow shows an NFT, with the API answered by made-up data. Run `npm run build` first; the browsers need installing once with `npx playwright install chromium webkit`. |
| `npm run preview` | Serves `build/` on its own, without the API. |

## Settings

- `VITE_API_URL`: where the page finds the API, read when building or by the development server. Empty by default: the page calls the API on its own address.
- `ART_EXHIBITOR_BACKEND`: where the development server sends `/api` requests. Defaults to `http://127.0.0.1:5001`.

## Files

- `index.html`: the page; loads `src/index.jsx`.
- `public/`: files served as they are (icons, `manifest.json`).
- `src/`: components (`components/`), state and data hooks (`hooks/`), the API client (`services/api.js`) and helpers (`utils/`). Tests sit next to the code they test.
- `vite.config.js`: build, development server and test settings.
