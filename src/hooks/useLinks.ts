import { useMemo } from "react";
import { useStore } from "../store/useStore";
import type { Link } from "../types";

export interface SectionInfo {
  title: string;
  subtitle: string;
}

/** Заголовок и подпись текущего раздела. */
export function useSectionInfo(): SectionInfo {
  const { section, collections, links } = useStore();
  return useMemo(() => {
    switch (section.kind) {
      case "favorites":
        return { title: "Избранное", subtitle: "Лучшее, к чему хочется вернуться" };
      case "recent":
        return { title: "Недавние", subtitle: "Последние 30 добавленных ссылок" };
      case "collection": {
        const collection = collections.find((c) => c.id === section.id);
        const count = links.filter((l) => l.collection_id === section.id).length;
        return {
          title: collection?.name ?? "Коллекция",
          subtitle: collection ? `${count} в коллекции` : "Коллекция удалена",
        };
      }
      case "tag":
        return { title: `#${section.name}`, subtitle: "Ссылки с этим тегом" };
      case "settings":
        return { title: "Настройки", subtitle: "Внешний вид, данные и хранение" };
      default:
        return { title: "Все ссылки", subtitle: "Ваша личная библиотека" };
    }
  }, [section, collections, links]);
}

/** Ссылки текущего раздела с учётом поиска, фильтра и сортировки. */
export function useVisibleLinks(): Link[] {
  const { links, section, query, favoriteOnly, settings } = useStore();

  return useMemo(() => {
    const needle = query.trim().toLowerCase();
    const sections: Link[] = [];
    for (const link of links) {
      if (section.kind === "favorites" && !link.favorite) continue;
      if (section.kind === "collection" && link.collection_id !== section.id) continue;
      if (section.kind === "tag" && !link.tags.includes(section.name)) continue;
      if (favoriteOnly && !link.favorite) continue;
      if (needle) {
        const haystack = [link.title, link.url, link.description, ...link.tags].join(" ").toLowerCase();
        if (!haystack.includes(needle)) continue;
      }
      sections.push(link);
    }

    if (section.kind === "recent") {
      return sections
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 30);
    }

    const sorted = [...sections];
    switch (settings.sort) {
      case "oldest":
        sorted.sort((a, b) => a.created_at.localeCompare(b.created_at));
        break;
      case "title":
        sorted.sort((a, b) => a.title.localeCompare(b.title, "ru"));
        break;
      case "domain":
        sorted.sort((a, b) => a.url.localeCompare(b.url));
        break;
      default:
        sorted.sort((a, b) => b.created_at.localeCompare(a.created_at));
    }
    return sorted;
  }, [links, section, query, favoriteOnly, settings.sort]);
}
