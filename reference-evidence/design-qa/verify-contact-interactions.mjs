import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const outputRoot = fileURLToPath(new URL(".", import.meta.url));
const baseUrl = (process.env.CONTACT_QA_BASE_URL ?? "http://127.0.0.1:4173").replace(/\/$/, "");
const chromeBin = process.env.CHROME_BIN ?? "/usr/bin/google-chrome";
const debugPort = Number(process.env.CONTACT_INTERACTION_QA_DEBUG_PORT ?? 9243);
const storageKey = "contact_submissions";
const socialsStorageKey = "social_links_data";
const speakerSheetUrl =
  "https://www.visionbuildaz.com/_files/ugd/7fb596_b7ba1f1b57fd49b3a732819124d5f4b7.pdf";
const linktreeUrl = "https://linktr.ee/visionbuildaz";
const expectedSocials = [
  ["TikTok", "https://www.tiktok.com/@visionbuildaz"],
  ["Instagram", "https://www.instagram.com/visionbuildaz"],
  ["YouTube", "https://www.youtube.com/@visionbuildaz"],
  ["Facebook", "https://www.facebook.com/visionbuildaz"],
  ["LinkedIn", "https://il.linkedin.com/company/visionbuildaz"],
];
const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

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

async function navigate(client, route = "/contact", width = 1839, height = 961) {
  const mobile = width < 600;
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
  const loaded = client.once("Page.loadEventFired").catch(() => null);
  await client.send("Page.navigate", { url: `${baseUrl}${route}` });
  await loaded;
  await evaluate(
    client,
    `(async () => {
      document.querySelector('button[aria-label="Close announcement"]')?.click();
      if (document.fonts?.ready) await document.fonts.ready;
      await Promise.all([...document.images].map((image) => {
        if (image.complete) return Promise.resolve();
        return new Promise((resolve) => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        });
      }));
      await new Promise((resolve) => setTimeout(resolve, 450));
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
      const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value");
      descriptor.set.call(element, ${JSON.stringify(value)});
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`,
  );
  if (!changed) throw new Error(`Missing form control: ${selector}`);
  await sleep(80);
}

