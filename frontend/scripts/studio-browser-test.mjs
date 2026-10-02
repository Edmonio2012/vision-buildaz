// Run against the local Vite server and an isolated Chrome on port 9237.
// Every /api and Supabase Auth response is mocked. No real writes or AI calls.
import fs from "node:fs";
import assert from "node:assert/strict";
const targets = await (await fetch("http://127.0.0.1:9237/json/list")).json();
const ws = new WebSocket(targets.find((target) => target.type === "page").webSocketDebuggerUrl);
await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const task = pending.get(message.id);
    pending.delete(message.id);
    message.error ? task.reject(message.error) : task.resolve(message.result);
  }
  if (message.method === "Runtime.exceptionThrown")
    errors.push(
      message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text
    );
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const next = ++id;
    pending.set(next, { resolve, reject });
    ws.send(JSON.stringify({ id: next, method, params }));
  });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const evaluate = async (expression) => {
  const result = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true
  });
  if (result.exceptionDetails)
    throw new Error(result.exceptionDetails.exception?.description || "Browser evaluation failed");
  return result.result.value;
};
function fixtures() {
  if (!location.search.includes("login")) {
    sessionStorage.setItem("visionbuildaz_admin_access_token", "qa-only-token");
    sessionStorage.setItem(
      "admin_auth",
      JSON.stringify({ authenticated: true, lastActive: Date.now() })
    );
  } else {
    sessionStorage.clear();
  }
  if (!location.pathname.startsWith("/admin"))
    sessionStorage.setItem("visionbuildaz_visual_editor_mode", "true");
  let documentValue = {
    draft_version: 1,
    published_version: null,
    draft: { version: 1, pages: {} },
    published: null,
    updated_at: new Date().toISOString(),
    published_at: null
  };
  window.__qaCalls = [];
  window.__qaFail = false;
  const actual = window.fetch.bind(window);
  window.fetch = async (input, options = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.origin);
    if (!url.pathname.startsWith("/api/") && !url.pathname.startsWith("/auth/v1"))
      return actual(input, options);
    window.__qaCalls.push({ path: url.pathname, method: options.method || "GET" });
    if (window.__qaFail)
      return new Response(JSON.stringify({ message: "Test connection failure" }), { status: 503 });
    const body = options.body ? JSON.parse(options.body) : {};
    let result = {};
    if (url.pathname.includes("/auth/v1")) result = { access_token: "qa-only-token" };
    else if (url.pathname.endsWith("/ai/status"))
      result = { configured: true, model: "mock-gemini" };
    else if (url.pathname.endsWith("/ai/suggest")) {
      if (!body.consentToSendToGemini) throw new Error("Consent not sent");
      result = {
        summary: "A warmer introduction.",
        changes: [
          {
            id: body.elements[0].id,
            property: "text",
            value: "A fresh perspective starts here.",
            reason: "Clear, welcoming wording."
          },
          {
            id: body.elements[0].id,
            property: "color",
            value: "#23764c",
            reason: "A calm green accent."
          }
        ]
      };
    } else if (url.pathname.endsWith("/assets")) result = { assets: [] };
    else if (url.pathname.endsWith("/revisions"))
      result = {
        revisions: [
          {
            id: "qa-revision",
            version: 1,
            state: "draft",
            note: "First saved draft",
            created_at: new Date().toISOString()
          }
        ]
      };
    else if (url.pathname.endsWith("/restore")) {
      documentValue.draft_version++;
      result = { document: documentValue };
    } else if (url.pathname.includes("/site/full-site")) {
      if (options.method === "PUT") {
        documentValue.draft = body.draft;
        documentValue.draft_version++;
      }
      if (url.pathname.endsWith("/publish")) {
        documentValue.published = documentValue.draft;
        documentValue.published_version = documentValue.draft_version;
      }
      result = { document: documentValue };
    }
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  };
}
await send("Page.enable");
await send("Runtime.enable");
await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${fixtures.toString()})()` });
const navigate = async (path) => {
  await send("Page.navigate", { url: "http://localhost:5173" + path });
  await sleep(2400);
};
const click = async (text) => {
  assert.ok(
    await evaluate(
      `(() => { const button = Array.from(document.querySelectorAll('button')).find(el => el.textContent.trim() === ${JSON.stringify(text)}); if (!button || button.disabled) return false; button.click(); return true; })()`
    ),
    "Button available: " + text
  );
  await sleep(300);
};
const shot = async (name) => {
  const screenshot = await send("Page.captureScreenshot", { format: "jpeg", quality: 65 });
  fs.writeFileSync(`/tmp/vision-studio-${name}.jpg`, Buffer.from(screenshot.data, "base64"));
};
try {
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1050,
    deviceScaleFactor: 1,
    mobile: false
  });
  await navigate("/admin?login");
  await shot("login");
  assert.match(await evaluate("document.body.innerText"), /Make yourself at home/);
  await navigate("/admin");
  await shot("desktop");
  assert.equal(await evaluate("document.querySelectorAll('.studio-page').length"), 9);
  assert.equal(await evaluate("document.documentElement.scrollWidth > innerWidth"), false);
  await click("Pages");
  await evaluate(
    `(() => { const input = document.querySelector('[aria-label="Search pages"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'founder'); input.dispatchEvent(new Event('input',{bubbles:true})); })()`
  );
  await sleep(200);
  assert.equal(await evaluate("document.querySelectorAll('.studio-page').length"), 1);
  await click("History");
  await click("Restore draft");
  assert.ok(await evaluate('Boolean(document.querySelector("[role=dialog]"))'));
  await evaluate(
    `Array.from(document.querySelectorAll('[role=dialog] button')).find(button => button.textContent === 'Restore draft').click()`
  );
  await sleep(300);
  assert.ok(await evaluate("window.__qaCalls.some(call => call.path.endsWith('/restore'))"));
  await click("Settings");
  await shot("settings");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true
  });
  await navigate("/admin");
  await shot("mobile");
  assert.equal(await evaluate("document.documentElement.scrollWidth > innerWidth"), false);
  await evaluate(`document.querySelector('[aria-label="Open navigation"]').click()`);
  await sleep(200);
  await shot("mobile-menu");
  await click("Pages");
  assert.equal(
    await evaluate("document.querySelector('.studio-sidebar').classList.contains('open')"),
    false
  );
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1050,
    deviceScaleFactor: 1,
    mobile: false
  });
  await navigate("/about");
  await evaluate(
    `(() => { const el = Array.from(document.querySelectorAll('[data-editor-root] p')).find(el => el.childElementCount === 0 && el.textContent.trim() && el.getBoundingClientRect().width > 0); if (!el) throw new Error('No editable text'); window.__qaSelected = el; window.__qaOriginal = el.textContent; el.click(); })()`
  );
  await sleep(200);
  await click("Ask Gemini");
  await click("Make the wording warmer");
  await click("Review content to share");
  assert.equal(
    await evaluate(
      `Array.from(document.querySelectorAll('button')).find(button => button.textContent.includes('Generate suggestions')).disabled`
    ),
    true
  );
  await evaluate(`document.querySelector('.studio-editor-panel input[type=checkbox]').click()`);
  await click("Generate suggestions");
  await evaluate(
    `Array.from(document.querySelectorAll('.studio-editor-panel h3')).find(el => el.textContent === 'Your change preview')?.scrollIntoView({block:'start'})`
  );
  await shot("ai-preview");
  await click("Apply 2 changes to draft");
  assert.equal(
    await evaluate("window.__qaSelected.textContent"),
    "A fresh perspective starts here."
  );
  await evaluate(`document.querySelector('[aria-label="Undo last change"]').click()`);
  await sleep(100);
  assert.equal(await evaluate("window.__qaSelected.textContent === window.__qaOriginal"), true);
  await evaluate(`document.querySelector('[aria-label="Redo change"]').click()`);
  await sleep(100);
  assert.equal(
    await evaluate("window.__qaSelected.textContent"),
    "A fresh perspective starts here."
  );
  await click("Save draft");
  assert.ok(await evaluate("window.__qaCalls.some(call => call.method === 'PUT')"));
  await click("Publish");
  await click("Publish website");
  assert.ok(await evaluate("window.__qaCalls.some(call => call.path.endsWith('/publish'))"));
  await click("Edit");
  await shot("editor");
  await click("Reset this element");
  assert.equal(await evaluate("window.__qaSelected.textContent === window.__qaOriginal"), true);
  await click("Save draft");
  await click("Ask Gemini");
  await click("Make the wording warmer");
  await click("Review content to share");
  await evaluate(`document.querySelector('.studio-editor-panel input[type=checkbox]').click()`);
  await evaluate("window.__qaFail=true");
  await click("Generate suggestions");
  assert.match(
    await evaluate('document.querySelector("[role=alert]").textContent'),
    /Test connection failure/
  );
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(
    "PASS: dashboard, search, history restore, mobile navigation/no overflow, AI consent/preview/apply, undo/redo/reset, save/publish, API error handling. All API calls mocked."
  );
} finally {
  ws.close();
}
