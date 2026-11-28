import { useEffect, useRef } from "react";
import { ArrowDownUp, LayoutGrid, List, Moon, Plus, Search, Sun, X } from "lucide-react";
import { useStore } from "../../store/useStore";
import type { SortKey } from "../../types";

interface TopBarProps {
  onAdd: () => void;
}

const SORT_LABELS: Record<SortKey, string> = {
  newest: "Сначала новые",
  oldest: "Сначала старые",
  title: "По названию",
  domain: "По домену",
};

export function TopBar({ onAdd }: TopBarProps) {
  const { query, setQuery, viewMode, settings, saveSettings } = useStore();
  const searchRef = useRef<HTMLInputElement>(null);

  // Ctrl/Cmd+K — фокус в поиск, Ctrl/Cmd+N — новая ссылка.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
      if (mod && event.key.toLowerCase() === "n") {
        event.preventDefault();
        onAdd();
      }
      if (event.key === "Escape" && document.activeElement === searchRef.current) {
        setQuery("");
        searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onAdd, setQuery]);

  return (
    <header
      className="flex h-[54px] shrink-0 items-center gap-2 px-4"
      style={{ borderBottom: "1px solid var(--border)", background: "var(--bg-elevated)" }}
    >
      <div className="relative max-w-[440px] flex-1">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-faint)" }} />
        <input
          ref={searchRef}
          className="field pl-8 pr-16"
          style={{ height: 34 }}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск по названию, URL, описанию, тегам…"
          spellCheck={false}
        />
        {query ? (
          <button
            className="icon-btn absolute right-1.5 top-1/2 -translate-y-1/2"
            style={{ width: 22, height: 22 }}
            onClick={() => setQuery("")}
            aria-label="Очистить поиск"
          >
            <X size={13} />
          </button>
        ) : (
          <kbd
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 text-[10.5px]"
            style={{ color: "var(--text-faint)", border: "1px solid var(--border)", background: "var(--bg-panel)" }}
          >
            Ctrl K
          </kbd>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <div className="flex items-center rounded-lg p-0.5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <button
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[11.5px]"
            style={{ background: viewMode === "grid" ? "var(--bg-elevated)" : "transparent", boxShadow: viewMode === "grid" ? "var(--shadow)" : "none", color: viewMode === "grid" ? "var(--text)" : "var(--text-muted)" }}
            onClick={() => saveSettings({ view_mode: "grid" })}
            title="Сетка"
          >
            <LayoutGrid size={13} />
          </button>
          <button
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[11.5px]"
            style={{ background: viewMode === "list" ? "var(--bg-elevated)" : "transparent", boxShadow: viewMode === "list" ? "var(--shadow)" : "none", color: viewMode === "list" ? "var(--text)" : "var(--text-muted)" }}
            onClick={() => saveSettings({ view_mode: "list" })}
            title="Список"
          >
            <List size={13} />
          </button>
        </div>

        <label className="relative hidden items-center md:flex">
          <ArrowDownUp size={12} className="pointer-events-none absolute left-2.5" style={{ color: "var(--text-faint)" }} />
          <select
            className="field cursor-pointer appearance-none pr-6 pl-7"
            style={{ height: 34, fontSize: 12.5 }}
            value={settings.sort}
            onChange={(event) => saveSettings({ sort: event.target.value as SortKey })}
            title="Сортировка"
          >
            {Object.entries(SORT_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <button
          className="icon-btn"
          onClick={() => saveSettings({ theme: settings.theme === "dark" ? "light" : "dark" })}
          title={settings.theme === "dark" ? "Светлая тема" : "Тёмная тема"}
          aria-label="Сменить тему"
        >
          {settings.theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <button className="btn btn-primary ml-1" onClick={onAdd} title="Новая ссылка (Ctrl+N)">
          <Plus size={15} />
          Add Link
        </button>
      </div>
    </header>
  );
}
