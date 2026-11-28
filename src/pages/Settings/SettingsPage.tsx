import { useEffect, useRef, useState } from "react";
import {
  Check,
  Database,
  Download,
  FileJson,
  HardDrive,
  Moon,
  Pencil,
  Sun,
  Tag as TagIcon,
  Trash2,
  Upload,
} from "lucide-react";
import { useStore } from "../../store/useStore";
import { ACCENTS } from "../../utils/colors";
import { plural } from "../../utils/format";
import { api } from "../../lib/api";
import {
  buildBackup,
  downloadText,
  parseBackup,
  parseBookmarksHtml,
  toBookmarksHtml,
  type Backup,
} from "../../utils/backup";
import type { CardSize, Link, Tag } from "../../types";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { ColorSwatches } from "../../components/ui/ColorSwatches";
import { TagModal } from "../../components/TagModal";

const APP_VERSION = "1.0.0";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="panel p-4">
      <h2 className="text-[13.5px] font-semibold tracking-tight">{title}</h2>
      {description && <p className="mt-0.5 text-[12px] muted">{description}</p>}
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

function Option({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      className="btn"
      onClick={onClick}
      style={{
        background: active ? "color-mix(in oklab, var(--accent) 16%, transparent)" : "var(--surface)",
        borderColor: active ? "var(--accent)" : "var(--border)",
        color: active ? "var(--text)" : "var(--text-muted)",
      }}
    >
      {children}
    </button>
  );
}

