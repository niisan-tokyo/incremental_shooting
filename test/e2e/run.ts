// E2E テストランナー。
//   npm run build → dist/ を static server でサーブ → headless Chromium (puppeteer) で実行
// テストごとにページをリロードし、localStorage を初期化して独立した状態を保つ。
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import { getSuites } from './framework';
import './shop.test';
import './main.test';
import './stage.test';
import './debug.test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', '..', 'dist');

async function startServer(): Promise<{ server: http.Server; port: number }> {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const filePath = path.resolve(DIST_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
    try {
      const data = await readFile(filePath);
      res.writeHead(200, {
        'Content-Type': filePath.endsWith('.html') ? 'text/html' : 'application/octet-stream',
      });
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

async function main(): Promise<void> {
  const { server, port } = await startServer();
  const url = `http://127.0.0.1:${port}/`;
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-setuid-sandbox', '--window-size=480,640'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 480, height: 640 });

  const suites = getSuites();
  if (suites.length === 0) {
    console.error('E2E: no tests found');
    await browser.close();
    server.close();
    process.exit(1);
  }

  let passed = 0;
  let failed = 0;
  for (const suite of suites) {
    for (const test of suite.tests) {
      await page.goto(url, { waitUntil: 'load' });
      await page.evaluate(() => localStorage.clear());
      const started = Date.now();
      try {
        await test.fn({ page });
        passed += 1;
        console.log(`  [PASS] ${suite.title} > ${test.title} (${Date.now() - started}ms)`);
      } catch (error) {
        failed += 1;
        console.error(`  [FAIL] ${suite.title} > ${test.title} (${Date.now() - started}ms)`);
        console.error(`        ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  await browser.close();
  server.close();
  console.log(`\nE2E: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
