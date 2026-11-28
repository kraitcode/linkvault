import { useCallback, useEffect, useState } from "react";
import type { Collection, Link } from "./types";
import { useStore } from "./store/useStore";
import { openLink } from "./lib/open";
import { getDomain } from "./utils/url";
import { Sidebar } from "./components/Sidebar/Sidebar";
import { TopBar } from "./components/SearchBar/TopBar";
import { LinksPage } from "./pages/Dashboard/LinksPage";
import { SettingsPage } from "./pages/Settings/SettingsPage";
import { LinkFormModal } from "./components/AddLinkModal/LinkFormModal";
import { CollectionModal } from "./components/CollectionModal";
import { ConfirmDialog } from "./components/ui/ConfirmDialog";
import { Toasts } from "./components/ui/Toasts";

export default function App() {
  const ready = useStore((state) => state.ready);
  const load = useStore((state) => state.load);
  const notify = useStore((state) => state.notify);
  const settings = useStore((state) => state.settings);
  const section = useStore((state) => state.section);
  const deleteLink = useStore((state) => state.deleteLink);
  const deleteCollection = useStore((state) => state.deleteCollection);

  const [linkForm, setLinkForm] = useState<{ link: Link | null } | null>(null);
  const [collectionForm, setCollectionForm] = useState<{ collection: Collection | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Link | null>(null);
  const [deleteCollectionTarget, setDeleteCollectionTarget] = useState<Collection | null>(null);
  const [draggedOver, setDraggedOver] = useState<string | null>(null);

  useEffect(() => {
    load().catch(() => notify("Не удалось открыть базу данных", "error"));
  }, [load, notify]);

  // Тема и акцент живут в CSS-переменных: так их видят и Tailwind-классы, и инлайн-стили.
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.style.setProperty("--accent", settings.accent);
  }, [settings.theme, settings.accent]);

  // Перетаскивание в никуда не должно оставлять подсветку.
  useEffect(() => {
    const clear = () => {
      useStore.getState().setDragging(null);
      setDraggedOver(null);
    };
    window.addEventListener("dragend", clear);
    window.addEventListener("drop", clear);
    return () => {
      window.removeEventListener("dragend", clear);
      window.removeEventListener("drop", clear);
    };
  }, []);

  const open = useCallback(
    (link: Link) => {
      void openLink(link.url).then((ok) => {
        if (!ok) notify("Не удалось открыть ссылку в браузере", "error");
      });
    },
    [notify],
  );

  const copy = useCallback(
    async (link: Link) => {
      try {
        await navigator.clipboard.writeText(link.url);
        notify("URL скопирован", "success");
      } catch {
        notify("Не удалось скопировать URL", "error");
      }
    },
    [notify],
  );

  return (
    <div className="flex h-full w-full overflow-hidden">
      <Sidebar
        onAddCollection={() => setCollectionForm({ collection: null })}
        onEditCollection={(collection) => setCollectionForm({ collection })}
        onDeleteCollection={setDeleteCollectionTarget}
        draggedOver={draggedOver}
        setDraggedOver={setDraggedOver}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <TopBar onAdd={() => setLinkForm({ link: null })} />

        {!ready ? (
          <div className="flex flex-1 items-center justify-center">
            <span className="text-[12.5px] faint">Открываем библиотеку…</span>
          </div>
        ) : section.kind === "settings" ? (
          <SettingsPage />
        ) : (
          <LinksPage
            key={JSON.stringify(section)}
            onAdd={() => setLinkForm({ link: null })}
            onEdit={(link) => setLinkForm({ link })}
            onDelete={setDeleteTarget}
            onOpen={open}
            onCopy={copy}
          />
        )}
      </main>

      {linkForm && (
        <LinkFormModal
          link={linkForm.link}
          defaultCollectionId={linkForm.link || section.kind !== "collection" ? null : section.id}
          onClose={() => setLinkForm(null)}
        />
      )}

      {collectionForm && <CollectionModal collection={collectionForm.collection} onClose={() => setCollectionForm(null)} />}

      {deleteTarget && (
        <ConfirmDialog
          title="Удалить ссылку?"
          message={`«${deleteTarget.title || getDomain(deleteTarget.url)}» будет удалена из библиотеки. Её можно добавить заново, но теги и описание придётся ввести повторно.`}
          confirmLabel="Удалить"
          danger
          onConfirm={() => void deleteLink(deleteTarget.id)}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {deleteCollectionTarget && (
        <ConfirmDialog
          title="Удалить коллекцию?"
          message={`Коллекция «${deleteCollectionTarget.name}» исчезнет, но ссылки останутся — они перейдут в «Все ссылки».`}
          confirmLabel="Удалить коллекцию"
          danger
          onConfirm={() => void deleteCollection(deleteCollectionTarget.id)}
          onClose={() => setDeleteCollectionTarget(null)}
        />
      )}

      <Toasts />
    </div>
  );
}
