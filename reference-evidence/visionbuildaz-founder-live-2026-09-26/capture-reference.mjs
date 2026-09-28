import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const targetUrl = 'https://www.visionbuildaz.com/wdbrown';
const outputDir = fileURLToPath(new URL('.', import.meta.url));
const browserPort = 9333;
const chromeProfile = mkdtempSync(join(tmpdir(), 'visionbuildaz-reference-'));
const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

mkdirSync(join(outputDir, 'assets'), { recursive: true });
mkdirSync(join(outputDir, 'styles'), { recursive: true });

class CdpClient {
  constructor(url) {
    this.url = url;
    this.nextId = 0;
    this.pending = new Map();
    this.eventWaiters = new Map();
  }

  async connect() {
    this.socket = new WebSocket(this.url);
    this.socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }

      const waiters = this.eventWaiters.get(message.method) ?? [];
      this.eventWaiters.delete(message.method);
      for (const waiter of waiters) waiter.resolve(message.params);
    });

    await new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve, { once: true });
      this.socket.addEventListener('error', reject, { once: true });
    });
  }

  send(method, params = {}) {
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  waitFor(method, timeoutMs = 45_000) {
    return new Promise((resolve, reject) => {
      const waiters = this.eventWaiters.get(method) ?? [];
      waiters.push({ resolve, reject });
      this.eventWaiters.set(method, waiters);
      setTimeout(() => {
        const current = this.eventWaiters.get(method) ?? [];
        const index = current.findIndex((entry) => entry.resolve === resolve);
        if (index >= 0) current.splice(index, 1);
        if (current.length) this.eventWaiters.set(method, current);
        else this.eventWaiters.delete(method);
        reject(new Error(`Timed out waiting for ${method}`));
      }, timeoutMs).unref();
    });
  }

  close() {
    this.socket?.close();
  }
}

async function fetchJson(url, attempts = 80) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      return await response.json();
    } catch (error) {
      lastError = error;
      await delay(250);
    }
  }
  throw lastError;
}

async function evaluate(client, expression) {
  const result = await client.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || 'Browser evaluation failed');
  }
  return result.result.value;
}

function saveBase64(filename, data) {
  writeFileSync(join(outputDir, filename), Buffer.from(data, 'base64'));
}

async function takeViewportScreenshot(client, filename) {
  const { data } = await client.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  });
  saveBase64(filename, data);
}

async function takeFullPageScreenshot(client, filename, viewportWidth) {
  const metrics = await client.send('Page.getLayoutMetrics');
  const content = metrics.cssContentSize ?? metrics.contentSize;
  const width = Math.min(2_400, Math.max(viewportWidth, Math.ceil(content.width)));
  const height = Math.min(50_000, Math.max(1, Math.ceil(content.height)));
  const { data } = await client.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height, scale: 1 },
  });
  saveBase64(filename, data);
  return { width, height };
}

