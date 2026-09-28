import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const outputRoot = path.resolve("reference-evidence/design-qa");
const debugPort = 9237;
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

async function navigate(
  client,
  route,
  width = 1440,
  height = 900,
  mobile = false,
) {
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
  await sleep(1000);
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
        response.exceptionDetails.text,
    );
  }
  return response.result.value;
}

async function setValue(client, selector, value) {
  return evaluate(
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
}

await mkdir(outputRoot, { recursive: true });

const chrome = spawn(
  "/usr/bin/google-chrome",
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=/tmp/vision-buildaz-interaction-qa-cdp-${process.pid}`,
    "about:blank",
  ],
  { stdio: ["ignore", "pipe", "pipe"] },
);

const results = [];
const runtimeEvents = [];

async function test(name, callback) {
  try {
    const details = await callback();
    results.push({ name, status: "passed", details });
  } catch (error) {
    results.push({ name, status: "failed", details: String(error) });
  }
}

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
    if (entry.level === "error") {
      runtimeEvents.push({
        type: "console-error",
        text: entry.text,
        url: entry.url,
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

  await test("announcement opens and dismisses with Escape", async () => {
    await navigate(client, "/");
    await evaluate(client, "sessionStorage.removeItem('bannerDismissed')");
    await navigate(client, "/");
    await sleep(300);
    const opened = await evaluate(
      client,
      `Boolean(document.querySelector('aside[aria-label="Vision Buildaz live announcement"]')) && document.body.style.overflow === "hidden"`,
    );
    await evaluate(
      client,
      `window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))`,
    );
    await sleep(550);
    const dismissed = await evaluate(
      client,
      `!document.querySelector('aside[aria-label="Vision Buildaz live announcement"]') && sessionStorage.getItem("bannerDismissed") === "true" && document.body.style.overflow !== "hidden"`,
    );
    if (!opened || !dismissed)
      throw new Error(`opened=${opened}, dismissed=${dismissed}`);
    return { opened, dismissed };
  });

  await test("Let's Grow opens the classroom directly", async () => {
    await navigate(client, "/", 390, 844, true);
    const initial = await evaluate(
      client,
      `(() => ({
        innerWidth,
        openerExists: Boolean(document.querySelector('button[aria-label="Open navigation menu"]')),
        menuExists: Boolean(document.querySelector("#mobile-primary-menu")),
        sessionDismissed: sessionStorage.getItem("bannerDismissed")
      }))()`,
    );
    const clicked = await evaluate(
      client,
      `(() => {
        const button = document.querySelector('button[aria-label="Open navigation menu"]');
        button?.click();
        return Boolean(button);
      })()`,
    );
    await sleep(500);
    const menuState = await evaluate(
      client,
      `(() => {
        const button = document.querySelector('button[aria-controls="mobile-primary-menu"]');
        const menu = document.querySelector("#mobile-primary-menu");
        return {
          closeButtonExists: Boolean(document.querySelector('button[aria-label="Close navigation menu"]')),
          expanded: button?.getAttribute("aria-expanded"),
          menuHeight: menu?.getBoundingClientRect().height ?? 0,
          hasClassroomLink: Boolean(menu?.querySelector('a[href="/digital-classroom"]')),
          hasLetsGrowLink: Boolean(menu?.querySelector('a[href="/youreadyletsgrowdigital"]')),
          hasContactLink: Boolean(menu?.querySelector('a[href="/contact"]'))
        };
      })()`,
    );
    const opened = Boolean(
      clicked &&
      menuState.expanded === "true" &&
      menuState.menuHeight > 0 &&
      !menuState.hasClassroomLink &&
      menuState.hasLetsGrowLink &&
      menuState.hasContactLink,
    );
    const letsGrowClicked = await evaluate(
      client,
      `(() => {
        const link = document.querySelector('#mobile-primary-menu a[href="/youreadyletsgrowdigital"]');
        link?.click();
        return Boolean(link);
      })()`,
    );
    await sleep(700);
    const reachedClassroom = await evaluate(
      client,
      `location.pathname === "/youreadyletsgrowdigital" && Boolean(document.querySelector("#growth-planner")) && Boolean(document.querySelector("#course-library")) && !document.body.textContent.includes("The Movement")`,
    );
    if (!opened || !reachedClassroom) {
      throw new Error(
        JSON.stringify({
          initial,
          clicked,
          menuState,
          letsGrowClicked,
          reachedClassroom,
        }),
      );
    }
    return { opened, reachedClassroom };
  });

  await test("contact validation and local submission", async () => {
    await navigate(client, "/contact");
    await evaluate(client, `localStorage.removeItem("contact_submissions")`);
    await evaluate(
      client,
      `document.querySelector("form:has(#contact-email)")?.requestSubmit()`,
    );
    await sleep(250);
    const errors = await evaluate(
      client,
      `document.body.textContent.includes("Please enter your email.") && document.body.textContent.includes("Please enter a subject.") && document.body.textContent.includes("Please enter a message.")`,
    );
    await setValue(client, "#contact-email", "qa@example.com");
    await setValue(client, "#contact-subject", "QA message");
    await setValue(
      client,
      "#contact-message",
      "Preserved contact form behavior.",
    );
    await evaluate(
      client,
      `document.querySelector("form:has(#contact-email)")?.requestSubmit()`,
    );
    await sleep(350);
    const submitted = await evaluate(
      client,
      `(() => {
        const records = JSON.parse(localStorage.getItem("contact_submissions") || "[]");
        return document.body.textContent.includes("Thanks for reaching out!") && records[0]?.email === "qa@example.com";
      })()`,
    );
    if (!errors || !submitted)
      throw new Error(`errors=${errors}, submitted=${submitted}`);
    return { validationErrorsShown: errors, stored: submitted };
  });

  await test("about contact variant preserves submission behavior", async () => {
    await navigate(client, "/about");
    await evaluate(client, `localStorage.removeItem("contact_submissions")`);
    const headingMatches = await evaluate(
      client,
      `document.body.textContent.includes("LET'S STAY IN TOUCH") && document.body.textContent.includes("Please Complete Form Details")`,
    );
    await evaluate(
      client,
      `document.querySelector("form:has(#contact-email)")?.requestSubmit()`,
    );
    await sleep(250);
    const validationErrorsShown = await evaluate(
      client,
      `document.body.textContent.includes("Please enter your email.") && document.body.textContent.includes("Please enter a subject.") && document.body.textContent.includes("Please enter a message.")`,
    );
    await setValue(client, "#contact-email", "about-qa@example.com");
    await setValue(client, "#contact-subject", "About page QA");
    await setValue(
      client,
      "#contact-message",
      "Reference-matched About form behavior.",
    );
    await evaluate(
      client,
      `document.querySelector("form:has(#contact-email)")?.requestSubmit()`,
    );
    await sleep(350);
    const stored = await evaluate(
      client,
      `(() => {
        const records = JSON.parse(localStorage.getItem("contact_submissions") || "[]");
        return document.body.textContent.includes("Thanks for reaching out!") && records[0]?.email === "about-qa@example.com";
      })()`,
    );
    if (!headingMatches || !validationErrorsShown || !stored) {
      throw new Error(
        `headingMatches=${headingMatches}, validationErrorsShown=${validationErrorsShown}, stored=${stored}`,
      );
    }
    return { headingMatches, validationErrorsShown, stored };
  });

  await test("booking completes and stores the request", async () => {
    await navigate(client, "/booking-calendar/strategic-planning");
    const detailsToggled = await evaluate(
      client,
      `(() => {
        const button = [...document.querySelectorAll("button")].find((item) => item.textContent.trim().startsWith("More details"));
        button?.click();
        return Boolean(button);
      })()`,
    );
    await sleep(180);
    const detailsVisible = await evaluate(
      client,
      `document.body.textContent.includes("PRICES VARIES")`,
    );
    await evaluate(
      client,
      `([...document.querySelectorAll("button")].find((item) => item.textContent.trim() === "Next"))?.click()`,
    );
    await sleep(250);
    const inputCount = await evaluate(
      client,
      `document.querySelectorAll("form input").length`,
    );
    await evaluate(
      client,
      `(() => {
        const values = ["QA Booker", "booking@example.com", "+15555550123"];
        [...document.querySelectorAll("form input")].forEach((element, index) => {
          const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value");
          descriptor.set.call(element, values[index]);
          element.dispatchEvent(new Event("input", { bubbles: true }));
          element.dispatchEvent(new Event("change", { bubbles: true }));
        });
      })()`,
    );
    await sleep(250);
    await evaluate(client, `document.querySelector("form")?.requestSubmit()`);
    await sleep(600);
    const confirmed = await evaluate(
      client,
      `(() => {
        const records = JSON.parse(localStorage.getItem("contact_submissions") || "[]");
        return document.body.textContent.includes("You're booked!") && records.some((record) => record.subject === "Booking request — STRATEGIC PLANNING");
      })()`,
    );
    if (!detailsToggled || !detailsVisible || inputCount !== 3 || !confirmed) {
      throw new Error(
        `detailsToggled=${detailsToggled}, detailsVisible=${detailsVisible}, inputCount=${inputCount}, confirmed=${confirmed}`,
      );
    }
    return { detailsVisible, inputCount, confirmed };
  });

  await test("mindset expandable copy remains interactive", async () => {
    await navigate(client, "/mindset");
    const before = await evaluate(
      client,
      `[...document.querySelectorAll("button")].filter((item) => item.textContent.trim() === "Continue reading").length`,
    );
    await evaluate(
      client,
      `([...document.querySelectorAll("button")].find((item) => item.textContent.trim() === "Continue reading"))?.click()`,
    );
    await sleep(250);
    const after = await evaluate(
      client,
      `[...document.querySelectorAll("button")].filter((item) => item.textContent.trim() === "Continue reading").length`,
    );
    if (!(before === 2 && after === 1))
      throw new Error(`before=${before}, after=${after}`);
    return { before, after };
  });

  await test("classroom planner and filters persist", async () => {
    await navigate(client, "/youreadyletsgrowdigital");
    await evaluate(client, `localStorage.removeItem("yrlgd_growth_plan")`);
    await setValue(
      client,
      'input[placeholder="Add your own step"]',
      "Review my notes",
    );
    await evaluate(
      client,
      `([...document.querySelectorAll("button")].find((item) => item.textContent.trim() === "Add"))?.click()`,
    );
    await evaluate(
      client,
      `([...document.querySelectorAll("button")].find((item) => item.textContent.includes("Find Clarity")))?.click()`,
    );
    await sleep(350);
    const plannerStored = await evaluate(
      client,
      `(() => {
        const planner = JSON.parse(localStorage.getItem("yrlgd_growth_plan") || "{}");
        return planner.focusId === "clarity" && planner.tasks?.includes("Review my notes");
      })()`,
    );
    const before = await evaluate(
      client,
      `document.querySelectorAll('#course-library a[href^="/youreadyletsgrowdigital/"]').length`,
    );
    const filterClicked = await evaluate(
      client,
      `(() => {
        const button = [...document.querySelectorAll("#course-library button")].find((item) => item.textContent.trim().toLowerCase() === "momentum");
        button?.click();
        return Boolean(button);
      })()`,
    );
    await sleep(350);
    const after = await evaluate(
      client,
      `document.querySelectorAll('#course-library a[href^="/youreadyletsgrowdigital/"]').length`,
    );
    if (!plannerStored || !filterClicked || !(before >= 4 && after === 1)) {
      throw new Error(
        `plannerStored=${plannerStored}, filterClicked=${filterClicked}, before=${before}, after=${after}`,
      );
    }
    return {
      plannerStored,
      courseCountBefore: before,
      courseCountAfter: after,
    };
  });

  await test("course progress toggle persists", async () => {
    await navigate(client, "/youreadyletsgrowdigital/starter-library");
    await evaluate(client, `localStorage.removeItem("yrlgd_progress")`);
    const clicked = await evaluate(
      client,
      `(() => {
        const button = [...document.querySelectorAll("button")].find((item) => item.textContent.trim() === "Mark as Complete");
        button?.click();
        return Boolean(button);
      })()`,
    );
    await sleep(300);
    const stored = await evaluate(
      client,
      `JSON.parse(localStorage.getItem("yrlgd_progress") || "{}")["newsletter-pdf"] === true`,
    );
    if (!clicked || !stored)
      throw new Error(`clicked=${clicked}, stored=${stored}`);
    return { clicked, stored };
  });

  await test("admin login controls remain operational", async () => {
    await navigate(client, "/admin");
    const initialDisabled = await evaluate(
      client,
      `document.querySelector('button[type="submit"]')?.disabled === true`,
    );
    await setValue(client, "input:not([type])", "qa-admin");
    await setValue(client, 'input[type="password"]', "qa-password");
    await sleep(180);
    const enabledAfterInput = await evaluate(
      client,
      `document.querySelector('button[type="submit"]')?.disabled === false`,
    );
    if (!initialDisabled || !enabledAfterInput) {
      throw new Error(
        `initialDisabled=${initialDisabled}, enabledAfterInput=${enabledAfterInput}`,
      );
    }
    return { initialDisabled, enabledAfterInput };
  });

  const finalResult =
    results.every((result) => result.status === "passed") &&
    runtimeEvents.length === 0;
  await writeFile(
    path.join(outputRoot, "interaction-results.json"),
    `${JSON.stringify({ finalResult: finalResult ? "passed" : "failed", results, runtimeEvents }, null, 2)}\n`,
  );
  client.close();
} finally {
  chrome.kill("SIGTERM");
}
