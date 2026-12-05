// 一時リプロ: ボス出現後に blackness がいつ始まるかをタイミングで確認。
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer, { type Page } from 'puppeteer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', '..', 'dist');

async function startServer(): Promise<{ server: http.Server; port: number }> {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const filePath = path.resolve(DIST_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
    try {
      const data = await readFile(filePath);
      res.writeHead(200, { 'Content-Type': filePath.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  return { server, port };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function readPixel(page: Page, b64: string, x: number, y: number): Promise<{ r: number; g: number; b: number }> {
  const dataUrl = `data:image/png;base64,${b64}`;
  return page.evaluate(
    (dataUrl: string, x: number, y: number) => {
      return new Promise<{ r: number; g: number; b: number }>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ r: -1, g: -1, b: -1 });
            return;
          }
          ctx.drawImage(img, 0, 0);
          const d = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
          resolve({ r: d[0], g: d[1], b: d[2] });
        };
        img.src = dataUrl;
      });
    },
    dataUrl,
    x,
    y,
  );
}

async function sample(page: Page, label: string, playerX: number, playerY: number): Promise<void> {
  const buf = await page.screenshot();
  const b64 = Buffer.from(buf).toString('base64');
  const player = await readPixel(page, b64, playerX, playerY);
  const bg = await readPixel(page, b64, 240, 320);
  console.log(`${label}: player=${JSON.stringify(player)} bg=${JSON.stringify(bg)}`);
}

async function main(): Promise<void> {
  const { server, port } = await startServer();
  const url = `http://127.0.0.1:${port}/`;
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--window-size=480,640'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 480, height: 640 });
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.waitForFunction(() => window.__game !== undefined && window.__game.isBooted, { timeout: 15000 });

  await page.mouse.move(240, 190);
  await page.mouse.down();
  await sleep(80);
  await page.mouse.up();
  await sleep(100);
  await page.mouse.move(240, 420);
  await page.mouse.down();
  await sleep(80);
  await page.mouse.up();
  await page.waitForFunction(() => window.__game.scene.isActive('MainScene'), { timeout: 10000 });
  await sleep(500);

  // ボス出現を強制
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('MainScene') as unknown as { bossTimer: number };
    scene.bossTimer = 0;
  });

  // ボスの位置を取得
  await sleep(50);
  const bossPos = await page.evaluate(() => {
    const scene = window.__game.scene.getScene('MainScene') as unknown as Record<string, unknown>;
    const boss = scene?.boss as { x: number; y: number } | null;
    return boss ? { x: boss.x, y: boss.y } : null;
  });
  console.log('BOSS POS:', JSON.stringify(bossPos));

  const playerX = 240;
  const playerY = 560;
  const times = [50, 200, 500, 1000, 1500, 2000, 3000];
  let last = 0;
  for (const t of times) {
    if (t - last > 0) await sleep(t - last);
    last = t;
    await sample(page, `t=${t}ms`, playerX, playerY);
  }

  await browser.close();
  server.close();
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
