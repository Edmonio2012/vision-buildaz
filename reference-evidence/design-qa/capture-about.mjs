import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const qaRoot = fileURLToPath(new URL(".", import.meta.url));
const baseUrl = (
  process.env.ABOUT_QA_BASE_URL ?? "http://127.0.0.1:4173"
).replace(/\/$/, "");
const chromeBin = process.env.CHROME_BIN ?? "/usr/bin/google-chrome";
const debugPort = Number(process.env.ABOUT_QA_DEBUG_PORT ?? 9238);
const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const captures = [
  {
    key: "desktop",
    width: 1440,
    height: 900,
    mobile: false,
  },
  {
    key: "mobile",
    width: 390,
    height: 844,
    mobile: true,
  },
];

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
      for (const listener of this.events.get(message.method) ?? []) {
        listener(message.params);
      }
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

  once(method, timeoutMs = 20_000) {
    return new Promise((resolve, reject) => {
      const listener = (params) => {
        clearTimeout(timer);
        this.events.set(
          method,
          (this.events.get(method) ?? []).filter((item) => item !== listener),
        );
        resolve(params);
      };
      const timer = setTimeout(() => {
        this.events.set(
          method,
          (this.events.get(method) ?? []).filter((item) => item !== listener),
        );
        reject(new Error(`Timed out waiting for ${method}`));
      }, timeoutMs);
      this.on(method, listener);
    });
  }

  close() {
    this.socket.close();
  }
}

async function waitForChrome() {
  let lastError;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      if (!response.ok)
        throw new Error(`${response.status} ${response.statusText}`);
      const targets = await response.json();
      const page = targets.find((target) => target.type === "page");
      if (page) return page;
    } catch (error) {
      lastError = error;
    }
    await delay(250);
  }
  throw lastError ?? new Error("Chrome DevTools did not become available");
}

async function evaluate(client, expression) {
  const result = await client.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(
      result.exceptionDetails.exception?.description ??
        result.exceptionDetails.text ??
        "Browser evaluation failed",
    );
  }
  return result.result.value;
}

async function setViewport(client, { width, height, mobile }) {
  await client.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
    screenWidth: width,
    screenHeight: height,
  });
  await client.send("Emulation.setTouchEmulationEnabled", {
    enabled: mobile,
    maxTouchPoints: mobile ? 5 : 1,
  });
  await client.send("Emulation.setUserAgentOverride", {
    userAgent: mobile
      ? "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"
      : "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
    platform: mobile ? "Android" : "Linux x86_64",
  });
}

async function navigate(client) {
  const loaded = client.once("Page.loadEventFired").catch(() => null);
  await client.send("Page.navigate", { url: `${baseUrl}/about` });
  await loaded;
  await evaluate(
    client,
    `(async () => {
      sessionStorage.setItem("bannerDismissed", "true");
      document.querySelector('button[aria-label="Close announcement"]')?.click();
      if (document.fonts?.ready) await document.fonts.ready;
      await Promise.all([...document.images].map((image) => {
        if (image.complete) return Promise.resolve();
        return new Promise((resolve) => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        });
      }));
      await new Promise((resolve) => setTimeout(resolve, 900));
      return true;
    })()`,
  );
}

async function progressiveScroll(client) {
  return evaluate(
    client,
    `(async () => {
      const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
      const step = Math.max(420, Math.round(innerHeight * 0.62));
      let previousHeight = 0;
      for (let pass = 0; pass < 3; pass += 1) {
        const total = document.documentElement.scrollHeight;
        for (let y = 0; y < total; y += step) {
          scrollTo({ top: y, behavior: "instant" });
          await pause(120);
        }
        scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
        await pause(450);
        if (document.documentElement.scrollHeight === previousHeight) break;
        previousHeight = document.documentElement.scrollHeight;
      }
      scrollTo({ top: 0, behavior: "instant" });
      await pause(650);
      if (document.fonts?.ready) await document.fonts.ready;
      return {
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
      };
    })()`,
  );
}

async function saveScreenshot(client, filename, fullPage, viewportWidth) {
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
      width: Math.min(Math.ceil(cssContentSize.width), viewportWidth),
      height: Math.min(Math.ceil(cssContentSize.height), 50_000),
      scale: 1,
    };
  }

  const screenshot = await client.send("Page.captureScreenshot", params);
  await writeFile(
    path.join(qaRoot, filename),
    Buffer.from(screenshot.data, "base64"),
  );
}

async function captureViewport(client, config) {
  await setViewport(client, config);
  await navigate(client);
  const documentSize = await progressiveScroll(client);
  const prefix = `about-implementation-${config.key}-${config.width}x${config.height}`;
  await saveScreenshot(
    client,
    `${prefix}-viewport-top.png`,
    false,
    config.width,
  );
  await saveScreenshot(client, `${prefix}-full-page.png`, true, config.width);
  return {
    ...config,
    url: `${baseUrl}/about`,
    documentSize,
    top: `${prefix}-viewport-top.png`,
    full: `${prefix}-full-page.png`,
  };
}

let previewResponse;
try {
  previewResponse = await fetch(`${baseUrl}/about`);
} catch (error) {
  throw new Error(
    `The preview is not reachable at ${baseUrl}. Rebuild and start it before running this script. (${error.message})`,
  );
}
if (!previewResponse.ok) {
  throw new Error(
    `The preview returned ${previewResponse.status} for ${baseUrl}/about`,
  );
}

const chromeProfile = await mkdtemp(
  path.join(tmpdir(), "vision-buildaz-about-qa-"),
);

const chrome = spawn(
  chromeBin,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-crash-reporter",
    "--disable-breakpad",
    "--disable-blink-features=AutomationControlled",
    "--hide-scrollbars",
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${chromeProfile}`,
    "--window-size=1440,900",
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);

let chromeStderr = "";
chrome.stderr.on("data", (chunk) => {
  chromeStderr += chunk.toString();
});

let client;
const runtimeEvents = [];
const results = [];

try {
  const page = await waitForChrome();
  client = new CdpClient(page.webSocketDebuggerUrl);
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
      text: exceptionDetails.exception?.description ?? exceptionDetails.text,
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
    source: 'sessionStorage.setItem("bannerDismissed", "true");',
  });

  for (const config of captures) {
    results.push(await captureViewport(client, config));
  }

  await writeFile(
    path.join(qaRoot, "about-capture-results.json"),
    `${JSON.stringify({ capturedAt: new Date().toISOString(), results }, null, 2)}\n`,
  );
  await writeFile(
    path.join(qaRoot, "about-runtime-events.json"),
    `${JSON.stringify(runtimeEvents, null, 2)}\n`,
  );
  await writeFile(path.join(qaRoot, "about-chrome-stderr.log"), chromeStderr);
} finally {
  client?.close();
  if (chrome.exitCode === null && chrome.signalCode === null) {
    const exited = new Promise((resolve) => chrome.once("exit", resolve));
    chrome.kill("SIGTERM");
    await Promise.race([exited, delay(2500)]);
  }
  await rm(chromeProfile, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 150,
  });
}

const composeScript = path.join(qaRoot, "compose-about-comparisons.py");
const compose = spawnSync("python3", [composeScript], {
  cwd: qaRoot,
  encoding: "utf8",
});
if (compose.status !== 0) {
  throw new Error(
    `About captures succeeded, but comparison composition failed:\n${compose.stderr || compose.stdout}`,
  );
}

process.stdout.write(
  `${JSON.stringify({ captures: results, comparisons: JSON.parse(compose.stdout) }, null, 2)}\n`,
);
