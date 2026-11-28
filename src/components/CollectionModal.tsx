import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import type { Collection } from "../types";
import { useStore } from "../store/useStore";
import { PALETTE } from "../utils/colors";
import { iconFor, COLLECTION_ICON_KEYS } from "./icons";
import { Field, Modal } from "./ui/Modal";
import { ColorSwatches } from "./ui/ColorSwatches";

interface CollectionModalProps {
  collection: Collection | null;
  onClose: () => void;
}

export function CollectionModal({ collection, onClose }: CollectionModalProps) {
  const saveCollection = useStore((state) => state.saveCollection);
  const [name, setName] = useState(collection?.name ?? "");
  const [icon, setIcon] = useState(collection?.icon ?? "folder");
  const [color, setColor] = useState(collection?.color ?? PALETTE[1].value);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!collection) setName("");
  }, [collection]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim().slice(0, 60);
    if (!trimmed) {
      setError("Введите название коллекции");
      return;
    }
    await saveCollection({ id: collection?.id ?? null, name: trimmed, icon, color });
    onClose();
  };

  return (
    <Modal
      title={collection ? "Изменить коллекцию" : "Новая коллекция"}
      subtitle="Коллекции группируют ссылки по темам"
      onClose={onClose}
      footer={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Отмена
          </button>
          <button className="btn btn-primary" type="button" onClick={submit} disabled={!name.trim()}>
            <Check size={14} />
            {collection ? "Сохранить" : "Создать"}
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
            maxLength={60}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            placeholder="Design Inspiration"
          />
          {error && <span className="mt-1 block text-[11.5px]" style={{ color: "#f87171" }}>{error}</span>}
        </Field>

        <Field label="Иконка">
          <div className="grid grid-cols-10 gap-1.5">
            {COLLECTION_ICON_KEYS.map((key) => {
              const Icon = iconFor(key);
              const selected = key === icon;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setIcon(key)}
                  className="flex items-center justify-center rounded-lg"
                  style={{
                    height: 30,
                    background: selected ? "color-mix(in oklab, var(--accent) 18%, transparent)" : "var(--surface)",
                    border: `1px solid ${selected ? "var(--accent)" : "var(--border)"}`,
                    color: selected ? color : "var(--text-muted)",
                  }}
                  aria-label={key}
                >
                  <Icon size={14} />
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="Цвет">
          <ColorSwatches value={color} onChange={setColor} colors={PALETTE} />
        </Field>
      </form>
    </Modal>
  );
}
