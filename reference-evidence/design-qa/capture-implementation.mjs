import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const outputRoot = path.resolve("reference-evidence/design-qa");
const debugPort = 9236;
const baseUrl = "http://127.0.0.1:4173";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForChrome() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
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
      for (const listener of this.events.get(message.method) ?? [])
        listener(message.params);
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
    this.events.set(method, [...(this.events.get(method) ?? []), listener]);
  }

  once(method, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const listener = (params) => {
        clearTimeout(timer);
        this.events.set(
          method,
          (this.events.get(method) ?? []).filter((item) => item !== listener),
        );
        resolve(params);
      };
      const timer = setTimeout(
        () => reject(new Error(`Timed out waiting for ${method}`)),
        timeoutMs,
      );
      this.on(method, listener);
    });
  }

  close() {
    this.socket.close();
  }
}

async function navigate(client, route, width, height, mobile) {
  await client.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
    screenWidth: width,
    screenHeight: height,
  });
  const loaded = client.once("Page.loadEventFired");
  await client.send("Page.navigate", { url: `${baseUrl}${route}` });
  await loaded;
  await sleep(1300);
}

async function capture(client, item) {
  const {
    name,
    route,
    width,
    height,
    mobile,
    fullPage = false,
    actions = [],
  } = item;
  await navigate(client, route, width, height, mobile);
  for (const expression of actions) {
    await client.send("Runtime.evaluate", { expression, awaitPromise: true });
    await sleep(450);
  }

  if (fullPage) {
    await client.send("Runtime.evaluate", {
      expression: `(async () => {
        const step = Math.max(420, Math.floor(innerHeight * 0.7));
        for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 90));
        }
        window.scrollTo(0, 0);
        await new Promise((resolve) => setTimeout(resolve, 450));
      })()`,
      awaitPromise: true,
    });
  }

  const params = {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: fullPage,
  };
  if (fullPage) {
    const { cssContentSize } = await client.send("Page.getLayoutMetrics");
    params.clip = {
      x: 0,
      y: 0,
      width: Math.min(cssContentSize.width, width),
      height: cssContentSize.height,
      scale: 1,
    };
  }

  const screenshot = await client.send("Page.captureScreenshot", params);
  await writeFile(
    path.join(outputRoot, `${name}.png`),
    Buffer.from(screenshot.data, "base64"),
  );
}

await mkdir(outputRoot, { recursive: true });

const chrome = spawn(
  "/usr/bin/google-chrome",
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--hide-scrollbars",
    `--remote-debugging-port=${debugPort}`,
    "--user-data-dir=/tmp/vision-buildaz-design-qa-cdp",
    "about:blank",
  ],
  { stdio: ["ignore", "pipe", "pipe"] },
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
    client.send("Network.enable"),
  ]);

  client.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
    runtimeEvents.push({
      type: "exception",
      text: exceptionDetails.text,
      url: exceptionDetails.url,
    });
  });
  client.on("Log.entryAdded", ({ entry }) => {
    if (entry.level === "error" || entry.level === "warning") {
      runtimeEvents.push({
        type: `console-${entry.level}`,
        text: entry.text,
        url: entry.url,
      });
    }
  });
  client.on("Network.loadingFailed", (event) => {
    if (!event.canceled) {
      runtimeEvents.push({
        type: "network-failure",
        text: event.errorText,
        url: event.blockedReason ?? "",
      });
    }
  });
  client.on("Network.responseReceived", ({ response }) => {
    if (response.status >= 400) {
      runtimeEvents.push({
        type: `http-${response.status}`,
        text: response.statusText,
        url: response.url,
      });
    }
  });

  await client.send("Page.addScriptToEvaluateOnNewDocument", {
    source: "sessionStorage.setItem('bannerDismissed', 'true');",
  });

  const routeCaptures = [
    ["home", "/"],
    ["about", "/about"],
    ["book-online", "/book-online"],
    ["booking-calendar", "/booking-calendar/strategic-planning"],
    ["digital-classroom", "/digital-classroom"],
    ["founder", "/wdbrown"],
    ["contact", "/contact"],
    ["grow", "/youreadyletsgrowdigital"],
    ["mindset", "/mindset"],
    ["projects", "/projects"],
    ["not-found", "/missing-page"],
    ["admin", "/admin"],
  ];

  await capture(client, {
    name: "desktop-home-full",
    route: "/",
    width: 1440,
    height: 900,
    mobile: false,
    fullPage: true,
  });
  await capture(client, {
    name: "mobile-home-full",
    route: "/",
    width: 390,
    height: 844,
    mobile: true,
    fullPage: true,
  });

  for (const y of [900, 1800, 2700, 3600, 4500, 5400, 6200]) {
    await capture(client, {
      name: `desktop-home-scroll-${y}`,
      route: "/",
      width: 1440,
      height: 900,
      mobile: false,
      actions: [`window.scrollTo(0, ${y})`],
    });
  }

  for (const [name, route] of routeCaptures) {
    await capture(client, {
      name: `desktop-${name}-top`,
      route,
      width: 1440,
      height: 900,
      mobile: false,
    });
    await capture(client, {
      name: `mobile-${name}-top`,
      route,
      width: 390,
      height: 844,
      mobile: true,
    });
  }

  await capture(client, {
    name: "mobile-home-menu-open",
    route: "/",
    width: 390,
    height: 844,
    mobile: true,
    actions: [
      "document.querySelector('button[aria-label=\"Open navigation menu\"]')?.click()",
    ],
  });

  const overflow = await client.send("Runtime.evaluate", {
    expression:
      "JSON.stringify({innerWidth, scrollWidth: document.documentElement.scrollWidth, bodyScrollWidth: document.body.scrollWidth})",
    returnByValue: true,
  });
  await writeFile(
    path.join(outputRoot, "mobile-overflow.json"),
    `${overflow.result.value}\n`,
  );
  await writeFile(
    path.join(outputRoot, "runtime-events.json"),
    `${JSON.stringify(runtimeEvents, null, 2)}\n`,
  );
  await writeFile(path.join(outputRoot, "chrome-stderr.log"), chromeStderr);
  client.close();
} finally {
  chrome.kill("SIGTERM");
}
