// Drives the running dev server through the Chrome DevTools Protocol to take
// screenshots of real interactions (headless Edge or Chrome).
import WebSocket from 'ws';
import { writeFileSync } from 'node:fs';

const CDP_PORT = Number(process.env.CDP_PORT ?? 9222);
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173/';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const targets = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`).then((r) => r.json());
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString());
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const messageId = ++id;
      pending.set(messageId, resolve);
      ws.send(JSON.stringify({ id: messageId, method, params }));
    });
  await new Promise((r) => ws.on('open', r));

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1100, deviceScaleFactor: 1, mobile: false });

  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.result?.exceptionDetails) console.log('eval error:', res.result.exceptionDetails.text);
    return res.result?.result?.value;
  };
  const shot = async (name) => {
    const res = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`.shots/${name}.png`, Buffer.from(res.result.data, 'base64'));
    console.log('shot', name);
  };

  await send('Page.navigate', { url: `${BASE}?seed=ui-check&players=1` });
  await sleep(2500);
  await shot('01-growth');

  const growth = await evaluate(`(() => { const b = [...document.querySelectorAll('button.growth-option')][0]; if (!b) return 'none'; b.click(); return b.querySelector('strong')?.textContent; })()`);
  console.log('growth:', growth);
  await sleep(500);
  await shot('02-placement');

  const target = await evaluate(`(() => {
    const tg = [...document.querySelectorAll('.land-tile.is-target')][0];
    if (!tg) return 'no target';
    tg.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return tg.getAttribute('aria-label');
  })()`);
  console.log('placed presence:', target);
  await sleep(600);
  await shot('03-fast-powers');

  const cardName = await evaluate(`(() => {
    const card = [...document.querySelectorAll('.hand-row .power-card')][0];
    if (!card) return 'no card';
    card.click();
    return card.querySelector('.card-name')?.textContent;
  })()`);
  console.log('selected card:', cardName);
  await sleep(500);
  await shot('04-targeting');

  await evaluate(`(() => {
    const tg = [...document.querySelectorAll('.land-tile.is-target')][0];
    if (tg) tg.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  })()`);
  await sleep(600);
  await shot('05-after-card');

  await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Rules'); if (b) b.click(); })()`);
  await sleep(600);
  await shot('06-rules');

  const state = await evaluate(`document.querySelector('.log-panel')?.innerText?.slice(0, 400) ?? 'no log'`);
  console.log('log tail:', state);
  ws.close();
}

main().catch((err) => {
  console.error('FAILED', err);
  process.exit(1);
});
