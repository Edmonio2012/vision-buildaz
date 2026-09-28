import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const outputDir = fileURLToPath(new URL('.', import.meta.url));
const port = 9334;
const profile = mkdtempSync(join(tmpdir(), 'visionbuildaz-preview-'));
const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

class Client {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
  }

  async connect() {
    this.socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (!message.id) return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
      else pending.resolve(message.result);
    });
    await new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve, { once: true });
      this.socket.addEventListener('error', reject, { once: true });
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
}

async function waitForChrome() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      const pages = await response.json();
      if (pages[0]) return pages[0];
    } catch {}
    await sleep(250);
  }
  throw new Error('Chrome did not start');
}

async function preview(client, source, output, width, quality = 48) {
  await client.send('Page.navigate', { url: pathToFileURL(join(outputDir, source)).href });
  await sleep(900);
  const result = await client.send('Runtime.evaluate', {
    expression: `(async () => {
      const image = document.querySelector('img');
      if (!image.complete) await image.decode();
      document.documentElement.style.background = '#fff';
      document.body.style.margin = '0';
      image.style.display = 'block';
      image.style.width = '${width}px';
      image.style.height = 'auto';
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return { width: image.getBoundingClientRect().width, height: image.getBoundingClientRect().height };
    })()`,
    awaitPromise: true,
    returnByValue: true,
  });
  const dimensions = result.result.value;
  const captureHeight = Math.max(1, Math.ceil(dimensions.height));
  await client.send('Emulation.setDeviceMetricsOverride', {
    width,
    height: Math.min(12_000, captureHeight),
    deviceScaleFactor: 1,
    mobile: false,
  });
  const capture = await client.send('Page.captureScreenshot', {
    format: 'jpeg',
    quality,
    fromSurface: true,
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height: captureHeight, scale: 1 },
  });
  writeFileSync(join(outputDir, output), Buffer.from(capture.data, 'base64'));
}

const chrome = spawn('google-chrome', [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--allow-file-access-from-files',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: 'ignore' });

try {
  const page = await waitForChrome();
  const client = new Client(page.webSocketDebuggerUrl);
  await client.connect();
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await preview(client, 'desktop-1440x900-full-page.png', 'desktop-full-page-preview.jpg', 360, 50);
  await preview(client, 'mobile-390x844-full-page.png', 'mobile-full-page-preview.jpg', 195, 48);
  client.socket.close();
} finally {
  chrome.kill('SIGTERM');
  await sleep(250);
  rmSync(profile, { recursive: true, force: true });
}
