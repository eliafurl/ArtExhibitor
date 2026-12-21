// Opens the built page in real browsers (Chromium, and WebKit, Safari's engine) and
// checks that the slideshow shows an NFT without errors. Unit tests can't catch a
// build that only breaks in a browser, like a package imported differently by Vite.
//
//   npm run build && npm run test:browser
//
// The API is answered here with made-up data, so no backend or OpenSea is needed.
// Needs the browsers once: npx playwright install chromium webkit
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium, webkit } from "playwright";

const PORT = 4173;
const PAGE_URL = `http://127.0.0.1:${PORT}/`;
const WALLET = "0x" + "ab".repeat(20);

const nft = (id, name) => ({
  name,
  description: `Description of ${name}`,
  image_url: "/logo512.png",
  original_image_url: "",
  video_url: "",
  contract_address: "0x" + "cd".repeat(20),
  token_id: String(id),
  collection_name: "Browser check",
  artist: "tester",
  date: "2024-01-01",
});

const API = {
  "/api/state": {
    wallets: [WALLET],
    settings: { interval: 60000 },
    collections: [],
    nftsVersion: "1",
    showNow: null,
  },
  "/api/nfts": [nft(1, "First artwork"), nft(2, "Second artwork")],
};

async function answerApi(route) {
  const path = new URL(route.request().url()).pathname;
  if (path === "/api/events") {
    return route.fulfill({ status: 200, contentType: "text/event-stream", body: "retry: 60000\n\n" });
  }
  if (path in API) return route.fulfill({ json: API[path] });
  return route.fulfill({ status: 404, json: { error: "Not found" } });
}

async function check(browserType, viewport) {
  const browser = await browserType.launch();
  const problems = [];
  try {
    const page = await browser.newPage({ viewport });
    page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(`console error: ${message.text()}`);
    });
    await page.route("**/api/**", answerApi);
    await page.goto(PAGE_URL);
    // The details panel shows the title of the NFT on screen.
    await page.getByRole("heading", { name: "First artwork" }).first().waitFor({ timeout: 15000 });
  } catch (error) {
    problems.push(error.message.split("\n")[0]);
  } finally {
    await browser.close();
  }
  return problems;
}

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(PAGE_URL)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`the built page wasn't served at ${PAGE_URL}: run npm run build first`);
}

// Vite's own script, run directly: through npx, its server could outlive this one.
const vite = fileURLToPath(new URL("../node_modules/vite/bin/vite.js", import.meta.url));
const server = spawn(process.execPath, [vite, "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], {
  stdio: "ignore",
});
// Stop the server however this script ends, crashes included.
process.on("exit", () => server.kill());
let failed = false;
try {
  await waitForServer();
  for (const [name, browserType] of [["Chromium", chromium], ["WebKit", webkit]]) {
    const problems = await check(browserType, { width: 1440, height: 900 });
    if (problems.length) {
      failed = true;
      console.error(`✗ ${name}: the slideshow didn't show an NFT`);
      for (const problem of problems) console.error(`    ${problem}`);
    } else {
      console.log(`✓ ${name}: the slideshow shows an NFT`);
    }
  }
} catch (error) {
  failed = true;
  console.error(`✗ ${error.message}`);
} finally {
  server.kill();
}
process.exit(failed ? 1 : 0);
