// Скриншоты интерфейса через Chrome DevTools Protocol: наполнение localStorage и клики настоящими событиями.
// Запуск: node scripts/shots.mjs <url> <outDir>
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [, , url = "http://127.0.0.1:1431/", outDir = "."] = process.argv;
const edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const profile = mkdtempSync(join(tmpdir(), "lv-cdp-"));
const port = 9333;

const browser = spawn(edge, [
  "--headless=new",
  "--disable-gpu",
  "--hide-scrollbars",
  "--no-first-run",
  "--remote-debugging-port=" + port,
  `--user-data-dir=${profile}`,
  "--window-size=1280,900",
  "about:blank",
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function endpoint() {
  for (let attempt = 0; attempt < 60; attempt++) {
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
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(message.error.message)) : resolve(message.result);
  }
});

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

const evaluate = async (expression) => {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? "ошибка JS");
  return result.result.value;
};

async function shot(name) {
  await sleep(700);
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(outDir, name), Buffer.from(data, "base64"));
  console.log("saved", name);
}

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url });
await sleep(1500);

const snapshot = await evaluate(`(() => {
  const now = Date.now();
  const iso = (days) => new Date(now - days * 86400000).toISOString();
  const collections = [
    ["c1", "Design Inspiration", "palette", "#a855f7"],
    ["c2", "Development", "code", "#3b82f6"],
    ["c3", "Learning", "graduation", "#14b8a6"],
    ["c4", "Productivity", "target", "#f97316"],
    ["c5", "Entertainment", "film", "#ec4899"],
  ].map(([id, name, icon, color], index) => ({ id, name, icon, color, created_at: iso(40 - index) }));
  const tags = [["inspiration", "#a855f7"], ["reference", "#3b82f6"], ["read later", "#eab308"], ["tool", "#14b8a6"]]
    .map(([name, color]) => ({ id: name, name, color }));
  const rows = [
    ["Dribbble", "https://dribbble.com", "Дизайн-сообщество: шоты, портфолио, поиск вдохновения.", "c1", "#a855f7", true, ["inspiration"], 1],
    ["Awwwards", "https://www.awwwards.com", "Витрина лучших сайтов — референсы для лендингов и продуктов.", "c1", "#a855f7", false, ["inspiration", "reference"], 2],
    ["Figma Community", "https://www.figma.com/community", "Готовые UI-киты, иконки и плагины для Figma.", "c1", "#a855f7", true, ["tool", "reference"], 3],
    ["Google Fonts", "https://fonts.google.com", "Открытые шрифты: отобрать по стилю и скачать без лицензии.", "c1", "", false, ["reference"], 6],
    ["MDN Web Docs", "https://developer.mozilla.org", "Справочник по HTML, CSS и JavaScript от Mozilla.", "c2", "#3b82f6", true, ["reference", "read later"], 4],
    ["GitHub", "https://github.com", "Репозитории, код-ревью, issues и релизы.", "c2", "#3b82f6", true, ["tool"], 5],
    ["Stack Overflow", "https://stackoverflow.com", "Ответы на вопросы по программированию, живой поиск решений.", "c2", "", false, ["reference"], 9],
    ["React Reference", "https://react.dev", "Официальная документация React 19: хуки и компоненты.", "c2", "#3b82f6", false, ["read later"], 10],
    ["Coursera", "https://www.coursera.org", "Курсы университетов и компаний, есть бесплатные аудиты.", "c3", "#14b8a6", false, ["read later"], 12],
    ["Википедия", "https://ru.wikipedia.org", "Быстрый старт в любую тему — от философии до системного дизайна.", "c3", "", false, [], 14],
    ["arXiv", "https://arxiv.org", "Препринты по математике и computer science.", "c3", "#14b8a6", false, ["read later"], 16],
    ["Todoist", "https://www.todoist.com", "Задачи, проекты и повторяющиеся дела на неделю вперёд.", "c4", "#f97316", false, ["tool"], 18],
    ["Notion", "https://www.notion.so", "Заметки, базы знаний и планы в одном месте.", "c4", "#f97316", true, ["tool"], 19],
    ["Google Calendar", "https://calendar.google.com", "Календарь и слоты для глубокой работы.", "c4", "", false, [], 21],
    ["YouTube", "https://www.youtube.com", "Подборка лекций и докладов про дизайн систем.", "c5", "#ec4899", false, [], 23],
    ["Letterboxd", "https://letterboxd.com", "Дневник просмотренных фильмов и кино-рекомендации друзей.", "c5", "#ec4899", true, [], 25],
    ["Apple Music", "https://music.apple.com", "Плейлисты для фокуса и вечернего расслабона.", "c5", "", false, [], 27],
  ];
  const links = rows.map(([title, url, description, collection_id, color, favorite, tagList, days], index) => ({
    id: "l" + index, url, title, description, collection_id, color, favorite,
    created_at: iso(days), updated_at: iso(days), tags: tagList,
  }));
  const settings = { theme: "dark", accent: "#6366f1", view_mode: "grid", card_size: "m", sort: "newest", sidebar_collapsed: false };
  localStorage.setItem("linkvault:fallback", JSON.stringify({ links, collections, tags, settings }));
  location.reload();
  return links.length;
})()`);
console.log("строк в демо-наборе:", snapshot);
await sleep(2000);

const click = (selector, text) => evaluate(`(() => {
  const nodes = [...document.querySelectorAll(${JSON.stringify(selector)})];
  const node = ${text ? `nodes.find((n) => n.textContent.trim().includes(${JSON.stringify(text)}))` : "nodes[0]"};
  if (!node) return "не найдено: " + ${JSON.stringify(text ?? selector)};
  node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  return "ok";
})()`);

await shot("01-grid.png");

await click("button", "Awwwards");
await shot("02-context-menu.png");
await evaluate("document.body.dispatchEvent(new MouseEvent('mousedown', {bubbles:true})); true");
await sleep(300);

await click("button[title='Список']");
await shot("03-list.png");

await click("button[title='Сетка']");
await click("button", "Add Link");
await shot("04-add-link.png");
await evaluate("document.querySelector('[aria-label=Закрыть]').click(); true");
await sleep(300);

await click("button", "Настройки");
await shot("05-settings.png");

await evaluate("document.querySelector('[aria-label=\"Закрыть\"]')?.click(); true");

await click("button[title='Светлая тема']");
await click("button", "Все ссылки");
await shot("06-light.png");

ws.close();
browser.kill();
console.log("готово");