const browserInventoryExpression = `(() => {
  const normalize = (value) => (value || '').replace(/\\s+/g, ' ').trim();
  const isVisible = (element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && rect.width > 0 && rect.height > 0;
  };
  const rectOf = (element) => {
    const rect = element.getBoundingClientRect();
    return {
      x: Math.round(rect.x),
      y: Math.round(rect.y + scrollY),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };
  };
  const nodeInfo = (element) => {
    const style = getComputedStyle(element);
    return {
      tag: element.tagName.toLowerCase(),
      id: element.id || null,
      classes: [...element.classList].slice(0, 8),
      role: element.getAttribute('role'),
      ariaLabel: element.getAttribute('aria-label'),
      text: normalize(element.innerText || element.textContent).slice(0, 600),
      rect: rectOf(element),
      style: {
        display: style.display,
        position: style.position,
        color: style.color,
        backgroundColor: style.backgroundColor,
        backgroundImage: style.backgroundImage,
        borderColor: style.borderColor,
        borderRadius: style.borderRadius,
        boxShadow: style.boxShadow,
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        letterSpacing: style.letterSpacing,
        lineHeight: style.lineHeight,
        textAlign: style.textAlign,
        textTransform: style.textTransform,
        padding: style.padding,
        margin: style.margin,
        gap: style.gap,
      },
    };
  };
  const all = [...document.querySelectorAll('body *')].filter(isVisible);
  const exactTextNodes = all.filter((element) => {
    const text = normalize(element.innerText || element.textContent);
    if (!text || text.length > 500) return false;
    return ![...element.children].some((child) => normalize(child.innerText || child.textContent) === text);
  });
  const counts = (values) => Object.entries(values.reduce((accumulator, value) => {
    if (!value) return accumulator;
    accumulator[value] = (accumulator[value] || 0) + 1;
    return accumulator;
  }, {})).sort((a, b) => b[1] - a[1]);
  const textStyles = exactTextNodes.map((element) => getComputedStyle(element));
  const backgroundUrls = [...new Set(all.flatMap((element) => {
    const value = getComputedStyle(element).backgroundImage;
    return [...value.matchAll(/url\\(["']?(.+?)["']?\\)/g)].map((match) => match[1]);
  }))];
  const sheets = [...document.styleSheets].map((sheet, index) => {
    let ruleCount = null;
    try { ruleCount = sheet.cssRules.length; } catch {}
    return { index, href: sheet.href, media: sheet.media?.mediaText || '', disabled: sheet.disabled, ruleCount };
  });
  return {
    capturedAt: new Date().toISOString(),
    url: location.href,
    title: document.title,
    description: document.querySelector('meta[name=description]')?.content || null,
    viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
    document: {
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      bodyWidth: document.body.getBoundingClientRect().width,
      bodyHeight: document.body.getBoundingClientRect().height,
    },
    landmarks: [...document.querySelectorAll('header, nav, main, section, footer, aside, [role=region]')]
      .filter(isVisible).map(nodeInfo),
    headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(isVisible).map(nodeInfo),
    visibleTextNodes: exactTextNodes.map(nodeInfo),
    links: [...document.querySelectorAll('a')].filter(isVisible).map((element) => ({
      ...nodeInfo(element),
      href: element.href,
      target: element.target || null,
    })),
    controls: [...document.querySelectorAll('button,input,textarea,select,[role=button],[tabindex]')]
      .filter(isVisible).map((element) => ({
        ...nodeInfo(element),
        type: element.type || null,
        name: element.name || null,
        placeholder: element.placeholder || null,
        value: element.value || null,
      })),
    images: [...document.images].filter(isVisible).map((image) => ({
      src: image.src,
      currentSrc: image.currentSrc,
      srcset: image.srcset,
      alt: image.alt,
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
      ...nodeInfo(image),
    })),
    media: [...document.querySelectorAll('video,audio,source,iframe,svg')].filter(isVisible).map(nodeInfo),
    forms: [...document.forms].filter(isVisible).map(nodeInfo),
    stickyOrFixed: all.filter((element) => ['sticky','fixed'].includes(getComputedStyle(element).position)).map(nodeInfo),
    backgrounds: backgroundUrls,
    stylesheets: sheets,
    inlineStyleTagCount: document.querySelectorAll('style').length,
    typography: {
      fontFamilies: counts(textStyles.map((style) => style.fontFamily)),
      fontSizes: counts(textStyles.map((style) => style.fontSize)),
      fontWeights: counts(textStyles.map((style) => style.fontWeight)),
      lineHeights: counts(textStyles.map((style) => style.lineHeight)),
      letterSpacings: counts(textStyles.map((style) => style.letterSpacing)),
    },
    palette: {
      textColors: counts(textStyles.map((style) => style.color)),
      backgrounds: counts(all.map((element) => getComputedStyle(element).backgroundColor)),
      borders: counts(all.map((element) => getComputedStyle(element).borderColor)),
    },
    resources: performance.getEntriesByType('resource').map((entry) => ({
      name: entry.name,
      initiatorType: entry.initiatorType,
      transferSize: entry.transferSize,
      decodedBodySize: entry.decodedBodySize,
    })),
  };
})()`;

async function setViewport(client, { width, height, mobile }) {
  await client.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
    screenWidth: width,
    screenHeight: height,
  });
  await client.send('Emulation.setTouchEmulationEnabled', {
    enabled: mobile,
    maxTouchPoints: mobile ? 5 : 1,
  });
  await client.send('Emulation.setUserAgentOverride', {
    userAgent: mobile
      ? 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
      : 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
    platform: mobile ? 'Android' : 'Linux x86_64',
  });
}

async function waitUntilReady(client) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const state = await evaluate(client, `({
      readyState: document.readyState,
      title: document.title,
      bodyTextLength: document.body?.innerText?.length || 0,
      imagesPending: [...document.images].filter((image) => !image.complete).length,
    })`);
    if (state.readyState === 'complete' && state.bodyTextLength > 100) break;
    await delay(250);
  }
  await evaluate(client, `(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise((resolve) => setTimeout(resolve, 1800));
    return true;
  })()`);
}

async function progressiveScroll(client) {
  return evaluate(client, `(async () => {
    const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
    const step = Math.max(420, Math.round(innerHeight * 0.62));
    let previousHeight = 0;
    for (let pass = 0; pass < 3; pass += 1) {
      const total = document.documentElement.scrollHeight;
      for (let y = 0; y < total; y += step) {
        scrollTo({ top: y, behavior: 'instant' });
        await sleep(180);
      }
      scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      await sleep(650);
      if (document.documentElement.scrollHeight === previousHeight) break;
      previousHeight = document.documentElement.scrollHeight;
    }
    scrollTo({ top: 0, behavior: 'instant' });
    await sleep(900);
    if (document.fonts?.ready) await document.fonts.ready;
    return { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight };
  })()`);
}

