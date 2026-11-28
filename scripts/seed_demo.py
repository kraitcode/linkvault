"""Наполняет базу LinkVault примерами для визуальной проверки интерфейса.

Запуск (приложение должно быть закрыто):
    python scripts/seed_demo.py [путь-к-базе]
"""
import json
import sqlite3
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

DEFAULT_DB = Path.home() / "AppData/Roaming/app.linkvault.desktop/linkvault.db"

COLLECTIONS = [
    ("Design Inspiration", "palette", "#a855f7"),
    ("Development", "code", "#3b82f6"),
    ("Learning", "graduation", "#14b8a6"),
    ("Productivity", "target", "#f97316"),
    ("Entertainment", "film", "#ec4899"),
]

TAGS = [("inspiration", "#a855f7"), ("reference", "#3b82f6"), ("read later", "#eab308"), ("tool", "#14b8a6")]

LINKS = [
    ("https://dribbble.com", "Dribbble", "Дизайн-сообщество: шоты, портфолио, поиск вдохновения.", "Design Inspiration", "#a855f7", 1, ["inspiration"], 1),
    ("https://www.awwwards.com", "Awwwards", "Витрина лучших сайтов — референсы для лендингов и продуктов.", "Design Inspiration", "#a855f7", 0, ["inspiration", "reference"], 2),
    ("https://www.figma.com/community", "Figma Community", "Готовые UI-киты, иконки и плагины для Figma.", "Design Inspiration", "#a855f7", 1, ["tool", "reference"], 3),
    ("https://fonts.google.com", "Google Fonts", "Открытые шрифты: отобрать по стилю и скачать без лицензии.", "Design Inspiration", "", 0, ["reference"], 6),
    ("https://developer.mozilla.org", "MDN Web Docs", "Справочник по HTML, CSS и JavaScript от Mozilla.", "Development", "#3b82f6", 1, ["reference", "read later"], 4),
    ("https://github.com", "GitHub", "Репозитории, код-ревью, issues и релизы.", "Development", "#3b82f6", 1, ["tool"], 5),
    ("https://stackoverflow.com", "Stack Overflow", "Ответы на вопросы по программированию, живой поиск решений.", "Development", "", 0, ["reference"], 9),
    ("https://react.dev", "React Reference", "Официальная документация React 19: хуки и компоненты.", "Development", "#3b82f6", 0, ["read later"], 10),
    ("https://www.coursera.org", "Coursera", "Курсы университетов и компаний, есть бесплатные аудиты.", "Learning", "#14b8a6", 0, ["read later"], 12),
    ("https://ru.wikipedia.org", "Википедия", "Быстрый старт в любую тему — от философии до системного дизайна.", "Learning", "", 0, [], 14),
    ("https://arxiv.org", "arXiv", "Препринты по математике и computer science.", "Learning", "#14b8a6", 0, ["read later"], 16),
    ("https://www.todoist.com", "Todoist", "Задачи, проекты и повторяющиеся дела на неделю вперёд.", "Productivity", "#f97316", 0, ["tool"], 18),
    ("https://www.notion.so", "Notion", "Заметки, базы знаний и планы в одном месте.", "Productivity", "#f97316", 1, ["tool"], 19),
    ("https://calendar.google.com", "Google Calendar", "Календарь и слоты для глубокой работы.", "Productivity", "", 0, [], 21),
    ("https://www.youtube.com", "YouTube", "Подборка лекций и докладов про дизайн систем.", "Entertainment", "#ec4899", 0, [], 23),
    ("https://letterboxd.com", "Letterboxd", "Дневник просмотренных фильмов и кино-рекомендации друзей.", "Entertainment", "#ec4899", 1, [], 25),
    ("https://music.apple.com", "Apple Music", "Плейлисты для фокуса и вечернего расслабона.", "Entertainment", "", 0, [], 27),
]


def main() -> None:
    db = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_DB
    now = datetime.now(timezone.utc)
    conn = sqlite3.connect(db)
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("DELETE FROM link_tags")
    conn.execute("DELETE FROM links")
    conn.execute("DELETE FROM collections")
    conn.execute("DELETE FROM tags")

    ids = {}
    for index, (name, icon, color) in enumerate(COLLECTIONS):
        cid = str(uuid.uuid4())
        ids[name] = cid
        created = (now - timedelta(days=40 - index)).isoformat(timespec="milliseconds").replace("+00:00", "Z")
        conn.execute("INSERT INTO collections(id, name, icon, color, created_at) VALUES (?,?,?,?,?)", (cid, name, icon, color, created))

    for name, color in TAGS:
        conn.execute("INSERT INTO tags(name, color, created_at) VALUES (?,?,?)", (name, color, now.isoformat()))

    for url, title, description, collection, color, favorite, tags, days_ago in LINKS:
        lid = str(uuid.uuid4())
        created = (now - timedelta(days=days_ago, hours=len(url) % 7)).isoformat(timespec="milliseconds").replace("+00:00", "Z")
        conn.execute(
            "INSERT INTO links(id, url, title, description, collection_id, color, favorite, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
            (lid, url, title, description, ids.get(collection), color, favorite, created, created),
        )
        for tag in tags:
            conn.execute("INSERT OR IGNORE INTO link_tags(link_id, tag) VALUES (?,?)", (lid, tag))

    settings = {"theme": "dark", "accent": "#6366f1", "view_mode": "grid", "card_size": "m", "sort": "newest", "sidebar_collapsed": False}
    conn.execute("INSERT INTO settings(key, value) VALUES ('ui', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (json.dumps(settings),))
    conn.commit()
    print(f"Добавлено ссылок: {len(LINKS)}, коллекций: {len(COLLECTIONS)}, тегов: {len(TAGS)}")


if __name__ == "__main__":
    main()
