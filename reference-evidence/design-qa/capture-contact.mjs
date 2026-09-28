import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const qaRoot = fileURLToPath(new URL(".", import.meta.url));
const baseUrl = (process.env.CONTACT_QA_BASE_URL ?? "http://127.0.0.1:4173").replace(/\/$/, "");
const chromeBin = process.env.CHROME_BIN ?? "/usr/bin/google-chrome";
const debugPort = Number(process.env.CONTACT_QA_DEBUG_PORT ?? 9242);
const speakerSheetUrl =
  "https://www.visionbuildaz.com/_files/ugd/7fb596_b7ba1f1b57fd49b3a732819124d5f4b7.pdf";
const linktreeUrl = "https://linktr.ee/visionbuildaz";
const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

// The supplied 1920x1080 desktop screenshots contain a 66px Ubuntu dock,
// 119px of browser chrome, and an approximately 1839x961 page viewport.
const viewports = [
  { key: "desktop", width: 1839, height: 961, mobile: false },
  { key: "tablet", width: 800, height: 900, mobile: false },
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
      for (const listener of this.events.get(message.method) ?? []) listener(message.params);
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
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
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
  const response = await client.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (response.exceptionDetails) {
    throw new Error(
      response.exceptionDetails.exception?.description ??
        response.exceptionDetails.text ??
        "Browser evaluation failed",
    );
  }
  return response.result.value;
}

async function setViewport(client, config) {
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: config.width,
    height: config.height,
    deviceScaleFactor: 1,
    mobile: config.mobile,
    screenWidth: config.width,
    screenHeight: config.height,
  });
  await client.send("Emulation.setTouchEmulationEnabled", {
    enabled: config.mobile,
    maxTouchPoints: config.mobile ? 5 : 1,
  });
  await client.send("Emulation.setUserAgentOverride", {
    userAgent: config.mobile
      ? "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"
      : "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
    platform: config.mobile ? "Android" : "Linux x86_64",
  });
}

async function navigate(client) {
  const loaded = client.once("Page.loadEventFired").catch(() => null);
  await client.send("Page.navigate", { url: `${baseUrl}/contact` });
  await loaded;
  await evaluate(
    client,
    `(async () => {
      sessionStorage.setItem("bannerDismissed", "true");
      localStorage.setItem("bannerDismissed", "true");
      document.querySelector('button[aria-label="Close announcement"]')?.click();
      if (document.fonts?.ready) await document.fonts.ready;
      await Promise.all([...document.images].map((image) => {
        if (image.complete) return Promise.resolve();
        return new Promise((resolve) => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        });
      }));
      await new Promise((resolve) => setTimeout(resolve, 750));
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
          await pause(100);
        }
        scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
        await pause(350);
        if (document.documentElement.scrollHeight === previousHeight) break;
        previousHeight = document.documentElement.scrollHeight;
      }
      scrollTo({ top: 0, behavior: "instant" });
      await pause(500);
      return {
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        clientWidth: document.documentElement.clientWidth,
        clientHeight: document.documentElement.clientHeight,
      };
    })()`,
  );
}

async function saveScreenshot(client, filename, { fullPage = false, width }) {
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
      width: Math.min(Math.ceil(cssContentSize.width), width),
      height: Math.min(Math.ceil(cssContentSize.height), 50_000),
      scale: 1,
    };
  }
  const screenshot = await client.send("Page.captureScreenshot", params);
  await writeFile(path.join(qaRoot, filename), Buffer.from(screenshot.data, "base64"));
}

async function scrollToPageTop(client) {
  await evaluate(
    client,
    `(async () => {
      scrollTo({ top: 0, behavior: "instant" });
      await new Promise((resolve) => setTimeout(resolve, 400));
    })()`,
  );
}

async function scrollToReferenceTop(client) {
  return evaluate(
    client,
    `(async () => {
      const normalize = (value) => value.replace(/\\s+/g, " ").trim().toUpperCase();
      const strip = [...document.querySelectorAll(".vb-gold-strip")].find((element) =>
        normalize(element.textContent).includes("YOU READY? LET'S GROW!"),
      );
      if (!strip) throw new Error("Could not find the Contact gold brand strip");
      const top = Math.round(strip.getBoundingClientRect().top + scrollY);
      scrollTo({ top, behavior: "instant" });
      await new Promise((resolve) => setTimeout(resolve, 500));
      return { requestedTop: top, actualScrollY: Math.round(scrollY) };
    })()`,
  );
}

async function scrollToBottom(client) {
  return evaluate(
    client,
    `(async () => {
      scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
      await new Promise((resolve) => setTimeout(resolve, 550));
      return {
        scrollY: Math.round(scrollY),
        maxScrollY: document.documentElement.scrollHeight - innerHeight,
      };
    })()`,
  );
}