async function navigate(client, url) {
  const loaded = client.waitFor('Page.loadEventFired').catch(() => null);
  await client.send('Page.navigate', { url });
  await loaded;
  await waitUntilReady(client);
}

async function captureViewport(client, name, config) {
  await setViewport(client, config);
  await navigate(client, targetUrl);
  await progressiveScroll(client);
  const inventory = await evaluate(client, browserInventoryExpression);
  const html = await evaluate(client, 'document.documentElement.outerHTML');
  const inlineStyles = await evaluate(client, `[...document.querySelectorAll('style')]
    .map((style, index) => '/* style[' + index + '] */\\n' + style.textContent)
    .join('\\n\\n')`);
  writeFileSync(join(outputDir, `${name}-rendered.html`), html);
  writeFileSync(join(outputDir, `${name}-inventory.json`), JSON.stringify(inventory, null, 2));
  writeFileSync(join(outputDir, `styles/${name}-inline-styles.css`), inlineStyles);
  await takeViewportScreenshot(client, `${name}-viewport-top.png`);
  const dimensions = await takeFullPageScreenshot(client, `${name}-full-page.png`, config.width);
  return { inventory, dimensions };
}

function safeName(value, fallback) {
  let candidate = fallback;
  try {
    const url = new URL(value);
    candidate = decodeURIComponent(basename(url.pathname)) || fallback;
  } catch {}
  candidate = candidate.replace(/[^a-z0-9._-]+/gi, '-').replace(/^-+|-+$/g, '');
  return candidate.slice(0, 96) || fallback;
}

function extensionFor(contentType, url) {
  const known = {
    'image/avif': '.avif',
    'image/gif': '.gif',
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/svg+xml': '.svg',
    'image/webp': '.webp',
    'font/woff': '.woff',
    'font/woff2': '.woff2',
    'text/css': '.css',
  };
  const mime = (contentType || '').split(';')[0].trim().toLowerCase();
  if (known[mime]) return known[mime];
  try { return extname(new URL(url).pathname).slice(0, 8); } catch { return ''; }
}

async function downloadFiles(urls, subdirectory, limit = 80) {
  const uniqueUrls = [...new Set(urls.filter((url) => /^https?:/i.test(url)))].slice(0, limit);
  const manifest = [];
  for (let index = 0; index < uniqueUrls.length; index += 1) {
    const url = uniqueUrls[index];
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': 'Mozilla/5.0 Chrome/143 Safari/537.36' },
        redirect: 'follow',
      });
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      const contentType = response.headers.get('content-type') || '';
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > 15_000_000) throw new Error(`Skipped ${bytes.length} byte resource`);
      const hash = createHash('sha1').update(url).digest('hex').slice(0, 8);
      const originalName = safeName(url, `resource-${index + 1}`);
      const originalExtension = extname(originalName);
      const extension = extensionFor(contentType, url);
      const stem = originalExtension ? originalName.slice(0, -originalExtension.length) : originalName;
      const filename = `${String(index + 1).padStart(2, '0')}-${stem}-${hash}${extension || originalExtension}`;
      writeFileSync(join(outputDir, subdirectory, filename), bytes);
      manifest.push({ url, file: `${subdirectory}/${filename}`, contentType, bytes: bytes.length });
    } catch (error) {
      manifest.push({ url, error: error.message });
    }
  }
  return manifest;
}

async function captureHoverState(client) {
  await setViewport(client, { width: 1440, height: 900, mobile: false });
  await navigate(client, targetUrl);
  await evaluate(client, 'scrollTo(0, 0)');
  const target = await evaluate(client, `(() => {
    const candidates = [...document.querySelectorAll('header a, nav a')].filter((element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
    });
    const element = candidates.find((candidate) => /about|book|contact/i.test(candidate.innerText)) || candidates[0];
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, text: element.innerText.trim(), href: element.href };
  })()`);
  if (!target) return null;
  await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: target.x, y: target.y });
  await delay(750);
  const state = await evaluate(client, `(() => {
    const element = document.elementFromPoint(${target.x}, ${target.y})?.closest('a');
    if (!element) return null;
    const style = getComputedStyle(element);
    return { text: element.innerText.trim(), color: style.color, backgroundColor: style.backgroundColor, textDecoration: style.textDecoration, borderColor: style.borderColor };
  })()`);
  await takeViewportScreenshot(client, 'desktop-nav-hover.png');
  return { target, state };
}