async function ctaStates(client) {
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
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          center: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
        };
      });
    })()`,
  );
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

const profile = await mkdtemp(path.join(tmpdir(), "vision-buildaz-contact-interaction-qa-"));
const chrome = spawn(
  chromeBin,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-crash-reporter",
    "--disable-breakpad",
    "--hide-scrollbars",
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profile}`,
    "--window-size=1839,961",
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
    runtimeEvents.push({ type: `log-${entry.level}`, text: entry.text, url: entry.url });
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

  await test("Contact desktop structure and exact reference geometry", async () => {
    await navigate(client);
    const state = await evaluate(
      client,
      `(() => {
        const normalize = (value) => (value || "").replace(/\\s+/g, " ").trim();
        const findText = (selector, pattern) =>
          [...document.querySelectorAll(selector)].find((element) => pattern.test(normalize(element.textContent)));
        const rect = (selector) => {
          const element = typeof selector === "string" ? document.querySelector(selector) : selector;
          if (!element) return null;
          const value = element.getBoundingClientRect();
          return { width: Math.round(value.width), height: Math.round(value.height) };
        };
        const style = (element) => element ? getComputedStyle(element) : null;
        const heading = findText("h1,h2", /LET'S STAY IN TOUCH/i);
        const contactSection = heading?.closest("section");
        const submit = document.querySelector('form:has(#contact-email) button[type="submit"]');
        const ctas = [${JSON.stringify(speakerSheetUrl)}, ${JSON.stringify(linktreeUrl)}]
          .map((href) => [...document.querySelectorAll("a")].find((link) => link.href === href));
        return {
          bodyText: normalize(document.body.textContent),
          contactHeading: normalize(heading?.textContent),
          contactBackground: style(contactSection)?.backgroundColor,
          promptVisible: normalize(document.body.textContent).includes("Please Complete Form Details"),
          fields: {
            email: rect("#contact-email"),
            subject: rect("#contact-subject"),
            message: rect("#contact-message"),
            submit: rect(submit),
          },
          fieldColors: ["#contact-email", "#contact-subject", "#contact-message"].map((selector) =>
            style(document.querySelector(selector))?.backgroundColor,
          ),
          controls: {
            textInputs: document.querySelectorAll('form:has(#contact-email) input:not([type="hidden"])').length,
            textareas: document.querySelectorAll("form:has(#contact-email) textarea").length,
            selects: document.querySelectorAll("form:has(#contact-email) select").length,
            checkboxes: document.querySelectorAll('form:has(#contact-email) input[type="checkbox"]').length,
          },
          ctas: ctas.map((element) => rect(element)),
          copyrightVisible: /Copyright Vision Buildaz, LLC 2026\s*\|\s*Miami, Florida/.test(normalize(document.body.textContent)),
        };
      })()`,
    );
    const near = (value, expected, tolerance = 2) =>
      typeof value === "number" && Math.abs(value - expected) <= tolerance;
    const requiredCopy = [
      "TAILORED MENTORSHIP",
      "& COACHING",
      "Are you ready to take the next step toward achieving your goals?",
      "Contact Vision Buildaz today to schedule a consultation.",
      "Whether you’re interested in one-on-one coaching, workshops, or financial mentorship, we’re here to help.",
      "You Ready? Let’s Grow!®",
    ];
    const geometryPass =
      near(state.fields.email?.width, 410) &&
      near(state.fields.email?.height, 55) &&
      near(state.fields.subject?.width, 410) &&
      near(state.fields.subject?.height, 55) &&
      near(state.fields.message?.width, 410) &&
      near(state.fields.message?.height, 108) &&
      near(state.fields.submit?.width, 144) &&
      near(state.fields.submit?.height, 50) &&
      state.ctas.every((rectValue) => near(rectValue?.width, 326) && near(rectValue?.height, 76));
    if (
      state.contactHeading !== "LET'S STAY IN TOUCH" ||
      state.contactBackground !== "rgb(27, 36, 79)" ||
      !state.promptVisible ||
      requiredCopy.some((copy) => !state.bodyText.includes(copy)) ||
      !geometryPass ||
      state.fieldColors.some((color) => color !== "rgb(230, 194, 20)") ||
      JSON.stringify(state.controls) !==
        JSON.stringify({ textInputs: 2, textareas: 1, selects: 0, checkboxes: 0 }) ||
      !state.copyrightVisible
    ) {
      throw new Error(`Contact reference mismatch: ${JSON.stringify({ state, geometryPass })}`);
    }
    return state;
  });

  await test("Contact CTA destinations and external-link attributes are exact", async () => {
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
      throw new Error(`Unexpected Contact CTAs: ${JSON.stringify(links)}`);
    }
    return links;
  });

  await test("Contact CTA hover states are blue, white, and independent", async () => {
    await evaluate(
      client,
      `(() => {
        const first = [...document.querySelectorAll("a")].find((link) => link.href === ${JSON.stringify(speakerSheetUrl)});
        first?.scrollIntoView({ block: "center", behavior: "instant" });
      })()`,
    );
    await sleep(300);
    await client.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 4, y: 4 });
    await sleep(250);
    const normal = await ctaStates(client);
    if (normal.some((state) => !state)) throw new Error("Missing one or both Contact CTAs");

    await client.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...normal[0].center });
    await sleep(350);
    const firstHovered = await ctaStates(client);
    await client.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 4, y: 4 });
    await sleep(250);
    const reset = await ctaStates(client);
    await client.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...reset[1].center });
    await sleep(350);
    const secondHovered = await ctaStates(client);

    const blue = "rgb(104, 154, 222)";
    const white = "rgb(255, 255, 255)";
    const gold = "rgb(230, 194, 20)";
    const dark = "rgb(65, 65, 65)";
    const normalPass = normal.every(
      (state) => state.backgroundColor === gold && state.color === dark,
    );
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
    if (!normalPass || !firstPass || !secondPass) {
      throw new Error(
        JSON.stringify({ normalPass, firstPass, secondPass, normal, firstHovered, secondHovered }),
      );
    }
    return { normal, firstHovered, secondHovered };
  });

  await test("Contact form preserves blank and invalid-email validation", async () => {
    await evaluate(client, `localStorage.removeItem(${JSON.stringify(storageKey)})`);
    await evaluate(client, `document.querySelector("form:has(#contact-email)")?.requestSubmit()`);
    await sleep(250);
    const blank = await evaluate(
      client,
      `(() => ({
        messages: [...document.querySelectorAll('[id$="-error"]')]
          .map((element) => element.textContent.trim()),
        invalid: ["contact-email", "contact-subject", "contact-message"].map((id) =>
          document.getElementById(id)?.getAttribute("aria-invalid"),
        ),
        stored: localStorage.getItem(${JSON.stringify(storageKey)}),
      }))()`,
    );
    const expectedMessages = [
      "Please enter your email.",
      "Please enter a subject.",
      "Please enter a message.",
    ];
    if (
      JSON.stringify([...blank.messages].sort()) !== JSON.stringify([...expectedMessages].sort()) ||
      blank.stored !== null
    ) {
      throw new Error(`Unexpected blank-submit state: ${JSON.stringify(blank)}`);
    }

    await setValue(client, "#contact-email", "not-an-email");
    await setValue(client, "#contact-subject", "Validation subject");
    await setValue(client, "#contact-message", "Validation message");
    await evaluate(client, `document.querySelector("form:has(#contact-email)")?.requestSubmit()`);
    await sleep(250);
    const invalid = await evaluate(
      client,
      `({
        errors: [...document.querySelectorAll('[id$="-error"]')].map((element) => element.textContent.trim()),
        stored: localStorage.getItem(${JSON.stringify(storageKey)}),
      })`,
    );
    if (
      JSON.stringify(invalid.errors) !== JSON.stringify(["Please enter a valid email."]) ||
      invalid.stored !== null
    ) {
      throw new Error(`Unexpected invalid-email state: ${JSON.stringify(invalid)}`);
    }
    return { blank, invalid };
  });

  await test("Contact form stores the original record shape and resets after success", async () => {
    const email = "contact-qa@example.com";
    const subjectInput = "  Contact QA subject  ";
    const messageInput = "  Contact QA message, punctuation & spacing preserved internally.  ";
    const expectedSubject = subjectInput.trim();
    const expectedMessage = messageInput.trim();
    await setValue(client, "#contact-email", email);
    await setValue(client, "#contact-subject", subjectInput);
    await setValue(client, "#contact-message", messageInput);
    await evaluate(client, `document.querySelector("form:has(#contact-email)")?.requestSubmit()`);
    await sleep(350);
    const state = await evaluate(
      client,
      `(() => {
        const records = JSON.parse(localStorage.getItem(${JSON.stringify(storageKey)}) || "[]");
        const record = records[0] ?? null;
        return {
          successVisible: document.body.textContent.includes("Thanks for reaching out!"),
          values: ["#contact-email", "#contact-subject", "#contact-message"].map(
            (selector) => document.querySelector(selector)?.value,
          ),
          count: records.length,
          record,
          keys: record ? Object.keys(record).sort() : [],
        };
      })()`,
    );
    const expectedKeys = [
      "email",
      "id",
      "message",
      "name",
      "phone",
      "read",
      "subject",
      "submittedAt",
    ].sort();
    const recordPass =
      state.count === 1 &&
      state.record?.email === email &&
      state.record?.subject === expectedSubject &&
      state.record?.name === expectedSubject &&
      state.record?.message === expectedMessage &&
      state.record?.phone === "" &&
      state.record?.read === false &&
      /^lead-[a-z0-9]+-[a-z0-9]+$/i.test(state.record?.id ?? "") &&
      Number.isFinite(Date.parse(state.record?.submittedAt ?? ""));
    if (
      !state.successVisible ||
      !state.values.every((value) => value === "") ||
      JSON.stringify(state.keys) !== JSON.stringify(expectedKeys) ||
      !recordPass
    ) {
      throw new Error(JSON.stringify({ state, expectedKeys, recordPass }));
    }
    return state;
  });

  await test("Contact footer exposes all five canonical social links", async () => {
    await evaluate(client, `localStorage.removeItem(${JSON.stringify(socialsStorageKey)})`);
    await navigate(client);
    const socials = await evaluate(
      client,
      `(() => {
        const labels = new Set(${JSON.stringify(expectedSocials.map(([label]) => label))});
        return [...document.querySelectorAll("a[aria-label]")]
          .filter((link) => labels.has(link.getAttribute("aria-label")))
          .map((link) => ({
            label: link.getAttribute("aria-label"),
            href: link.href,
            target: link.getAttribute("target"),
            rel: link.getAttribute("rel"),
          }));
      })()`,
    );
    const simplified = socials.map(({ label, href }) => [label, href]);
    const safeExternal = socials.every(
      ({ target, rel }) =>
        target === "_blank" && rel?.includes("noopener") && rel?.includes("noreferrer"),
    );
    if (JSON.stringify(simplified) !== JSON.stringify(expectedSocials) || !safeExternal) {
      throw new Error(`Unexpected footer socials: ${JSON.stringify(socials)}`);
    }
    return socials;
  });

  for (const viewport of [
    { width: 1839, height: 961, label: "desktop" },
    { width: 800, height: 900, label: "tablet" },
    { width: 390, height: 844, label: "mobile" },
  ]) {
    await test(
      `Contact blank-submit validation feedback does not overlap controls at ${viewport.label} width`,
      async () => {
        await navigate(client, "/contact", viewport.width, viewport.height);
        await evaluate(
          client,
          `(async () => {
            const form = document.querySelector("form:has(#contact-email)");
            form?.scrollIntoView({ block: "center", behavior: "instant" });
            await new Promise((resolve) => setTimeout(resolve, 700));
            form?.requestSubmit();
            await new Promise((resolve) => setTimeout(resolve, 300));
            return true;
          })()`,
        );
        const layout = await evaluate(
          client,
          `(() => {
            const rect = (element) => {
              if (!element) return null;
              const value = element.getBoundingClientRect();
              return {
                x: Number(value.x.toFixed(2)),
                y: Number(value.y.toFixed(2)),
                width: Number(value.width.toFixed(2)),
                height: Number(value.height.toFixed(2)),
                right: Number(value.right.toFixed(2)),
                bottom: Number(value.bottom.toFixed(2)),
              };
            };
            const intersects = (first, second) =>
              first &&
              second &&
              first.x < second.right &&
              first.right > second.x &&
              first.y < second.bottom &&
              first.bottom > second.y;
            const errors = [...document.querySelectorAll('form:has(#contact-email) [id$="-error"]')]
              .map((element) => ({ id: element.id, text: element.textContent.trim(), rect: rect(element) }));
            const submitElement = document.querySelector('form:has(#contact-email) button[type="submit"]');
            const submit = rect(submitElement);
            const ctas = [${JSON.stringify(speakerSheetUrl)}, ${JSON.stringify(linktreeUrl)}]
              .map((href) => [...document.querySelectorAll("a")].find((link) => link.href === href))
              .filter(Boolean)
              .map((element) => ({ text: element.textContent.replace(/\\s+/g, " ").trim(), rect: rect(element) }));
            const errorSubmitOverlaps = errors
              .filter((error) => intersects(error.rect, submit))
              .map((error) => error.id);
            const errorCtaOverlaps = errors.flatMap((error) =>
              ctas
                .filter((cta) => intersects(error.rect, cta.rect))
                .map((cta) => ({ error: error.id, cta: cta.text })),
            );
            return {
              viewport: { width: innerWidth, height: innerHeight },
              errors,
              submit,
              ctas,
              errorSubmitOverlaps,
              errorCtaOverlaps,
            };
          })()`,
        );
        if (
          layout.errors.length !== 3 ||
          !layout.submit ||
          layout.ctas.length !== 2 ||
          layout.errorSubmitOverlaps.length > 0 ||
          layout.errorCtaOverlaps.length > 0
        ) {
          throw new Error(`Blank-submit overlap detected: ${JSON.stringify(layout)}`);
        }
        return layout;
      },
    );

    await test(`Contact has no horizontal overflow at ${viewport.label} width`, async () => {
      await navigate(client, "/contact", viewport.width, viewport.height);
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
        geometry.innerWidth !== viewport.width ||
        geometry.documentScrollWidth > geometry.documentClientWidth ||
        geometry.bodyScrollWidth > geometry.bodyWidth
      ) {
        throw new Error(`Horizontal overflow detected: ${JSON.stringify(geometry)}`);
      }
      return geometry;
    });
  }

  const report = {
    capturedAt: new Date().toISOString(),
    baseUrl,
    passed: results.every((result) => result.status === "passed") && runtimeEvents.length === 0,
    results,
    runtimeEvents,
  };
  await writeFile(
    path.join(outputRoot, "contact-interaction-results.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  await writeFile(
    path.join(outputRoot, "contact-interaction-runtime-events.json"),
    `${JSON.stringify(runtimeEvents, null, 2)}\n`,
  );
  await writeFile(path.join(outputRoot, "contact-interaction-chrome-stderr.log"), chromeStderr);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
} finally {
  client?.close();
  if (chrome.exitCode === null && chrome.signalCode === null) {
    const exited = new Promise((resolve) => chrome.once("exit", resolve));
    chrome.kill("SIGTERM");
    await Promise.race([exited, sleep(2500)]);
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });
}
