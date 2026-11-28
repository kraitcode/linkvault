import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Link2, Star, X } from "lucide-react";
import type { Link, LinkInput } from "../../types";
import { useStore } from "../../store/useStore";
import { normalizeUrl, titleFromDomain } from "../../utils/url";
import { PALETTE } from "../../utils/colors";
import { Field, Modal } from "../ui/Modal";
import { ColorSwatches } from "../ui/ColorSwatches";
import { Favicon } from "../ui/Favicon";

interface LinkFormProps {
  link: Link | null;
  /** Подставляется при добавлении из открытого раздела. */
  defaultCollectionId?: string | null;
  onClose: () => void;
}

const MAX_TITLE = 200;
const MAX_DESCRIPTION = 500;

export function LinkFormModal({ link, defaultCollectionId = null, onClose }: LinkFormProps) {
  const { collections, tags, createLink, updateLink } = useStoreActions();
  const [url, setUrl] = useState(link?.url ?? "");
  const [title, setTitle] = useState(link?.title ?? "");
  const [titleTouched, setTitleTouched] = useState(Boolean(link));
  const [description, setDescription] = useState(link?.description ?? "");
  const [collectionId, setCollectionId] = useState<string | null>(link?.collection_id ?? defaultCollectionId);
  const [color, setColor] = useState(link?.color ?? PALETTE[1].value);
  const [favorite, setFavorite] = useState(link?.favorite ?? false);
  const [tagNames, setTagNames] = useState<string[]>(link?.tags ?? []);
  const [tagDraft, setTagDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const urlRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    urlRef.current?.focus();
  }, []);

  const normalized = useMemo(() => normalizeUrl(url), [url]);

  // Автоназвание из домена, пока пользователь сам не тронул заголовок.
  useEffect(() => {
    if (!titleTouched && normalized) setTitle(titleFromDomain(normalized));
  }, [normalized, titleTouched]);

  const toggleTag = (name: string) =>
    setTagNames((current) => (current.includes(name) ? current.filter((t) => t !== name) : [...current, name]));

  const commitTagDraft = () => {
    const name = tagDraft.trim().replace(/^#/, "").slice(0, 32);
    if (!name) return;
    setTagDraft("");
    if (!tagNames.includes(name)) setTagNames((current) => [...current, name]);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const finalUrl = normalizeUrl(url);
    if (!finalUrl) {
      setError("Некорректная ссылка. Пример: example.com/page");
      return;
    }
    const input: LinkInput = {
      url: finalUrl,
      title: (title.trim() || titleFromDomain(finalUrl)).slice(0, MAX_TITLE),
      description: description.trim().slice(0, MAX_DESCRIPTION),
      collection_id: collectionId,
      color,
      favorite,
      tags: tagNames,
    };
    setSaving(true);
    if (link) await updateLink(link.id, input);
    else await createLink(input);
    setSaving(false);
    onClose();
  };

  return (
    <Modal
      title={link ? "Редактировать ссылку" : "Новая ссылка"}
      subtitle={link ? link.url : "Введите адрес — остальное определится автоматически"}
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose} type="button">
            Отмена
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={saving || !normalized}>
            <Check size={14} />
            {link ? "Сохранить" : "Добавить ссылку"}
          </button>
        </>
      }
    >
      <form
        onSubmit={submit}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            void submit(event);
          }
        }}
        className="flex flex-col gap-3.5"
      >
        <Field label="Ссылка">
          <div className="flex items-center gap-2">
            {normalized ? <Favicon url={normalized} size={30} /> : <span className="icon-btn"><Link2 size={15} /></span>}
            <input
              ref={urlRef}
              className="field"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setError(null);
              }}
              placeholder="https://example.com"
              spellCheck={false}
              autoComplete="off"
            />
          </div>
          {error && <span className="mt-1 block text-[11.5px]" style={{ color: "#f87171" }}>{error}</span>}
        </Field>

        <Field label="Название">
          <input
            className="field"
            value={title}
            maxLength={MAX_TITLE}
            onChange={(event) => {
              setTitle(event.target.value);
              setTitleTouched(true);
            }}
            placeholder="Например, Шрифты с открытой лицензией"
          />
        </Field>

        <Field label="Описание">
          <textarea
            className="field resize-none"
            rows={3}
            maxLength={MAX_DESCRIPTION}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Зачем вы это сохранили?"
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.metaKey && !event.ctrlKey) event.stopPropagation();
            }}
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Field label="Коллекция">
            <select className="field" value={collectionId ?? ""} onChange={(event) => setCollectionId(event.target.value || null)}>
              <option value="">Без коллекции</option>
              {collections.map((collection) => (
                <option key={collection.id} value={collection.id}>
                  {collection.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Избранное">
            <button
              type="button"
              className={`btn w-full ${favorite ? "btn-primary" : ""}`}
              onClick={() => setFavorite((value) => !value)}
            >
              <Star size={14} fill={favorite ? "#fff" : "none"} />
              {favorite ? "В избранном" : "Добавить в избранное"}
            </button>
          </Field>
        </div>

        <Field label="Цвет карточки">
          <ColorSwatches value={color} onChange={setColor} colors={PALETTE} />
        </Field>

        <Field label="Теги" hint="Enter — добавить тег. Нажмите тег, чтобы включить или выключить.">
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            {tags.map((tag) => {
              const selected = tagNames.includes(tag.name);
              return (
                <button
                  key={tag.name}
                  type="button"
                  onClick={() => toggleTag(tag.name)}
                  className="rounded-md px-2 py-[3px] text-[11.5px] font-medium"
                  style={{
                    background: selected ? `${tag.color || "#6366f1"}22` : "var(--surface)",
                    color: selected ? "var(--text)" : "var(--text-muted)",
                    border: `1px solid ${selected ? tag.color || "#6366f1" : "var(--border)"}`,
                  }}
                >
                  {tag.name}
                </button>
              );
            })}
            {tagNames
              .filter((name) => !tags.some((tag) => tag.name === name))
              .map((name) => (
                <span
                  key={name}
                  className="flex items-center gap-1 rounded-md px-2 py-[3px] text-[11.5px]"
                  style={{ background: "#6366f122", border: "1px solid #6366f1", color: "var(--text)" }}
                >
                  {name}
                  <button type="button" onClick={() => toggleTag(name)} aria-label={`Убрать ${name}`}>
                    <X size={10} />
                  </button>
                </span>
              ))}
          </div>
          <input
            className="field"
            value={tagDraft}
            onChange={(event) => setTagDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === ",") {
                event.preventDefault();
                commitTagDraft();
              }
              if (event.key === "Backspace" && !tagDraft && tagNames.length) {
                setTagNames((current) => current.slice(0, -1));
              }
            }}
            onBlur={commitTagDraft}
            placeholder="новый тег"
            maxLength={32}
          />
        </Field>
      </form>
    </Modal>
  );
}

function useStoreActions() {
  const collections = useStore((state) => state.collections);
  const tags = useStore((state) => state.tags);
  const createLink = useStore((state) => state.createLink);
  const updateLink = useStore((state) => state.updateLink);
  return { collections, tags, createLink, updateLink };
}