async function captureMobileMenu(client) {
  await setViewport(client, { width: 390, height: 844, mobile: true });
  await navigate(client, targetUrl);
  await evaluate(client, 'scrollTo(0, 0)');
  const target = await evaluate(client, `(() => {
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
    };
    const candidates = [...document.querySelectorAll('button,[role=button],[aria-label],[tabindex]')].filter(visible);
    const element = candidates.find((candidate) => /menu|navigation|hamburger/i.test([candidate.getAttribute('aria-label'), candidate.title, candidate.innerText].filter(Boolean).join(' ')))
      || candidates.find((candidate) => {
        const rect = candidate.getBoundingClientRect();
        return rect.top < 180 && rect.left > innerWidth * 0.55 && rect.width < 120 && rect.height < 120;
      });
    if (!element) return { candidates: candidates.slice(0, 20).map((candidate) => ({
      tag: candidate.tagName,
      ariaLabel: candidate.getAttribute('aria-label'),
      text: candidate.innerText,
      rect: candidate.getBoundingClientRect().toJSON(),
    })) };
    const rect = element.getBoundingClientRect();
    return {
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
      tag: element.tagName,
      ariaLabel: element.getAttribute('aria-label'),
      text: element.innerText,
    };
  })()`);
  if (target?.x == null) return { opened: false, target };
  await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: target.x, y: target.y, button: 'left', clickCount: 1 });
  await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: target.x, y: target.y, button: 'left', clickCount: 1 });
  await delay(1_200);
  const state = await evaluate(client, browserInventoryExpression);
  await takeViewportScreenshot(client, 'mobile-menu-open.png');
  writeFileSync(join(outputDir, 'mobile-menu-open-inventory.json'), JSON.stringify(state, null, 2));
  return { opened: true, target, urlAfterClick: state.url };
}

const chrome = spawn('google-chrome', [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-crash-reporter',
  '--disable-breakpad',
  '--disable-blink-features=AutomationControlled',
  '--hide-scrollbars',
  `--remote-debugging-port=${browserPort}`,
  `--user-data-dir=${chromeProfile}`,
  '--window-size=1440,900',
  'about:blank',
], { stdio: 'ignore' });

let client;
try {
  const pages = await fetchJson(`http://127.0.0.1:${browserPort}/json/list`);
  const page = pages.find((entry) => entry.type === 'page');
  if (!page) throw new Error('Chrome did not expose a page target');
  client = new CdpClient(page.webSocketDebuggerUrl);
  await client.connect();
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Network.enable');

  const desktop = await captureViewport(client, 'desktop-1440x900', {
    width: 1440,
    height: 900,
    mobile: false,
  });
  const mobile = await captureViewport(client, 'mobile-390x844', {
    width: 390,
    height: 844,
    mobile: true,
  });

  const originalResponse = await fetch(targetUrl, { redirect: 'follow' });
  writeFileSync(join(outputDir, 'original-response.html'), await originalResponse.text());

  const inventories = [desktop.inventory, mobile.inventory];
  const imageUrls = inventories.flatMap((inventory) => [
    ...inventory.images.flatMap((image) => [image.currentSrc, image.src]),
    ...inventory.backgrounds,
  ]);
  const stylesheetUrls = inventories.flatMap((inventory) =>
    inventory.stylesheets.map((sheet) => sheet.href).filter(Boolean));
  const fontUrls = inventories.flatMap((inventory) => inventory.resources
    .filter((resource) => /font|woff|ttf|otf/i.test(`${resource.initiatorType} ${resource.name}`))
    .map((resource) => resource.name));

  const imageManifest = await downloadFiles(imageUrls, 'assets', 100);
  const styleManifest = await downloadFiles(stylesheetUrls, 'styles', 60);
  const fontManifest = await downloadFiles(fontUrls, 'assets', 40);
  const hover = await captureHoverState(client);
  const mobileMenu = await captureMobileMenu(client);

  const resourceManifest = {
    capturedAt: new Date().toISOString(),
    targetUrl,
    screenshots: {
      desktopFullPage: 'desktop-1440x900-full-page.png',
      desktopViewportTop: 'desktop-1440x900-viewport-top.png',
      desktopHover: 'desktop-nav-hover.png',
      mobileFullPage: 'mobile-390x844-full-page.png',
      mobileViewportTop: 'mobile-390x844-viewport-top.png',
      mobileMenuOpen: mobileMenu.opened ? 'mobile-menu-open.png' : null,
    },
    dimensions: { desktop: desktop.dimensions, mobile: mobile.dimensions },
    interactions: { hover, mobileMenu },
    downloadedImages: imageManifest,
    downloadedStylesheets: styleManifest,
    downloadedFonts: fontManifest,
  };
  writeFileSync(join(outputDir, 'resource-manifest.json'), JSON.stringify(resourceManifest, null, 2));
  process.stdout.write(`${JSON.stringify(resourceManifest, null, 2)}\n`);
} finally {
  client?.close();
  chrome.kill('SIGTERM');
  await delay(300);
  rmSync(chromeProfile, { recursive: true, force: true });
}
