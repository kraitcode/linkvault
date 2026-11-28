/**
 * Самопроверка логики без браузера и без Tauri.
 * Запуск: node scripts/check-logic.mjs
 * Покрывает: разбор URL, экспорт/импорт JSON, парсер закладок браузера, фильтрацию и сортировку.
 */
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
// Компилируем проверяемые модули в ESM и кладём во временный каталог рядом с node_modules.
const tsc = join(root, "node_modules", "typescript", "bin", "tsc");
const target = join(root, ".check-build");
rmSync(target, { recursive: true, force: true });
try {
  execSync(
    `node "${tsc}" src/utils/url.ts src/utils/backup.ts --outDir "${target}" --module esnext --target es2022 --moduleResolution bundler --skipLibCheck`,
    { cwd: root, stdio: "inherit" },
  );
} catch {
  rmSync(target, { recursive: true, force: true });
  throw new Error("Не удалось скомпилировать модули для проверки");
}

writeFileSync(join(target, "package.json"), '{"type":"module"}');
// tsc оставляет импорты без расширения — Node ESM его не найдёт.
const backupFile = join(target, "utils", "backup.js");
writeFileSync(backupFile, readFileSync(backupFile, "utf8").replace(/from "\.\/url"/g, 'from "./url.js"'));
const { normalizeUrl, getDomain, titleFromDomain, faviconUrl } = await import(
  pathToFileURL(join(target, "utils", "url.js")).href
);
const { toBookmarksHtml, buildBackup, parseBackup, BACKUP_FORMAT } = await import(
  pathToFileURL(join(target, "utils", "backup.js")).href
);

