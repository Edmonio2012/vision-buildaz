import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const qaRoot = fileURLToPath(new URL(".", import.meta.url));
const baseUrl = (
  process.env.FOUNDER_QA_BASE_URL ?? "http://127.0.0.1:4173"
).replace(/\/$/, "");
const chromeBin = process.env.CHROME_BIN ?? "/usr/bin/google-chrome";
const debugPort = Number(process.env.FOUNDER_QA_DEBUG_PORT ?? 9239);
const speakerSheetUrl =
  "https://www.visionbuildaz.com/_files/ugd/7fb596_b7ba1f1b57fd49b3a732819124d5f4b7.pdf";
const linktreeUrl = "https://linktr.ee/visionbuildaz";
const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const captures = [
  { key: "desktop", width: 1440, height: 900, mobile: false },
  { key: "mobile", width: 390, height: 844, mobile: true },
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
      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}`);
      }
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
  await client.send("Page.navigate", { url: `${baseUrl}/wdbrown` });
  await loaded;
  await evaluate(
    client,
    `(async () => {
      sessionStorage.setItem("bannerDismissed", "true");
      localStorage.setItem("bannerDismissed", "true");
      const close = document.querySelector('button[aria-label="Close announcement"]');
      close?.click();
      if (document.fonts?.ready) await document.fonts.ready;
      await Promise.all([...document.images].map((image) => {
        if (image.complete) return Promise.resolve();
        return new Promise((resolve) => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        });
      }));
      await new Promise((resolve) => setTimeout(resolve, 900));
      document.querySelector('button[aria-label="Close announcement"]')?.click();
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
        clientWidth: document.documentElement.clientWidth,
        clientHeight: document.documentElement.clientHeight,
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

async function pageMetadata(client) {
  return evaluate(
    client,
    `(() => {
      const rect = (element) => {
        const value = element.getBoundingClientRect();
        return {
          x: Math.round(value.x),
          y: Math.round(value.y + scrollY),
          viewportY: Math.round(value.y),
          width: Math.round(value.width),
          height: Math.round(value.height),
        };
      };
      const style = (element) => {
        const value = getComputedStyle(element);
        return {
          color: value.color,
          backgroundColor: value.backgroundColor,
          borderColor: value.borderColor,
          borderWidth: value.borderWidth,
          borderRadius: value.borderRadius,
          boxShadow: value.boxShadow,
          fontFamily: value.fontFamily,
          fontSize: value.fontSize,
          fontWeight: value.fontWeight,
          letterSpacing: value.letterSpacing,
          lineHeight: value.lineHeight,
          padding: value.padding,
        };
      };
      const links = [...document.querySelectorAll("a")].filter((link) => {
        const text = link.textContent.replace(/\\s+/g, " ").trim();
        return /Speaker Sheet|LinkTree/i.test(text) ||
          link.href === ${JSON.stringify(speakerSheetUrl)} ||
          link.href === ${JSON.stringify(linktreeUrl)};
      });
      return {
        url: location.href,
        title: document.title,
        viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
        document: {
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
          clientWidth: document.documentElement.clientWidth,
          clientHeight: document.documentElement.clientHeight,
          horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        },
        announcementVisible: Boolean(document.querySelector('button[aria-label="Close announcement"]')),
        ctas: links.map((link) => ({
          text: link.textContent.replace(/\\s+/g, " ").trim(),
          href: link.href,
          target: link.target,
          rect: rect(link),
          style: style(link),
          descendants: [...link.querySelectorAll("*")].slice(0, 8).map((node) => ({
            tag: node.tagName,
            className: typeof node.className === "string" ? node.className : "",
            rect: rect(node),
            style: style(node),
          })),
        })),
      };
    })()`,
  );
}

async function captureViewport(client, config) {
  await setViewport(client, config);
  await navigate(client);
  const documentSize = await progressiveScroll(client);
  const metadata = await pageMetadata(client);
  const prefix = `founder-implementation-${config.key}-${config.width}x${config.height}`;
  await saveScreenshot(
    client,
    `${prefix}-viewport-top.png`,
    false,
    config.width,
  );
  await saveScreenshot(client, `${prefix}-full-page.png`, true, config.width);
  return {
    ...config,
    url: `${baseUrl}/wdbrown`,
    documentSize,
    metadata,
    top: `${prefix}-viewport-top.png`,
    full: `${prefix}-full-page.png`,
  };
}

async function captureDesktopCtaStates(client) {
  const findAndPosition = `(() => {
    const links = [...document.querySelectorAll("a")].filter((link) => {
      const text = link.textContent.replace(/\\s+/g, " ").trim();
      return /Speaker Sheet|LinkTree/i.test(text) ||
        link.href === ${JSON.stringify(speakerSheetUrl)} ||
        link.href === ${JSON.stringify(linktreeUrl)};
    });
    if (links.length < 2) {
      throw new Error("Expected both Founder CTA links, found " + links.length);
    }
    const firstTop = links[0].getBoundingClientRect().top + scrollY;
    scrollTo({ top: Math.max(0, Math.round(firstTop - 427)), behavior: "instant" });
    return links.length;
  })()`;

  await evaluate(client, findAndPosition);
  await delay(500);
  await client.send("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: 8,
    y: 8,
  });
  await delay(350);

  const normalFile =
    "founder-implementation-desktop-1440x900-cta-normal.png";
  const hoverFirstFile =
    "founder-implementation-desktop-1440x900-cta-hover-1.png";
  const hoverSecondFile =
    "founder-implementation-desktop-1440x900-cta-hover-2.png";

  const normal = await pageMetadata(client);
  if (normal.ctas.length < 2) {
    throw new Error(`Expected both Founder CTA links, found ${normal.ctas.length}`);
  }
  await saveScreenshot(client, normalFile, false, 1440);

  const hoverStates = [];
  const hoverFiles = [hoverFirstFile, hoverSecondFile];
  for (let index = 0; index < 2; index += 1) {
    await client.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: 8,
      y: 8,
    });
    await delay(250);
    const current = await pageMetadata(client);
    const target = current.ctas[index];
    await client.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: target.rect.x + target.rect.width / 2,
      y: target.rect.viewportY + target.rect.height / 2,
    });
    await delay(650);
    hoverStates.push(await pageMetadata(client));
    await saveScreenshot(client, hoverFiles[index], false, 1440);
  }

  const results = {
    viewport: { width: 1440, height: 900 },
    referenceScrollAlignment: { firstButtonViewportY: 427 },
    normal,
    hoverFirst: hoverStates[0],
    hoverSecond: hoverStates[1],
    files: {
      normal: normalFile,
      hoverFirst: hoverFirstFile,
      hoverSecond: hoverSecondFile,
    },
  };
  await writeFile(
    path.join(qaRoot, "founder-cta-states.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  return results;
}

let previewResponse;
try {
  previewResponse = await fetch(`${baseUrl}/wdbrown`);
} catch (error) {
  throw new Error(
    `The preview is not reachable at ${baseUrl}. Rebuild and start it before running this script. (${error.message})`,
  );
}
if (!previewResponse.ok) {
  throw new Error(
    `The preview returned ${previewResponse.status} for ${baseUrl}/wdbrown`,
  );
}

const chromeProfile = await mkdtemp(
  path.join(tmpdir(), "vision-buildaz-founder-qa-"),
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
let ctaStates;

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
  client.on("Runtime.consoleAPICalled", ({ type, args, stackTrace }) => {
    if (type !== "error" && type !== "warning") return;
    runtimeEvents.push({
      type: `console-${type}`,
      text: args.map((argument) => argument.value ?? argument.description).join(" "),
      url: stackTrace?.callFrames?.[0]?.url ?? "",
    });
  });
  client.on("Log.entryAdded", ({ entry }) => {
    if (entry.level === "error" || entry.level === "warning") {
      runtimeEvents.push({
        type: `log-${entry.level}`,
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
    source:
      'sessionStorage.setItem("bannerDismissed", "true"); localStorage.setItem("bannerDismissed", "true");',
  });

  for (const config of captures) {
    const result = await captureViewport(client, config);
    results.push(result);
    if (!config.mobile) ctaStates = await captureDesktopCtaStates(client);
  }

  await writeFile(
    path.join(qaRoot, "founder-capture-results.json"),
    `${JSON.stringify(
      { capturedAt: new Date().toISOString(), results, ctaStates },
      null,
      2,
    )}\n`,
  );
  await writeFile(
    path.join(qaRoot, "founder-runtime-events.json"),
    `${JSON.stringify(runtimeEvents, null, 2)}\n`,
  );
  await writeFile(path.join(qaRoot, "founder-chrome-stderr.log"), chromeStderr);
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

const composeScript = path.join(qaRoot, "compose-founder-comparisons.py");
const compose = spawnSync("python3", [composeScript], {
  cwd: qaRoot,
  encoding: "utf8",
});
if (compose.status !== 0) {
  throw new Error(
    `Founder captures succeeded, but comparison composition failed:\n${compose.stderr || compose.stdout}`,
  );
}

process.stdout.write(
  `${JSON.stringify(
    { captures: results, ctaStates, comparisons: JSON.parse(compose.stdout) },
    null,
    2,
  )}\n`,
);
