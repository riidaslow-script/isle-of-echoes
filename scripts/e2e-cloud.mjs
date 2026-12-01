// End-to-end check of the shared-game-code flow against the deployed site.
import WebSocket from 'ws';

const CDP_PORT = Number(process.env.CDP_PORT ?? 9222);
const BASE = process.env.BASE_URL ?? 'https://isle-of-echoes.pages.dev/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
  const targets = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`).then((r) => r.json());
  const page = targets.find((t) => t.type === 'page');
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
  await send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 1000, deviceScaleFactor: 1, mobile: false });
  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    return res.result?.result?.value;
  };
  return { send, evaluate, ws };
}

const clickByText = (text) => `(() => {
  const btn = [...document.querySelectorAll('button,label')].find((b) => (b.textContent || '').trim() === ${JSON.stringify(text)});
  if (!btn) return 'not found: ' + ${JSON.stringify(text)};
  btn.click();
  return 'clicked';
})()`;

async function main() {
  const { send, evaluate, ws } = await connect();
  await send('Page.navigate', { url: `${BASE}?seed=e2e-code&players=1` });
  await sleep(3000);
  console.log('board lands:', await evaluate(`document.querySelectorAll('.land-tile').length`));

  console.log('menu:', await evaluate(clickByText('Menu')));
  await sleep(800);
  console.log('upload:', await evaluate(clickByText('Upload current')));
  await sleep(2500);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent ?? 'no toast'`);
  console.log('toast:', toast);
  const code = (toast.match(/\b([A-Z2-9]{6})\b/) ?? [])[1];
  console.log('code:', code);

  if (code) {
    await send('Page.navigate', { url: `${BASE}?game=${code}` });
    await sleep(3500);
    console.log('joined lands:', await evaluate(`document.querySelectorAll('.land-tile').length`));
    console.log('joined turn label:', await evaluate(`document.querySelector('.turn-number')?.textContent ?? 'none'`));
  }
  ws.close();
}

main().catch((err) => {
  console.error('FAILED', err);
  process.exit(1);
});
