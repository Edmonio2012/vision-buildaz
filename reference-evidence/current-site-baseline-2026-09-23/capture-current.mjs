import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("reference-evidence/current-site-baseline-2026-09-23");
const debugPort = 9235;
const baseUrl = "http://127.0.0.1:5173";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForChrome() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      const targets = await response.json();
      const page = targets.find((target) => target.type === "page");
      if (page) return page;
    } catch {
      // Chrome is still starting.
    }
    await sleep(250);
  }
  throw new Error("Chrome DevTools did not become available");
}

class CdpClient {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
  }

  async open() {
    await new Promise((resolve, reject) => {
      this.socket.addEventListener("open", resolve, { once: true });
      this.socket.addEventListener("error", reject, { once: true });
    });
    this.socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      const listeners = this.events.get(message.method) ?? [];
      for (const listener of listeners) listener(message.params);
    });
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, listener) {
    const listeners = this.events.get(method) ?? [];
    listeners.push(listener);
    this.events.set(method, listeners);
  }

  once(method, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const listener = (params) => {
        clearTimeout(timer);
        const listeners = this.events.get(method) ?? [];
        this.events.set(method, listeners.filter((item) => item !== listener));
        resolve(params);
      };
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${method}`)), timeoutMs);
      this.on(method, listener);
    });
  }

  close() {
    this.socket.close();
  }
}

async function capture(client, capture) {
  const { name, route, width, height, mobile, actions = [] } = capture;
  await client.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
    screenWidth: width,
    screenHeight: height
  });
  const loaded = client.once("Page.loadEventFired");
  await client.send("Page.navigate", { url: `${baseUrl}${route}` });
  await loaded;
  await sleep(1400);

  for (const source of actions) {
    await client.send("Runtime.evaluate", { expression: source, awaitPromise: true });
    await sleep(500);
  }

  const screenshot = await client.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: false
  });
  const folder = mobile ? "mobile" : "desktop";
  await writeFile(path.join(root, folder, `${name}.png`), Buffer.from(screenshot.data, "base64"));
}

await mkdir(path.join(root, "desktop"), { recursive: true });
await mkdir(path.join(root, "mobile"), { recursive: true });
await mkdir(path.join(root, "logs"), { recursive: true });

const chrome = spawn(
  "/usr/bin/google-chrome",
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--hide-scrollbars",
    `--remote-debugging-port=${debugPort}`,
    "--user-data-dir=/tmp/vision-buildaz-current-cdp",
    "about:blank"
  ],
  { stdio: ["ignore", "pipe", "pipe"] }
);

let chromeStderr = "";
chrome.stderr.on("data", (chunk) => {
  chromeStderr += chunk.toString();
});

const runtimeEvents = [];

try {
  const page = await waitForChrome();
  const client = new CdpClient(page.webSocketDebuggerUrl);
  await client.open();
  await Promise.all([
    client.send("Page.enable"),
    client.send("Runtime.enable"),
    client.send("Log.enable"),
    client.send("Network.enable")
  ]);

  client.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
    runtimeEvents.push({ type: "exception", text: exceptionDetails.text, url: exceptionDetails.url });
  });
  client.on("Log.entryAdded", ({ entry }) => {
    if (entry.level === "error" || entry.level === "warning") {
      runtimeEvents.push({ type: `console-${entry.level}`, text: entry.text, url: entry.url });
    }
  });
  client.on("Network.loadingFailed", (event) => {
    runtimeEvents.push({ type: "network-failure", text: event.errorText, url: event.blockedReason ?? "" });
  });
  client.on("Network.responseReceived", ({ response }) => {
    if (response.status >= 400) {
      runtimeEvents.push({ type: `http-${response.status}`, text: response.statusText, url: response.url });
    }
  });

  await client.send("Page.addScriptToEvaluateOnNewDocument", {
    source: "sessionStorage.setItem('bannerDismissed', 'true');"
  });

  const captures = [
    { name: "02-home-clean", route: "/", width: 1440, height: 1100, mobile: false },
    { name: "01-home-clean", route: "/", width: 390, height: 844, mobile: true },
    {
      name: "02-home-menu-open",
      route: "/",
      width: 390,
      height: 844,
      mobile: true,
      actions: [
        "document.querySelector('button[aria-label=\"Toggle navigation menu\"]')?.click()"
      ]
    }
  ];

  for (const item of captures) await capture(client, item);
  await writeFile(path.join(root, "logs", "runtime-events.json"), `${JSON.stringify(runtimeEvents, null, 2)}\n`);
  await writeFile(path.join(root, "logs", "chrome-stderr.log"), chromeStderr);
  client.close();
} finally {
  chrome.kill("SIGTERM");
}