export function SettingsPage() {
  const { settings, saveSettings, tags, links, collections, deleteTag, importBackup, reset, notify } = useStore();
  const [storagePath, setStoragePath] = useState("");
  const [pendingBackup, setPendingBackup] = useState<{ backup: Backup; dropped: number; source: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [editingTag, setEditingTag] = useState<Tag | null>(null);
  const [newTagOpen, setNewTagOpen] = useState(false);
  const backupInput = useRef<HTMLInputElement>(null);
  const bookmarksInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.dataPath().then(setStoragePath).catch(() => setStoragePath("недоступен"));
  }, []);

  const readFile = (file: File, kind: "backup" | "bookmarks") => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      try {
        if (kind === "backup") {
          const { backup, dropped } = parseBackup(text);
          setPendingBackup({ backup, dropped, source: file.name });
        } else {
          const preview = parseBookmarksHtml(text);
          if (preview.links.length === 0) {
            notify("В файле не нашлось закладок", "error");
            return;
          }
          setPendingBackup({
            backup: {
              format: "linkvault-backup",
              version: 1,
              exported_at: new Date().toISOString(),
              data: { links: preview.links, collections: [], tags: [], settings },
            },
            dropped: preview.dropped,
            source: file.name,
          });
        }
      } catch (error) {
        notify(error instanceof Error ? error.message : "Не удалось прочитать файл", "error");
      }
    };
    reader.onerror = () => notify("Не удалось прочитать файл", "error");
    reader.readAsText(file, "utf-8");
  };

  const applyBackup = (replace: boolean) => {
    if (!pendingBackup) return;
    const { backup } = pendingBackup;
    const incoming = backup.data;

    if (!replace) {
      // Слияние: коллекции и теги сопоставляются по имени, дубликаты ссылок пропускаются.
      const collectionByName = new Map(collections.map((c) => [c.name.toLowerCase(), c]));
      const collectionsNext = [...collections];
      const remap = new Map<string, string | null>();
      for (const collection of incoming.collections ?? []) {
        const existing = collectionByName.get(collection.name.toLowerCase());
        if (existing) {
          remap.set(collection.id, existing.id);
        } else {
          remap.set(collection.id, collection.id);
          collectionsNext.push(collection);
        }
      }
      const tagNames = new Set(tags.map((t) => t.name.toLowerCase()));
      const tagsNext = [...tags];
      for (const tag of incoming.tags ?? []) {
        if (!tagNames.has(tag.name.toLowerCase())) {
          tagNames.add(tag.name.toLowerCase());
          tagsNext.push(tag);
        }
      }
      const seen = new Set(links.map((l) => l.url));
      const linksNext: Link[] = [];
      for (const link of incoming.links) {
        if (seen.has(link.url)) continue;
        seen.add(link.url);
        linksNext.push({ ...link, collection_id: link.collection_id ? (remap.get(link.collection_id) ?? null) : null });
      }
      void importBackup({
        ...backup.data,
        links: [...linksNext, ...links],
        collections: collectionsNext,
        tags: tagsNext,
        settings: settings,
      });
    } else {
      void importBackup({ ...incoming, settings: { ...settings } });
    }
    setPendingBackup(null);
  };

  const exportJson = () => {
    const backup = buildBackup({ links, collections, tags, settings });
    downloadText(`linkvault-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backup, null, 2), "application/json");
    notify("Резервная копия сохранена", "success");
  };

  const exportHtml = () => {
    downloadText(`linkvault-bookmarks-${new Date().toISOString().slice(0, 10)}.html`, toBookmarksHtml(links, collections), "text/html");
    notify("Закладки экспортированы в HTML", "success");
  };

  const words = (n: number) => plural(n, "ссылка", "ссылки", "ссылок");

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 pt-5">
      <div className="mx-auto flex max-w-[760px] flex-col gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight">Настройки</h1>
          <p className="mt-0.5 text-[12.5px] muted">Внешний вид, данные и локальное хранение</p>
        </div>

        <Section title="Тема" description="Тёмная тема включена по умолчанию">
          <div className="flex gap-1.5">
            <Option active={settings.theme === "dark"} onClick={() => saveSettings({ theme: "dark" })}>
              <Moon size={13} /> Тёмная
            </Option>
            <Option active={settings.theme === "light"} onClick={() => saveSettings({ theme: "light" })}>
              <Sun size={13} /> Светлая
            </Option>
          </div>
        </Section>

        <Section title="Акцентный цвет" description="Влияет на кнопки, выделение и активные элементы">
          <ColorSwatches value={settings.accent} onChange={(accent) => saveSettings({ accent })} colors={ACCENTS} />
        </Section>

        <Section title="Отображение">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <div className="mb-1.5 text-[11.5px] font-medium uppercase tracking-wide faint">Вид по умолчанию</div>
              <div className="flex gap-1.5">
                <Option active={settings.view_mode === "grid"} onClick={() => saveSettings({ view_mode: "grid" })}>
                  Сетка
                </Option>
                <Option active={settings.view_mode === "list"} onClick={() => saveSettings({ view_mode: "list" })}>
                  Список
                </Option>
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[11.5px] font-medium uppercase tracking-wide faint">Размер карточек</div>
              <div className="flex gap-1.5">
                {(["s", "m", "l"] as CardSize[]).map((size) => (
                  <Option key={size} active={settings.card_size === size} onClick={() => saveSettings({ card_size: size })}>
                    {size === "s" ? "Компакт" : size === "m" ? "Стандарт" : "Крупно"}
                  </Option>
                ))}
              </div>
            </div>
          </div>
        </Section>

        <Section title="Теги" description="Цвет, переименование и удаление">
          <div className="flex flex-wrap items-center gap-1.5">
            {tags.length === 0 && <span className="text-[12px] faint">Тегов пока нет — они появляются при добавлении ссылок.</span>}
            {tags.map((tag) => (
              <span
                key={tag.name}
                className="group flex items-center gap-1 rounded-md px-2 py-[3px] text-[11.5px]"
                style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
              >
                <span
                  className="rounded-full"
                  style={{ width: 7, height: 7, background: tag.color || "#64748b" }}
                />
                {tag.name}
                <button className="icon-btn" style={{ width: 18, height: 18 }} onClick={() => setEditingTag(tag)} title="Изменить">
                  <Pencil size={10} />
                </button>
                <button
                  className="icon-btn"
                  style={{ width: 18, height: 18, color: "#f87171" }}
                  onClick={() => void deleteTag(tag.name)}
                  title="Удалить тег у всех ссылок"
                >
                  <Trash2 size={10} />
                </button>
              </span>
            ))}
            <button className="btn" style={{ height: 26, fontSize: 12 }} onClick={() => setNewTagOpen(true)}>
              <TagIcon size={12} /> Новый тег
            </button>
          </div>
        </Section>

        <Section title="Импорт и экспорт" description="Всё хранится локально: JSON — полная копия, HTML — переносить в браузер или из браузера">
          <div className="flex flex-wrap gap-1.5">
            <button className="btn" onClick={exportJson}>
              <FileJson size={13} /> Экспорт JSON
            </button>
            <button className="btn" onClick={exportHtml}>
              <Download size={13} /> Экспорт HTML
            </button>
            <button className="btn" onClick={() => backupInput.current?.click()}>
              <Upload size={13} /> Импорт JSON
            </button>
            <button className="btn" onClick={() => bookmarksInput.current?.click()}>
              <Upload size={13} /> Импорт из браузера
            </button>
          </div>
          <input
            ref={backupInput}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) readFile(file, "backup");
              event.target.value = "";
            }}
          />
          <input
            ref={bookmarksInput}
            type="file"
            accept=".html,.htm,text/html"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) readFile(file, "bookmarks");
              event.target.value = "";
            }}
          />
          <p className="mt-2.5 text-[11.5px] faint">
            Импорт из браузера: в Chrome, Edge и Firefox «Экспорт закладок» даёт HTML-файл. Папки станут коллекциями.
          </p>
        </Section>

        <Section title="Локальное хранение">
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5 rounded-lg px-3 py-2.5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <HardDrive size={15} style={{ color: "var(--text-faint)" }} />
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-medium">Файл базы данных SQLite</div>
                <div className="line-clamp-1-text text-[11px] faint" title={storagePath}>
                  {storagePath}
                </div>
              </div>
              <Database size={14} style={{ color: "var(--text-faint)" }} />
            </div>
            <div className="text-[12px] muted">
              {links.length} {words(links.length)} · {collections.length} коллекций · {tags.length} тегов
            </div>
            <button className="btn btn-danger self-start" onClick={() => setConfirmReset(true)}>
              <Trash2 size={13} /> Очистить все данные
            </button>
          </div>
        </Section>

        <Section title="О приложении">
          <div className="flex items-center justify-between text-[12.5px]">
            <span className="muted">LinkVault для Windows и macOS</span>
            <span className="faint">версия {APP_VERSION}</span>
          </div>
        </Section>
      </div>

      {pendingBackup && (
        <ConfirmDialog
          title="Импортировать данные?"
          message={
            <>
              Файл: <b style={{ color: "var(--text)" }}>{pendingBackup.source}</b>. Найдено{" "}
              {pendingBackup.backup.data.links.length} {words(pendingBackup.backup.data.links.length)}
              {pendingBackup.dropped > 0 ? `, пропущено повреждённых: ${pendingBackup.dropped}` : ""}. <br />
              <span className="mt-2 block">
                «Добавить к текущим» сохранит существующие ссылки и добавит новые, «Заменить всё» удалит текущую библиотеку.
              </span>
            </>
          }
          confirmLabel="Добавить к текущим"
          onConfirm={() => applyBackup(false)}
          onClose={() => setPendingBackup(null)}
        />
      )}

      {pendingBackup && (
        <div className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2">
          <button className="btn btn-danger anim-pop" onClick={() => applyBackup(true)}>
            <Check size={13} /> Заменить всё содержимым файла
          </button>
        </div>
      )}

      {confirmReset && (
        <ConfirmDialog
          title="Удалить все данные?"
          message="Будут удалены все ссылки, коллекции и теги. Настройки останутся. Действие нельзя отменить — при необходимости сначала сохраните резервную копию."
          confirmLabel="Удалить всё"
          danger
          onConfirm={() => void reset()}
          onClose={() => setConfirmReset(false)}
        />
      )}

      {(newTagOpen || editingTag) && (
        <TagModal
          tag={editingTag}
          onClose={() => {
            setNewTagOpen(false);
            setEditingTag(null);
          }}
        />
      )}
    </div>
  );
}
