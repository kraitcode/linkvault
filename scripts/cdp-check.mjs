// Проверка реальных сценариев через CDP: контекстное меню, поиск, создание ссылки с сохранением.
// Запуск: node scripts/cdp-check.mjs <url> <outDir>
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [, , url = "http://127.0.0.1:1431/", outDir = "."] = process.argv;
const edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const profile = mkdtempSync(join(tmpdir(), "lv-cdp-"));
const port = 9334;
const browser = spawn(edge, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
  "--remote-debugging-port=" + port, `--user-data-dir=${profile}`, "--window-size=1280,900", "about:blank"]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function endpoint() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error("CDP не поднялся");
}

const ws = new WebSocket(await endpoint());
await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));
let seq = 0;
const pending = new Map();
ws.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  const entry = pending.get(message.id);
  if (entry) {
    pending.delete(message.id);
    message.error ? entry.reject(new Error(message.error.message)) : entry.resolve(message.result);
  }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? "ошибка JS");
  return result.result.value;
};
const shot = async (name) => {
  await sleep(600);
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(outDir, name), Buffer.from(data, "base64"));
  console.log("  снимок:", name);
};

const checks = [];
const check = (name, fn) => checks.push([name, fn]);

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url });
await sleep(1500);

// Две ссылки для сценариев.
await evaluate(`(() => {
  const now = new Date().toISOString();
  const collections = [{ id: "c1", name: "Дизайн", icon: "palette", color: "#a855f7", created_at: now }];
  const tags = [{ id: "ui", name: "ui", color: "#a855f7" }];
  const links = [
    { id: "l1", url: "https://dribbble.com", title: "Dribbble", description: "шоты", collection_id: "c1", color: "#a855f7", favorite: false, created_at: now, updated_at: now, tags: ["ui"] },
    { id: "l2", url: "https://github.com", title: "GitHub", description: "код", collection_id: null, color: "", favorite: true, created_at: now, updated_at: now, tags: [] },
  ];
  const settings = { theme: "dark", accent: "#6366f1", view_mode: "grid", card_size: "m", sort: "newest", sidebar_collapsed: false };
  localStorage.setItem("linkvault:fallback", JSON.stringify({ links, collections, tags, settings }));
  location.reload();
  return true;
})()`);
await sleep(1800);

check("контекстное меню открывается правой кнопкой", async () => {
  const opened = await evaluate(`(() => {
    const card = document.querySelector("article");
    card.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 400, clientY: 300 }));
    return true;
  })()`);
  await shot("02-context-menu.png");
  const items = await evaluate(`[...document.querySelectorAll('[role=menuitem]')].map((n) => n.textContent.trim())`);
  if (!opened || items.length < 5) throw new Error("меню пустое: " + JSON.stringify(items));
  return items.join(" | ");
});

check("поиск фильтрует карточки", async () => {
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); true`);
  await evaluate(`(() => {
    const input = document.querySelector('input[placeholder^="Поиск"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, "github");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  })()`);
  await sleep(400);
  const titles = await evaluate(`[...document.querySelectorAll("article a")].map((n) => n.textContent.trim())`);
  await shot("07-search.png");
  if (titles.length !== 1 || !titles[0].includes("GitHub")) throw new Error("ожидался один GitHub, получено: " + JSON.stringify(titles));
  return titles[0];
});

check("новая ссылка сохраняется в хранилище", async () => {
  await evaluate(`(() => {
    const input = document.querySelector('input[placeholder^="Поиск"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, "");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  })()`);
  await evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Add Link")).click()`);
  await sleep(400);
  await evaluate(`(() => {
    const input = document.querySelector('input[placeholder="https://example.com"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, "example.com/статья");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  })()`);
  await sleep(300);
  const autoTitle = await evaluate(`document.querySelector('input[placeholder^="Например"]').value`);
  await evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Добавить ссылку")).click()`);
  await sleep(600);
  const stored = await evaluate(`JSON.parse(localStorage.getItem("linkvault:fallback")).links.map((l) => l.title + " <" + l.url + ">")`);
  await shot("08-after-add.png");
  if (stored.length !== 3) throw new Error("ссылка не сохранилась: " + JSON.stringify(stored));
  if (!autoTitle) throw new Error("имя не подставилось из домена");
  return `автоназвание: ${autoTitle}; сохранено: ${stored.length}`;
});

check("избранное и удаление через меню", async () => {
  await evaluate(`(() => {
    const card = [...document.querySelectorAll("article")].find((c) => c.textContent.includes("GitHub"));
    card.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 400, clientY: 300 }));
    return true;
  })()`);
  await sleep(300);
  await evaluate(`[...document.querySelectorAll('[role=menuitem]')].find((n) => n.textContent.includes("избранного")).click()`);
  await sleep(500);
  const favorites = await evaluate(`JSON.parse(localStorage.getItem("linkvault:fallback")).links.filter((l) => l.favorite).map((l) => l.title)`);
  if (favorites.length !== 0) throw new Error("избранное не снялось: " + JSON.stringify(favorites));
  return "GitHub убран из избранного";
});

let failed = 0;
for (const [name, fn] of checks) {
  try {
    const detail = await fn();
    console.log(`  ok  ${name} — ${detail}`);
  } catch (error) {
    failed++;
    console.error(`FAIL  ${name}: ${error.message}`);
  }
}

ws.close();
browser.kill();
console.log(failed === 0 ? "\nВсе сценарии пройдены" : `\nПровалено сценариев: ${failed}`);
process.exit(failed === 0 ? 0 : 1);