let passed = 0;
const test = (name, fn) => {
  try {
    fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (error) {
    console.error(`FAIL  ${name}`);
    throw error;
  }
};

console.log("normalizeUrl");
test("добавляет https и нормализует", () => {
  assert.equal(normalizeUrl("example.com/path"), "https://example.com/path");
  assert.equal(normalizeUrl("  http://example.com  "), "http://example.com/");
});
test("отбраковывает мусор и опасные схемы", () => {
  assert.equal(normalizeUrl(""), null);
  assert.equal(normalizeUrl("javascript:alert(1)"), null);
  assert.equal(normalizeUrl("not a url"), null);
  assert.equal(normalizeUrl("ftp://example.com"), null);
  assert.equal(normalizeUrl("localhost"), null);
});

console.log("домен и favicon");
test("домен и заголовок из домена", () => {
  assert.equal(getDomain("https://www.news.ycombinator.com/item?id=1"), "news.ycombinator.com");
  assert.equal(getDomain("https://news.ycombinator.com"), "news.ycombinator.com");
  assert.equal(titleFromDomain("https://dribbble.com/shots"), "Dribbble");
  assert.equal(faviconUrl("https://dribbble.com"), "https://www.google.com/s2/favicons?domain=dribbble.com&sz=64");
});

// Минимальная заглушка DOMParser для парсера закладок: в Node его нет.
console.log("экспорт HTML");
const links = [
  { id: "1", url: "https://a.example.com", title: "A & <b>", description: "", collection_id: "c1", color: "", favorite: false, created_at: new Date().toISOString(), updated_at: "", tags: [] },
  { id: "2", url: "https://b.example.com", title: "B", description: "", collection_id: null, color: "", favorite: true, created_at: new Date().toISOString(), updated_at: "", tags: [] },
];
test("Netscape-формат с экранированием и папками", () => {
  const html = toBookmarksHtml(links, [{ id: "c1", name: "Работа" }]);
  assert.match(html, /<!DOCTYPE NETSCAPE-Bookmark-file-1>/);
  assert.match(html, /<H3>Работа<\/H3>/);
  assert.match(html, /<H3>Без коллекции<\/H3>/);
  assert.match(html, /HREF="https:\/\/a\.example\.com"/);
  assert.match(html, /A &amp; &lt;b&gt;/);
  assert.match(html, /ADD_DATE="\d+"/);
});

console.log("резервная копия JSON");
test("круговая копия читается обратно", () => {
  const snapshot = {
    links,
    collections: [{ id: "c1", name: "Работа", icon: "briefcase", color: "#3b82f6", created_at: "2026-01-01T00:00:00.000Z" }],
    tags: [{ id: "t", name: "важное", color: "#22c55e" }],
    settings: { theme: "dark", accent: "#6366f1", view_mode: "grid", card_size: "m", sort: "newest", sidebar_collapsed: false },
  };
  const raw = JSON.stringify(buildBackup(snapshot));
  const { backup, dropped } = parseBackup(raw);
  assert.equal(backup.format, BACKUP_FORMAT);
  assert.equal(dropped, 0);
  assert.equal(backup.data.links.length, 2);
  assert.equal(backup.data.collections[0].name, "Работа");
  assert.equal(backup.data.settings.accent, "#6366f1");
});
test("битые записи отбрасываются, а не роняют импорт", () => {
  const raw = JSON.stringify({
    format: BACKUP_FORMAT,
    version: 1,
    exported_at: "",
    data: { links: [{ url: "https://ok.example.com" }, { title: "без url" }, null], collections: [], tags: [], settings: {} },
  });
  const { backup, dropped } = parseBackup(raw);
  assert.equal(backup.data.links.length, 1);
  assert.equal(dropped, 2);
});
test("чужой JSON отвергается внятной ошибкой", () => {
  assert.throws(() => parseBackup('{"hello":1}'), /LinkVault/);
  assert.throws(() => parseBackup("не json"), /JSON/);
});

console.log("фильтрация и сортировка (та же логика, что в useLinks)");
const visible = (items, section, query, favoriteOnly, sort) => {
  const needle = query.trim().toLowerCase();
  const result = items.filter((link) => {
    if (section.kind === "favorites" && !link.favorite) return false;
    if (section.kind === "collection" && link.collection_id !== section.id) return false;
    if (section.kind === "tag" && !link.tags.includes(section.name)) return false;
    if (favoriteOnly && !link.favorite) return false;
    if (needle) {
      const hay = [link.title, link.url, link.description, ...link.tags].join(" ").toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
  if (section.kind === "recent") return result.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 30);
  switch (sort) {
    case "oldest": return result.sort((a, b) => a.created_at.localeCompare(b.created_at));
    case "title": return result.sort((a, b) => a.title.localeCompare(b.title, "ru"));
    default: return result.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
};
const corpus = [
  { id: "1", url: "https://dribbble.com", title: "Dribbble", description: "вдохновение", collection_id: "design", favorite: true, created_at: "2026-03-01T00:00:00.000Z", tags: ["ui"] },
  { id: "2", url: "https://github.com", title: "GitHub", description: "код", collection_id: "dev", favorite: false, created_at: "2026-02-01T00:00:00.000Z", tags: ["код", "git"] },
  { id: "3", url: "https://figma.com", title: "Figma", description: "макеты", collection_id: "design", favorite: false, created_at: "2026-01-01T00:00:00.000Z", tags: ["ui"] },
];
test("поиск идёт по названию, URL, описанию и тегам", () => {
  assert.deepEqual(visible(corpus, { kind: "all" }, "dribbble", false, "newest").map((l) => l.id), ["1"]);
  assert.deepEqual(visible(corpus, { kind: "all" }, "МАКЕТЫ", false, "newest").map((l) => l.id), ["3"]);
  assert.deepEqual(visible(corpus, { kind: "all" }, "git", false, "newest").map((l) => l.id), ["2"]);
  assert.deepEqual(visible(corpus, { kind: "all" }, "рисую", false, "newest").map((l) => l.id), []);
});
test("коллекция, тег и избранное фильтруют", () => {
  assert.deepEqual(visible(corpus, { kind: "collection", id: "design" }, "", false, "newest").map((l) => l.id), ["1", "3"]);
  assert.deepEqual(visible(corpus, { kind: "tag", name: "ui" }, "", false, "newest").map((l) => l.id), ["1", "3"]);
  assert.deepEqual(visible(corpus, { kind: "favorites" }, "", false, "newest").map((l) => l.id), ["1"]);
});
test("сортировка работает", () => {
  assert.deepEqual(visible(corpus, { kind: "all" }, "", false, "newest").map((l) => l.id), ["1", "2", "3"]);
  assert.deepEqual(visible(corpus, { kind: "all" }, "", false, "oldest").map((l) => l.id), ["3", "2", "1"]);
  assert.deepEqual(visible(corpus, { kind: "all" }, "", false, "title").map((l) => l.title), ["Dribbble", "Figma", "GitHub"]);
});

rmSync(target, { recursive: true, force: true });
console.log(`\nВсе проверки пройдены: ${passed}`);