async function pageMetadata(client) {
  return evaluate(
    client,
    `(() => {
      const normalize = (value) => (value || "").replace(/\\s+/g, " ").trim();
      const rect = (element) => {
        if (!element) return null;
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
        if (!element) return null;
        const value = getComputedStyle(element);
        return {
          color: value.color,
          backgroundColor: value.backgroundColor,
          borderColor: value.borderColor,
          borderRadius: value.borderRadius,
          boxShadow: value.boxShadow,
          fontFamily: value.fontFamily,
          fontSize: value.fontSize,
          fontWeight: value.fontWeight,
          letterSpacing: value.letterSpacing,
          lineHeight: value.lineHeight,
        };
      };
      const findText = (selector, pattern) =>
        [...document.querySelectorAll(selector)].find((element) => pattern.test(normalize(element.textContent)));
      const contactHeading = findText("h1,h2", /LET'S STAY IN TOUCH/i);
      const roleHeading = findText("h1,h2,p", /TAILORED MENTORSHIP/i);
      const form = document.querySelector("form:has(#contact-email)");
      const ctas = [${JSON.stringify(speakerSheetUrl)}, ${JSON.stringify(linktreeUrl)}]
        .map((href) => [...document.querySelectorAll("a")].find((link) => link.href === href))
        .filter(Boolean);
      const socialLabels = new Set(["TikTok", "Instagram", "YouTube", "Facebook", "LinkedIn"]);
      const socials = [...document.querySelectorAll("a[aria-label]")]
        .filter((link) => socialLabels.has(link.getAttribute("aria-label")));
      const fields = ["#contact-email", "#contact-subject", "#contact-message"]
        .map((selector) => document.querySelector(selector))
        .filter(Boolean);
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
        currentScrollY: Math.round(scrollY),
        roleHeading: { text: normalize(roleHeading?.textContent), rect: rect(roleHeading), style: style(roleHeading) },
        contactHeading: { text: normalize(contactHeading?.textContent), rect: rect(contactHeading), style: style(contactHeading) },
        form: { rect: rect(form), fields: fields.map((field) => ({ id: field.id, rect: rect(field), style: style(field) })) },
        ctas: ctas.map((link) => ({
          text: normalize(link.textContent),
          href: link.href,
          target: link.getAttribute("target"),
          rel: link.getAttribute("rel"),
          rect: rect(link),
          style: style(link),
        })),
        socials: socials.map((link) => ({
          label: link.getAttribute("aria-label"),
          href: link.href,
          target: link.getAttribute("target"),
          rel: link.getAttribute("rel"),
          rect: rect(link),
          style: style(link),
        })),
      };
    })()`,
  );
}

async function captureViewport(client, config) {
  await setViewport(client, config);
  await navigate(client);
  const documentSize = await progressiveScroll(client);
  const prefix = `contact-implementation-${config.key}-${config.width}x${config.height}`;

  await scrollToPageTop(client);
  await saveScreenshot(client, `${prefix}-page-top.png`, { width: config.width });
  await saveScreenshot(client, `${prefix}-full-page.png`, { fullPage: true, width: config.width });

  const referenceTopAlignment = await scrollToReferenceTop(client);
  await saveScreenshot(client, `${prefix}-reference-top.png`, { width: config.width });

  const bottomAlignment = await scrollToBottom(client);
  await saveScreenshot(client, `${prefix}-bottom.png`, { width: config.width });
  const metadata = await pageMetadata(client);

  return {
    ...config,
    url: `${baseUrl}/contact`,
    documentSize,
    referenceTopAlignment,
    bottomAlignment,
    metadata,
    files: {
      pageTop: `${prefix}-page-top.png`,
      referenceTop: `${prefix}-reference-top.png`,
      bottom: `${prefix}-bottom.png`,
      full: `${prefix}-full-page.png`,
    },
  };
}

let previewResponse;
try {
  previewResponse = await fetch(`${baseUrl}/contact`);
} catch (error) {
  throw new Error(
    `The preview is not reachable at ${baseUrl}. Rebuild and start it before running this script. (${error.message})`,
  );
}
if (!previewResponse.ok) {
  throw new Error(`The preview returned ${previewResponse.status} for ${baseUrl}/contact`);
}

const chromeProfile = await mkdtemp(path.join(tmpdir(), "vision-buildaz-contact-qa-"));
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
    "--window-size=1839,961",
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
  client.on("Runtime.consoleAPICalled", ({ type, args, stackTrace }) => {
    if (type !== "error" && type !== "warning") return;
    runtimeEvents.push({
      type: `console-${type}`,
      text: args.map((argument) => argument.value ?? argument.description).join(" "),
      url: stackTrace?.callFrames?.[0]?.url ?? "",
    });
  });
  client.on("Log.entryAdded", ({ entry }) => {
    if (entry.level !== "error" && entry.level !== "warning") return;
    runtimeEvents.push({ type: `log-${entry.level}`, text: entry.text, url: entry.url });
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
    if (response.status >= 400 && response.url.startsWith(baseUrl)) {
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

  for (const config of viewports) results.push(await captureViewport(client, config));

  await writeFile(
    path.join(qaRoot, "contact-capture-results.json"),
    `${JSON.stringify({ capturedAt: new Date().toISOString(), results }, null, 2)}\n`,
  );
  await writeFile(
    path.join(qaRoot, "contact-runtime-events.json"),
    `${JSON.stringify(runtimeEvents, null, 2)}\n`,
  );
  await writeFile(path.join(qaRoot, "contact-chrome-stderr.log"), chromeStderr);
} finally {
  client?.close();
  if (chrome.exitCode === null && chrome.signalCode === null) {
    const exited = new Promise((resolve) => chrome.once("exit", resolve));
    chrome.kill("SIGTERM");
    await Promise.race([exited, delay(2500)]);
  }
  await rm(chromeProfile, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });
}

const composeScript = path.join(qaRoot, "compose-contact-comparisons.py");
const compose = spawnSync("python3", [composeScript], {
  cwd: qaRoot,
  encoding: "utf8",
  env: process.env,
});
if (compose.status !== 0) {
  throw new Error(
    `Contact captures succeeded, but comparison composition failed:\n${compose.stderr || compose.stdout}`,
  );
}

process.stdout.write(
  `${JSON.stringify({ captures: results, runtimeEvents, comparisons: JSON.parse(compose.stdout) }, null, 2)}\n`,
);
if (runtimeEvents.length > 0) process.exitCode = 1;
