// SUN-DIVER — PERIHELION BANK: minimal Chrome DevTools driver (Node stdlib).
// Drives the Playwright-cached chrome-headless-shell over CDP with the
// built-in WebSocket client: navigate, evaluate JS, dispatch keys, capture
// screenshots. No npm install, no network. Shared by shots.mjs and the
// headless play-test.
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const CHROME_BIN = join(
  homedir(),
  '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
);
export const DEBUG_PORT = 9223;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForJson(path, tries = 50) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch('http://127.0.0.1:' + DEBUG_PORT + path);
      if (res.ok) return await res.json();
    } catch {
      /* not up yet */
    }
    await sleep(200);
  }
  throw new Error('CDP endpoint ' + path + ' never came up');
}

export async function launchChrome(url) {
  const chrome = spawn(CHROME_BIN, [
    '--remote-debugging-port=' + DEBUG_PORT,
    '--no-sandbox',
    '--disable-gpu',
    '--window-size=1280,720',
    '--hide-scrollbars',
    url,
  ], { stdio: 'ignore' });
  const targets = await waitForJson('/json/list');
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target in /json/list');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let nextId = 1;
  const pending = new Map();
  const consoleMessages = [];
  const pageErrors = [];
  const client = {
    consoleMessages,
    pageErrors,
    send(method, params = {}) {
      const id = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    },
    async evaluate(expression) {
      const res = await client.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (res.exceptionDetails) throw new Error('page eval failed: ' + JSON.stringify(res.exceptionDetails));
      return res.result.value;
    },
    async key(type, key, code, vk) {
      await client.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    },
    async screenshot(path) {
      const { writeFileSync } = await import('node:fs');
      const res = await client.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
      writeFileSync(path, Buffer.from(res.data, 'base64'));
    },
    async close() {
      try { ws.close(); } catch { /* already closed */ }
      chrome.kill();
    },
  };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method === 'Runtime.consoleAPICalled') {
      consoleMessages.push(msg.params.type + ': ' + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    } else if (msg.method === 'Runtime.exceptionThrown') {
      pageErrors.push(JSON.stringify(msg.params.exceptionDetails));
    }
  };
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  return client;
}

/** Spawn `node serve.ts` and wait until it answers. Returns the child. */
export async function startServer(cwd, port = 8091) {
  const server = spawn('node', ['serve.ts'], { cwd, stdio: 'ignore', env: { ...process.env, PORT: String(port) } });
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch('http://localhost:' + port + '/');
      if (res.ok) return server;
    } catch {
      /* not up yet */
    }
    await sleep(200);
  }
  server.kill();
  throw new Error('serve.ts never came up on :' + port);
}

export { sleep };
