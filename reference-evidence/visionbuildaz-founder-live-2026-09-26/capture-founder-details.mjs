import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const url = 'https://www.visionbuildaz.com/wdbrown';
const outputDir = '/home/edmon/Desktop/Space One/vision-buildaz/reference-evidence/visionbuildaz-founder-live-2026-09-26';
const port = 9334;
const profile = mkdtempSync(join(tmpdir(), 'founder-hover-'));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Client {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.events = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    this.ws.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        message.error ? pending.reject(new Error(message.error.message)) : pending.resolve(message.result);
      } else {
        const waiters = this.events.get(message.method) || [];
        this.events.delete(message.method);
        waiters.forEach((resolve) => resolve(message.params));
      }
    });
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  wait(method) {
    return new Promise((resolve) => {
      const waiters = this.events.get(method) || [];
      waiters.push(resolve);
      this.events.set(method, waiters);
    });
  }
}

async function evalIn(client, expression) {
  const result = await client.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'evaluation failed');
  return result.result.value;
}

async function screenshot(client, filename) {
  const result = await client.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  writeFileSync(join(outputDir, filename), Buffer.from(result.data, 'base64'));
}

async function styles(client) {
  return evalIn(client, `(() => {
    const rect = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y + scrollY), viewportY: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }; };
    const style = (el) => { const s = getComputedStyle(el); return { color: s.color, backgroundColor: s.backgroundColor, borderColor: s.borderColor, borderWidth: s.borderWidth, borderRadius: s.borderRadius, boxShadow: s.boxShadow, fontFamily: s.fontFamily, fontSize: s.fontSize, fontWeight: s.fontWeight, letterSpacing: s.letterSpacing, lineHeight: s.lineHeight, padding: s.padding, margin: s.margin, gap: s.gap }; };
    const buttons = [...document.querySelectorAll('a')].filter((a) => /Speaker Sheet|LinkTree/.test(a.textContent));
    const details = (el) => ({ text: el.textContent.replace(/\\s+/g, ' ').trim(), href: el.href, target: el.target, rect: rect(el), style: style(el), label: { rect: rect(el.querySelector('[data-testid=stylablebutton-label]')), style: style(el.querySelector('[data-testid=stylablebutton-label]')) }, icon: el.querySelector('svg') ? { rect: rect(el.querySelector('svg')), style: style(el.querySelector('svg')), fill: getComputedStyle(el.querySelector('path')).fill } : null });
    const byId = (id) => { const el = document.getElementById(id); return el ? { id, rect: rect(el), style: style(el), underlays: [...el.querySelectorAll('[data-testid=colorUnderlay]')].slice(0, 4).map((node) => ({ rect: rect(node), style: style(node) })) } : null; };
    return {
      scrollY,
      buttons: buttons.map(details),
      sections: ['SITE_HEADER','comp-maevq984','comp-mahbr6yd','comp-mahbr6yg','comp-mahbr6z7','comp-mt0wot4f','comp-mt0wp1c3','comp-mokjhy55','SITE_FOOTER'].map(byId),
    };
  })()`);
}

const chrome = spawn('google-chrome', [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-crash-reporter', '--disable-breakpad', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank',
], { stdio: 'ignore' });

let client;
try {
  let pages;
  for (let i = 0; i < 80; i++) {
    try { pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); break; } catch { await sleep(250); }
  }
  const page = pages.find((entry) => entry.type === 'page');
  client = new Client(page.webSocketDebuggerUrl);
  await client.connect();
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false, screenWidth: 1440, screenHeight: 900 });
  const loaded = client.wait('Page.loadEventFired');
  await client.send('Page.navigate', { url });
  await loaded;
  await evalIn(client, `(async () => { if (document.fonts?.ready) await document.fonts.ready; await new Promise(r => setTimeout(r, 2400)); scrollTo(0, 3210); await new Promise(r => setTimeout(r, 1000)); return true; })()`);

  const normal = await styles(client);
  await screenshot(client, 'desktop-cta-normal.png');
  const points = normal.buttons.map((button) => ({ x: button.rect.x + button.rect.width / 2, y: button.rect.viewportY + button.rect.height / 2 }));
  const hoverStates = [];
  for (let i = 0; i < points.length; i++) {
    await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...points[i] });
    await sleep(850);
    hoverStates.push(await styles(client));
    await screenshot(client, `desktop-cta-hover-${i + 1}.png`);
  }
  writeFileSync(join(outputDir, 'desktop-cta-states.json'), JSON.stringify({ capturedAt: new Date().toISOString(), normal, hoverFirst: hoverStates[0], hoverSecond: hoverStates[1] }, null, 2));
} finally {
  client?.ws?.close();
  chrome.kill('SIGTERM');
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
