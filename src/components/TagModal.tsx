import { useState } from "react";
import { Check } from "lucide-react";
import type { Tag } from "../types";
import { useStore } from "../store/useStore";
import { PALETTE } from "../utils/colors";
import { Field, Modal } from "./ui/Modal";
import { ColorSwatches } from "./ui/ColorSwatches";

interface TagModalProps {
  tag: Tag | null;
  onClose: () => void;
}

export function TagModal({ tag, onClose }: TagModalProps) {
  const saveTag = useStore((state) => state.saveTag);
  const tags = useStore((state) => state.tags);
  const [name, setName] = useState(tag?.name ?? "");
  const [color, setColor] = useState(tag?.color || PALETTE[0].value);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim().replace(/^#/, "").slice(0, 32);
    if (!trimmed) {
      setError("Введите название тега");
      return;
    }
    if (tags.some((t) => t.name.toLowerCase() === trimmed.toLowerCase() && t.name !== tag?.name)) {
      setError("Такой тег уже есть");
      return;
    }
    await saveTag({ name: trimmed, color, original: tag?.name ?? null });
    onClose();
  };

  return (
    <Modal
      title={tag ? "Изменить тег" : "Новый тег"}
      subtitle={tag ? `Переименование обновит все ссылки с тегом «${tag.name}»` : "Тег можно повесить на любую ссылку"}
      onClose={onClose}
      footer={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Отмена
          </button>
          <button className="btn btn-primary" type="button" onClick={submit} disabled={!name.trim()}>
            <Check size={14} />
            Сохранить
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <Field label="Название">
          <input
            className="field"
            autoFocus
            value={name}
            maxLength={32}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            placeholder="inspiration"
          />
          {error && <span className="mt-1 block text-[11.5px]" style={{ color: "#f87171" }}>{error}</span>}
        </Field>
        <Field label="Цвет">
          <ColorSwatches value={color} onChange={setColor} colors={PALETTE} />
        </Field>
      </form>
    </Modal>
  );
}
