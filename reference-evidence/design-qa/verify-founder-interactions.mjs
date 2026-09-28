import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const outputRoot = fileURLToPath(new URL(".", import.meta.url));
const baseUrl = (
  process.env.FOUNDER_QA_BASE_URL ?? "http://127.0.0.1:4173"
).replace(/\/$/, "");
const chromeBin = process.env.CHROME_BIN ?? "/usr/bin/google-chrome";
const debugPort = Number(process.env.FOUNDER_INTERACTION_QA_DEBUG_PORT ?? 9240);
const speakerSheetUrl =
  "https://www.visionbuildaz.com/_files/ugd/7fb596_b7ba1f1b57fd49b3a732819124d5f4b7.pdf";
const linktreeUrl = "https://linktr.ee/visionbuildaz";
const storageKey = "contact_submissions";
const sleep = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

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

  once(method, timeoutMs = 15_000) {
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
    await sleep(250);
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

async function navigate(client, route, width = 1440, height = 900) {
  await client.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
    screenWidth: width,
    screenHeight: height,
  });
  const loaded = client.once("Page.loadEventFired").catch(() => null);
  await client.send("Page.navigate", { url: `${baseUrl}${route}` });
  await loaded;
  await evaluate(
    client,
    `(async () => {
      if (document.fonts?.ready) await document.fonts.ready;
      await Promise.all([...document.images].map((image) => {
        if (image.complete) return Promise.resolve();
        return new Promise((resolve) => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        });
      }));
      await new Promise((resolve) => setTimeout(resolve, 400));
      return true;
    })()`,
  );
}

async function setValue(client, selector, value) {
  const changed = await evaluate(
    client,
    `(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (!element) return false;
      const descriptor = Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(element),
        "value",
      );
      descriptor.set.call(element, ${JSON.stringify(value)});
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`,
  );
  if (!changed) throw new Error(`Missing form control: ${selector}`);
}

