# LinkVault

Нативное desktop-приложение для Windows и macOS: личная библиотека ссылок с коллекциями, тегами,
избранным, поиском и импортом/экспортом. Работает полностью локально — данные лежат в SQLite
внутри профиля пользователя, без аккаунтов и облака.

## Стек

- **Tauri 2** (Rust) — окно и системный слой
- **React 19 + TypeScript + Vite**
- **Tailwind CSS v4** — оформление, тёмная тема по умолчанию
- **Zustand** — состояние интерфейса
- **SQLite (rusqlite, bundled)** — постоянное хранение
- **Lucide React** — иконки

## Запуск в режиме разработки

Нужны: Node.js 20+, pnpm, Rust (`cargo`), Visual Studio C++ Build Tools и WebView2 (на Windows 10/11 уже есть).

```bash
pnpm install
pnpm app          # tauri dev: Vite + окно приложения
pnpm dev          # только веб-интерфейс в браузере (данные в localStorage, для отладки UI)
```

## Сборка desktop-приложения

```bash
pnpm installer    # tauri build: фронтенд + Rust + установщики
```

Готовые файлы появляются в `target/release/bundle/`:

- `nsis/LinkVault_1.0.0_x64-setup.exe` — установщик для Windows (станет в профиль пользователя)
- `msi/LinkVault_1.0.0_x64_en-US.msi` — MSI-пакет
- `target/release/linkvault.exe` — портативное приложение

Сборка под текущую ОС: `tauri build` не кросс-компилируется. Для macOS нужен Mac —
на нём получатся `.app` и `.dmg` (иконка `icon.icns` уже в проекте).

### Команды для установщика Windows

```powershell
pnpm install
pnpm installer
# результат:
#   target\release\bundle\nsis\LinkVault_1.0.0_x64-setup.exe
```

### Если Windows-сборка падает на `sqlite3.c` с `D8050`

`cl.exe` не переносит путь с не-ASCII символами. Держите проект в латинском пути
(например `C:\dev\linkvault`) или задайте `CL=/FS` в `.cargo/config.toml` — файл уже в проекте.

Готовые установщики лежат в `dist-exe/` (собраны из этих же исходников).

## Структура

```
src/
  App.tsx                 каркас: сайдбар, топбар, страница раздела, модалки, тосты
  components/
    Sidebar/              навигация, коллекции, теги, приём drag-and-drop
    SearchBar/            верхняя панель: поиск, быстрый Add Link, вид, тема
    LinkCard/             карточка (LinkCard) и строка списка (LinkRow), меню действий
    AddLinkModal/         форма создания и редактирования ссылки
    CollectionModal.tsx   коллекция: имя, иконка, цвет
    TagModal.tsx          тег: имя, цвет, переименование
    ui/                   Modal, ContextMenu, Favicon, ColorSwatches, VirtualList, Toasts, ConfirmDialog
    icons.ts              набор иконок коллекций
  pages/
    Dashboard/            сетка/список ссылок, пустые состояния, контекстное меню
    Settings/             тема, акцент, вид, карточки, теги, импорт/экспорт, хранение
  store/useStore.ts       Zustand: данные из хранилища + действия с сохранением
  hooks/useLinks.ts       заголовок раздела и отфильтрованный список
  lib/api.ts              Tauri-команды (и localStorage-режим для браузера)
  lib/open.ts             открытие ссылки в системном браузере
  types/                  модели данных
  utils/                  URL, формат дат, палитра, резервные копии
src-tauri/
  src/store.rs            SQLite: схема, CRUD, слияние копий, тесты
  src/app.rs              команды Tauri, окно, путь к базе
  src/main.rs             точка входа
  capabilities/           разрешения окна
scripts/
  make_icons.py           генерация PNG/ICO/ICNS
  check-logic.mjs         самопроверка логики (URL, бэкапы, фильтры)
```

## Где лежат данные

Windows: `%LOCALAPPDATA%\app.linkvault.desktop\linkvault.db` (точный путь виден в Настройках).
macOS: `~/Library/Application Support/app.linkvault.desktop/linkvault.db`.

Резервная копия: Настройки → «Экспорт JSON». Файл переносит ссылки, коллекции, теги и настройки
на другую машину. «Импорт из браузера» принимает HTML из Chrome, Edge, Firefox или Safari —
папки закладок становятся коллекциями.

## Проверка

```bash
pnpm exec tsc --noEmit        # типы
node scripts/check-logic.mjs  # логика: URL, файлы копий, фильтры (10 проверок)
cd src-tauri && cargo test    # хранилище: 7 тестов, без GUI
```

Интерфейс проверяется в headless-браузере (нужен Edge):

```bash
pnpm build
node scripts/serve-dist.mjs 1431 dist   # в отдельном терминале
node scripts/cdp-check.mjs http://127.0.0.1:1431/ screenshots   # меню, поиск, сохранение ссылки
node scripts/shots.mjs http://127.0.0.1:1431/ screenshots       # скриншоты экранов
```

## Скриншоты

`screenshots/01-grid.png` — сетка, `02-context-menu.png` — контекстное меню, `03-list.png` — список,
`04-add-link.png` — форма ссылки, `05-settings.png` — настройки, `06-light.png` — светлая тема.

Демо-набор карточек генерируется скриптом `scripts/seed_demo.py` (наполняет настоящую базу
для просмотра интерфейса; в само приложение данные не встроены).

## Если сборка падает на `sqlite3.c` (D8050) или WebView2

- `cl.exe` не переносит путь с кириллицей. Проект должен лежать в латинском пути
  (`C:\dev\linkvault`); файл `.cargo/config.toml` с `CL=/FS` уже в проекте.
- Окно не открывается с ошибкой `0x800700AA` — это особенность изолированной сессии,
  в обычном Windows приложение запускается штатно. Сборка и логика при этом чистые.

## Что не использует приложение

Ни одного сетевого запроса, кроме favicon-сервиса Google (необязательно: без интернета
показывается буква домена) и открытия ссылок в браузере.