async function buttonStates(client) {
  return evaluate(
    client,
    `(() => {
      const expected = [${JSON.stringify(speakerSheetUrl)}, ${JSON.stringify(linktreeUrl)}];
      return expected.map((href) => {
        const element = [...document.querySelectorAll("a")].find((link) => link.href === href);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          href: element.href,
          color: style.color,
          backgroundColor: style.backgroundColor,
          center: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
        };
      });
    })()`,
  );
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

const profile = await mkdtemp(
  path.join(tmpdir(), "vision-buildaz-founder-interaction-qa-"),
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
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profile}`,
    "--window-size=1440,900",
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);

let chromeStderr = "";
chrome.stderr.on("data", (chunk) => {
  chromeStderr += chunk.toString();
});

const results = [];
const runtimeEvents = [];

async function test(name, callback) {
  try {
    const details = await callback();
    results.push({ name, status: "passed", details });
  } catch (error) {
    results.push({
      name,
      status: "failed",
      details: error instanceof Error ? error.message : String(error),
    });
  }
}

let client;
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
    runtimeEvents.push({
      type: `log-${entry.level}`,
      text: entry.text,
      url: entry.url,
    });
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

  await test("Founder links have exact external attributes", async () => {
    await navigate(client, "/wdbrown");
    const links = await evaluate(
      client,
      `(() => {
        const expected = new Set([${JSON.stringify(speakerSheetUrl)}, ${JSON.stringify(linktreeUrl)}]);
        return [...document.querySelectorAll("a")]
          .filter((link) => expected.has(link.href))
          .map((link) => ({
            text: link.textContent.replace(/\\s+/g, " ").trim(),
            href: link.href,
            target: link.getAttribute("target"),
            rel: link.getAttribute("rel"),
          }));
      })()`,
    );
    const expected = [
      {
        text: "Download WD Brown's Speaker Sheet",
        href: speakerSheetUrl,
        target: "_blank",
        rel: "noopener noreferrer",
      },
      {
        text: "Visit WD Brown's LinkTree",
        href: linktreeUrl,
        target: "_blank",
        rel: "noopener noreferrer",
      },
    ];
    if (JSON.stringify(links) !== JSON.stringify(expected)) {
      throw new Error(`Unexpected links: ${JSON.stringify(links)}`);
    }
    return links;
  });

  await test("Founder CTA hover states are independent", async () => {
    await evaluate(
      client,
      `(() => {
        const first = [...document.querySelectorAll("a")].find((link) => link.href === ${JSON.stringify(speakerSheetUrl)});
        first?.scrollIntoView({ block: "center", behavior: "instant" });
      })()`,
    );
    await sleep(300);
    let states = await buttonStates(client);
    if (states.some((state) => !state)) throw new Error("Missing Founder CTA");
    await client.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      ...states[0].center,
    });
    await sleep(350);
    const firstHovered = await buttonStates(client);
    await client.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: 5,
      y: 5,
    });
    await sleep(250);
    states = await buttonStates(client);
    await client.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      ...states[1].center,
    });
    await sleep(350);
    const secondHovered = await buttonStates(client);

    const blue = "rgb(104, 154, 222)";
    const white = "rgb(255, 255, 255)";
    const gold = "rgb(230, 194, 20)";
    const dark = "rgb(65, 65, 65)";
    const firstPass =
      firstHovered[0].backgroundColor === blue &&
      firstHovered[0].color === white &&
      firstHovered[1].backgroundColor === gold &&
      firstHovered[1].color === dark;
    const secondPass =
      secondHovered[1].backgroundColor === blue &&
      secondHovered[1].color === white &&
      secondHovered[0].backgroundColor === gold &&
      secondHovered[0].color === dark;
    if (!firstPass || !secondPass) {
      throw new Error(
        JSON.stringify({ firstPass, secondPass, firstHovered, secondHovered }),
      );
    }
    return { firstHovered, secondHovered };
  });

  await test("Founder form validates only the three original required fields", async () => {
    await evaluate(client, `localStorage.removeItem(${JSON.stringify(storageKey)})`);
    await evaluate(
      client,
      `document.querySelector("form:has(#contact-email)")?.requestSubmit()`,
    );
    await sleep(250);
    const state = await evaluate(
      client,
      `(() => ({
        messages: [...document.querySelectorAll("p")]
          .map((element) => element.textContent.trim())
          .filter((text) => /^Please enter (your email|a subject|a message)\\.$/.test(text)),
        inquiryValue: document.querySelector("#contact-inquiry-type")?.value,
        termsChecked: document.querySelector("#contact-terms")?.checked,
        stored: localStorage.getItem(${JSON.stringify(storageKey)}),
      }))()`,
    );
    const expectedMessages = [
      "Please enter your email.",
      "Please enter a subject.",
      "Please enter a message.",
    ];
    if (
      JSON.stringify([...state.messages].sort()) !==
        JSON.stringify([...expectedMessages].sort()) ||
      state.inquiryValue !== "" ||
      state.termsChecked !== false ||
      state.stored !== null
    ) {
      throw new Error(`Unexpected blank-submit state: ${JSON.stringify(state)}`);
    }
    return state;
  });

  await test("Founder form stores unmodified subject and message without optional fields", async () => {
    const email = "founder-qa@example.com";
    const subject = "Founder QA subject — unchanged";
    const message = "Founder QA message, punctuation & spacing unchanged.";
    await setValue(client, "#contact-email", email);
    await setValue(client, "#contact-subject", subject);
    await setValue(client, "#contact-message", message);
    const optionalBefore = await evaluate(
      client,
      `({
        inquiryValue: document.querySelector("#contact-inquiry-type")?.value,
        termsChecked: document.querySelector("#contact-terms")?.checked,
      })`,
    );
    await evaluate(
      client,
      `document.querySelector("form:has(#contact-email)")?.requestSubmit()`,
    );
    await sleep(350);
    const stored = await evaluate(
      client,
      `(() => {
        const records = JSON.parse(localStorage.getItem(${JSON.stringify(storageKey)}) || "[]");
        return {
          successVisible: document.body.textContent.includes("Thanks for reaching out!"),
          count: records.length,
          record: records[0] ?? null,
        };
      })()`,
    );
    const expectedSubject = subject;
    const expectedMessage = message;
    if (
      optionalBefore.inquiryValue !== "" ||
      optionalBefore.termsChecked !== false ||
      !stored.successVisible ||
      stored.count !== 1 ||
      stored.record?.email !== email ||
      stored.record?.subject !== expectedSubject ||
      stored.record?.message !== expectedMessage
    ) {
      throw new Error(
        JSON.stringify({ optionalBefore, stored, expectedSubject, expectedMessage }),
      );
    }
    return { optionalBefore, stored };
  });

  await test("Founder trailing-slash route suppresses announcement", async () => {
    await evaluate(client, `sessionStorage.removeItem("bannerDismissed")`);
    await navigate(client, "/wdbrown/");
    const state = await evaluate(
      client,
      `({
        pathname: location.pathname,
        announcement: Boolean(document.querySelector('aside[aria-label="Vision Buildaz live announcement"]')),
        closeButton: Boolean(document.querySelector('button[aria-label="Close announcement"]')),
        bodyLocked: document.body.style.overflow === "hidden",
      })`,
    );
    if (
      state.pathname !== "/wdbrown/" ||
      state.announcement ||
      state.closeButton ||
      state.bodyLocked
    ) {
      throw new Error(`Unexpected announcement state: ${JSON.stringify(state)}`);
    }
    return state;
  });

  await test("Founder has no horizontal overflow at 800px", async () => {
    await navigate(client, "/wdbrown", 800, 900);
    const geometry = await evaluate(
      client,
      `({
        innerWidth,
        documentClientWidth: document.documentElement.clientWidth,
        documentScrollWidth: document.documentElement.scrollWidth,
        bodyWidth: Math.round(document.body.getBoundingClientRect().width),
        bodyScrollWidth: document.body.scrollWidth,
      })`,
    );
    if (
      geometry.innerWidth !== 800 ||
      geometry.documentScrollWidth > geometry.documentClientWidth ||
      geometry.bodyScrollWidth > geometry.bodyWidth
    ) {
      throw new Error(`Horizontal overflow detected: ${JSON.stringify(geometry)}`);
    }
    return geometry;
  });

  const report = {
    capturedAt: new Date().toISOString(),
    baseUrl,
    passed: results.every((result) => result.status === "passed"),
    results,
    runtimeEvents,
  };
  await writeFile(
    path.join(outputRoot, "founder-interaction-results.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  await writeFile(
    path.join(outputRoot, "founder-interaction-runtime-events.json"),
    `${JSON.stringify(runtimeEvents, null, 2)}\n`,
  );
  await writeFile(
    path.join(outputRoot, "founder-interaction-chrome-stderr.log"),
    chromeStderr,
  );

  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed || runtimeEvents.length > 0) process.exitCode = 1;
} finally {
  client?.close();
  if (chrome.exitCode === null && chrome.signalCode === null) {
    const exited = new Promise((resolve) => chrome.once("exit", resolve));
    chrome.kill("SIGTERM");
    await Promise.race([exited, sleep(2500)]);
  }
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 150,
  });
}
