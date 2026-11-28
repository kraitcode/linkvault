//! Локальное хранилище LinkVault: одна база SQLite в каталоге данных приложения.

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Link {
    pub id: String,
    pub url: String,
    pub title: String,
    #[serde(default)]
    pub description: String,
    pub collection_id: Option<String>,
    #[serde(default)]
    pub color: String,
    #[serde(default)]
    pub favorite: bool,
    pub created_at: String,
    pub updated_at: String,
    #[serde(default)]
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Collection {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub color: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Tag {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Settings {
    #[serde(default = "default_theme")]
    pub theme: String,
    #[serde(default = "default_accent")]
    pub accent: String,
    #[serde(default = "default_view")]
    pub view_mode: String,
    #[serde(default = "default_card_size")]
    pub card_size: String,
    #[serde(default = "default_sort")]
    pub sort: String,
    #[serde(default)]
    pub sidebar_collapsed: bool,
}

fn default_theme() -> String { "dark".into() }
fn default_accent() -> String { "#6366f1".into() }
fn default_view() -> String { "grid".into() }
fn default_card_size() -> String { "m".into() }
fn default_sort() -> String { "newest".into() }

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: default_theme(),
            accent: default_accent(),
            view_mode: default_view(),
            card_size: default_card_size(),
            sort: default_sort(),
            sidebar_collapsed: false,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct Snapshot {
    pub links: Vec<Link>,
    pub collections: Vec<Collection>,
    pub tags: Vec<Tag>,
    pub settings: Settings,
}

#[derive(Debug, Clone, Deserialize)]
pub struct LinkInput {
    pub url: String,
    pub title: String,
    #[serde(default)]
    pub description: String,
    pub collection_id: Option<String>,
    #[serde(default)]
    pub color: String,
    #[serde(default)]
    pub favorite: bool,
    #[serde(default)]
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CollectionInput {
    pub id: Option<String>,
    pub name: String,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub color: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct TagInput {
    pub name: String,
    #[serde(default)]
    pub color: String,
    pub original: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct Backup {
    pub format: String,
    pub data: BackupData,
}

#[derive(Debug, Deserialize)]
pub struct BackupData {
    #[serde(default)]
    pub links: Vec<Link>,
    #[serde(default)]
    pub collections: Vec<Collection>,
    #[serde(default)]
    pub tags: Vec<Tag>,
}

pub fn now() -> String {
    chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}

/// Минимальная проверка URL на стороне хранилища: UI проверяет подробнее.
fn valid_url(url: &str) -> bool {
    (url.starts_with("http://") || url.starts_with("https://")) && url.len() > 8
}

pub struct Store {
    conn: Connection,
}

impl Store {
    pub fn open(path: &Path) -> rusqlite::Result<Self> {
        let conn = Connection::open(path)?;
        Self::init(conn)
    }

    #[cfg(test)]
    pub fn open_memory() -> rusqlite::Result<Self> {
        Self::init(Connection::open_in_memory()?)
    }

    fn init(conn: Connection) -> rusqlite::Result<Self> {
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "foreign_keys", "ON")?;
        conn.execute_batch(
            r#"
            CREATE TABLE IF NOT EXISTS collections (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                icon TEXT NOT NULL DEFAULT 'folder',
                color TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS tags (
                name TEXT PRIMARY KEY,
                color TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS links (
                id TEXT PRIMARY KEY,
                url TEXT NOT NULL,
                title TEXT NOT NULL DEFAULT '',
                description TEXT NOT NULL DEFAULT '',
                collection_id TEXT REFERENCES collections(id) ON DELETE SET NULL,
                color TEXT NOT NULL DEFAULT '',
                favorite INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS links_collection ON links(collection_id);
            CREATE INDEX IF NOT EXISTS links_created ON links(created_at);
            CREATE TABLE IF NOT EXISTS link_tags (
                link_id TEXT NOT NULL REFERENCES links(id) ON DELETE CASCADE,
                tag TEXT NOT NULL,
                PRIMARY KEY (link_id, tag)
            );
            CREATE INDEX IF NOT EXISTS link_tags_tag ON link_tags(tag);
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            "#,
        )?;
        Ok(Self { conn })
    }

    pub fn snapshot(&self) -> rusqlite::Result<Snapshot> {
        Ok(Snapshot {
            links: self.links()?,
            collections: self.collections()?,
            tags: self.tags()?,
            settings: self.settings()?,
        })
    }

    pub fn links(&self) -> rusqlite::Result<Vec<Link>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, url, title, description, collection_id, color, favorite, created_at, updated_at
             FROM links ORDER BY created_at DESC",
        )?;
        let mut links = stmt
            .query_map([], |row| {
                Ok(Link {
                    id: row.get(0)?,
                    url: row.get(1)?,
                    title: row.get(2)?,
                    description: row.get(3)?,
                    collection_id: row.get(4)?,
                    color: row.get(5)?,
                    favorite: row.get::<_, i64>(6)? != 0,
                    created_at: row.get(7)?,
                    updated_at: row.get(8)?,
                    tags: Vec::new(),
                })
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;

        let mut tag_stmt = self.conn.prepare("SELECT tag FROM link_tags WHERE link_id = ?1 ORDER BY tag")?;
        for link in &mut links {
            link.tags = tag_stmt
                .query_map([&link.id], |row| row.get(0))?
                .collect::<rusqlite::Result<Vec<String>>>()?;
        }
        Ok(links)
    }

    pub fn collections(&self) -> rusqlite::Result<Vec<Collection>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, name, icon, color, created_at FROM collections ORDER BY lower(name)",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(Collection {
                id: row.get(0)?,
                name: row.get(1)?,
                icon: row.get(2)?,
                color: row.get(3)?,
                created_at: row.get(4)?,
            })
        })?;
        rows.collect()
    }

    pub fn tags(&self) -> rusqlite::Result<Vec<Tag>> {
        let mut stmt = self.conn.prepare("SELECT name, color, created_at FROM tags ORDER BY lower(name)")?;
        let rows = stmt.query_map([], |row| {
            let name: String = row.get(0)?;
            Ok(Tag {
                id: name.clone(),
                name,
                color: row.get(1)?,
            })
        })?;
        rows.collect()
    }

    pub fn settings(&self) -> rusqlite::Result<Settings> {
        let raw: Option<String> = self
            .conn
            .query_row("SELECT value FROM settings WHERE key = 'ui'", [], |row| row.get(0))
            .optional()?;
        Ok(raw
            .and_then(|value| serde_json::from_str(&value).ok())
            .unwrap_or_default())
    }

    pub fn save_settings(&self, settings: &Settings) -> rusqlite::Result<()> {
        let value = serde_json::to_string(settings).unwrap_or_else(|_| "{}".into());
        self.conn.execute(
            "INSERT INTO settings(key, value) VALUES ('ui', ?1)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            [value],
        )?;
        Ok(())
    }

    /// Тег гарантированно есть в справочнике: имя — первичный ключ, пустой цвет допустим.
    fn ensure_tag(&self, name: &str, color: &str) -> rusqlite::Result<()> {
        let name = name.trim();
        if name.is_empty() {
            return Ok(());
        }
        self.conn.execute(
            "INSERT INTO tags(name, color, created_at) VALUES (?1, ?2, ?3)
             ON CONFLICT(name) DO NOTHING",
            params![name, color, now()],
        )?;
        Ok(())
    }

    fn set_tags(&self, link_id: &str, tags: &[String], color: &str) -> rusqlite::Result<()> {
        self.conn.execute("DELETE FROM link_tags WHERE link_id = ?1", [link_id])?;
        for tag in tags {
            let name = tag.trim();
            if name.is_empty() {
                continue;
            }
            self.ensure_tag(name, color)?;
            self.conn.execute(
                "INSERT OR IGNORE INTO link_tags(link_id, tag) VALUES (?1, ?2)",
                params![link_id, name],
            )?;
        }
        Ok(())
    }

    pub fn create_link(&mut self, input: &LinkInput, tag_color: &str) -> Result<String, String> {
        if !valid_url(&input.url) {
            return Err("Некорректный URL".into());
        }
        let id = uuid::Uuid::new_v4().to_string();
        let ts = now();
        let tx = self.conn.transaction().map_err(|e| e.to_string())?;
        tx.execute(
            "INSERT INTO links(id, url, title, description, collection_id, color, favorite, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)",
            params![
                id,
                input.url,
                input.title,
                input.description,
                input.collection_id,
                input.color,
                input.favorite as i64,
                ts
            ],
        )
        .map_err(|e| e.to_string())?;
        tx.commit().map_err(|e| e.to_string())?;
        self.set_tags(&id, &input.tags, tag_color).map_err(|e| e.to_string())?;
        Ok(id)
    }

    pub fn update_link(&mut self, id: &str, input: &LinkInput, tag_color: &str) -> Result<(), String> {
        if !valid_url(&input.url) {
            return Err("Некорректный URL".into());
        }
        let changed = self
            .conn
            .execute(
                "UPDATE links SET url = ?2, title = ?3, description = ?4, collection_id = ?5,
                 color = ?6, favorite = ?7, updated_at = ?8 WHERE id = ?1",
                params![
                    id,
                    input.url,
                    input.title,
                    input.description,
                    input.collection_id,
                    input.color,
                    input.favorite as i64,
                    now()
                ],
            )
            .map_err(|e| e.to_string())?;
        if changed == 0 {
            return Err("Ссылка не найдена".into());
        }
        self.set_tags(id, &input.tags, tag_color).map_err(|e| e.to_string())
    }

    pub fn delete_link(&self, id: &str) -> rusqlite::Result<()> {
        self.conn.execute("DELETE FROM links WHERE id = ?1", [id])?;
        Ok(())
    }

    pub fn toggle_favorite(&self, id: &str) -> rusqlite::Result<()> {
        self.conn.execute(
            "UPDATE links SET favorite = 1 - favorite, updated_at = ?2 WHERE id = ?1",
            params![id, now()],
        )?;
        Ok(())
    }

    pub fn move_links(&self, ids: &[String], collection_id: Option<&str>) -> rusqlite::Result<()> {
        let mut stmt = self
            .conn
            .prepare("UPDATE links SET collection_id = ?2, updated_at = ?3 WHERE id = ?1")?;
        let ts = now();
        for id in ids {
            stmt.execute(params![id, collection_id, ts])?;
        }
        Ok(())
    }

    pub fn save_collection(&self, input: &CollectionInput) -> rusqlite::Result<()> {
        let name = input.name.trim();
        if name.is_empty() {
            return Ok(());
        }
        match &input.id {
            Some(id) => {
                self.conn.execute(
                    "UPDATE collections SET name = ?2, icon = ?3, color = ?4 WHERE id = ?1",
                    params![id, name, input.icon, input.color],
                )?;
            }
            None => {
                self.conn.execute(
                    "INSERT INTO collections(id, name, icon, color, created_at) VALUES (?1, ?2, ?3, ?4, ?5)",
                    params![uuid::Uuid::new_v4().to_string(), name, input.icon, input.color, now()],
                )?;
            }
        }
        Ok(())
    }

    /// Ссылки не теряются: внешний ключ с ON DELETE SET NULL переводит их в «Без коллекции».
    pub fn delete_collection(&self, id: &str) -> rusqlite::Result<()> {
        self.conn.execute("DELETE FROM collections WHERE id = ?1", [id])?;
        Ok(())
    }

    pub fn save_tag(&mut self, input: &TagInput) -> Result<(), String> {
        let name = input.name.trim();
        if name.is_empty() {
            return Err("Пустое имя тега".into());
        }
        let tx = self.conn.transaction().map_err(|e| e.to_string())?;
        match input.original.as_deref() {
            Some(original) if original != name => {
                tx.execute("DELETE FROM tags WHERE name = ?1", [original]).map_err(|e| e.to_string())?;
                tx.execute(
                    "INSERT INTO tags(name, color, created_at) VALUES (?1, ?2, ?3)
                     ON CONFLICT(name) DO UPDATE SET color = excluded.color",
                    params![name, input.color, now()],
                )
                .map_err(|e| e.to_string())?;
                tx.execute("UPDATE OR IGNORE link_tags SET tag = ?1 WHERE tag = ?2", params![name, original])
                    .map_err(|e| e.to_string())?;
            }
            Some(original) => {
                tx.execute("UPDATE tags SET color = ?2 WHERE name = ?1", params![original, input.color])
                    .map_err(|e| e.to_string())?;
            }
            None => {
                tx.execute(
                    "INSERT INTO tags(name, color, created_at) VALUES (?1, ?2, ?3)
                     ON CONFLICT(name) DO UPDATE SET color = excluded.color",
                    params![name, input.color, now()],
                )
                .map_err(|e| e.to_string())?;
            }
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn delete_tag(&self, name: &str) -> rusqlite::Result<()> {
        self.conn.execute("DELETE FROM link_tags WHERE tag = ?1", [name])?;
        self.conn.execute("DELETE FROM tags WHERE name = ?1", [name])?;
        Ok(())
    }

    /// Объединяет копию с текущими данными: коллекции и теги сопоставляются по имени,
    /// одинаковые URL отбрасываются.
    pub fn merge(&mut self, data: BackupData) -> Result<(), String> {
        let existing = self.links().map_err(|e| e.to_string())?;
        let urls: std::collections::HashSet<String> = existing.iter().map(|l| l.url.clone()).collect();
        let collections = self.collections().map_err(|e| e.to_string())?;
        let by_name: std::collections::HashMap<String, String> = collections
            .iter()
            .map(|c| (c.name.to_lowercase(), c.id.clone()))
            .collect();

        let mut remap = std::collections::HashMap::new();
        let mut id_of_name = by_name.clone();
        for collection in &data.collections {
            let key = collection.name.to_lowercase();
            if let Some(existing_id) = by_name.get(&key) {
                remap.insert(collection.id.clone(), Some(existing_id.clone()));
                continue;
            }
            let new_id = uuid::Uuid::new_v4().to_string();
            self.save_collection(&CollectionInput {
                id: None,
                name: collection.name.clone(),
                icon: if collection.icon.is_empty() { "folder".into() } else { collection.icon.clone() },
                color: collection.color.clone(),
            })
            .map_err(|e| e.to_string())?;
            // save_collection генерирует id сам, поэтому читаем его обратно по имени.
            let created = self
                .collections()
                .map_err(|e| e.to_string())?
                .into_iter()
                .find(|c| c.name.eq_ignore_ascii_case(&collection.name))
                .map(|c| c.id)
                .unwrap_or(new_id);
            id_of_name.insert(key, created.clone());
            remap.insert(collection.id.clone(), Some(created));
        }

        for tag in &data.tags {
            self.ensure_tag(&tag.name, &tag.color).map_err(|e| e.to_string())?;
        }

        for link in &data.links {
            if urls.contains(&link.url) || !valid_url(&link.url) {
                continue;
            }
            let collection_id = link
                .collection_id
                .as_ref()
                .and_then(|id| remap.get(id).cloned().flatten());
            self.create_link(
                &LinkInput {
                    url: link.url.clone(),
                    title: if link.title.is_empty() { link.url.clone() } else { link.title.clone() },
                    description: link.description.clone(),
                    collection_id,
                    color: link.color.clone(),
                    favorite: link.favorite,
                    tags: link.tags.clone(),
                },
                "",
            )
            .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    /// Полная замена содержимого данными из резервной копии.
    pub fn replace(&mut self, data: BackupData) -> Result<(), String> {
        let tx = self.conn.transaction().map_err(|e| e.to_string())?;
        tx.execute_batch("DELETE FROM link_tags; DELETE FROM links; DELETE FROM collections; DELETE FROM tags;")
            .map_err(|e| e.to_string())?;
        tx.commit().map_err(|e| e.to_string())?;
        self.merge(data)
    }

    pub fn clear_all(&mut self) -> rusqlite::Result<()> {
        self.conn.execute_batch("DELETE FROM link_tags; DELETE FROM links; DELETE FROM collections; DELETE FROM tags;")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(url: &str, collection: Option<String>, tags: Vec<&str>) -> LinkInput {
        LinkInput {
            url: url.into(),
            title: "Пример".into(),
            description: "описание".into(),
            collection_id: collection,
            color: "#3b82f6".into(),
            favorite: false,
            tags: tags.into_iter().map(String::from).collect(),
        }
    }

    #[test]
    fn link_roundtrip_keeps_tags_and_settings() {
        let mut store = Store::open_memory().unwrap();
        let id = store.create_link(&sample("https://example.com", None, vec!["rust", "ui"]), "").unwrap();
        let snapshot = store.snapshot().unwrap();
        assert_eq!(snapshot.links.len(), 1);
        assert_eq!(snapshot.links[0].id, id);
        assert_eq!(snapshot.links[0].tags, vec!["rust", "ui"]);
        assert_eq!(snapshot.tags.len(), 2);

        let mut settings = Settings::default();
        settings.theme = "light".into();
        settings.card_size = "l".into();
        store.save_settings(&settings).unwrap();
        let reloaded = store.snapshot().unwrap().settings;
        assert_eq!(reloaded.theme, "light");
        assert_eq!(reloaded.card_size, "l");
        assert_eq!(reloaded.sort, "newest");
    }

    #[test]
    fn rejects_bad_url() {
        let mut store = Store::open_memory().unwrap();
        assert!(store.create_link(&sample("javascript:alert(1)", None, vec![]), "").is_err());
        assert_eq!(store.snapshot().unwrap().links.len(), 0);
    }

    #[test]
    fn deleting_collection_keeps_links() {
        let mut store = Store::open_memory().unwrap();
        store
            .save_collection(&CollectionInput { id: None, name: "Дизайн".into(), icon: "palette".into(), color: "#a855f7".into() })
            .unwrap();
        let collection = store.collections().unwrap().remove(0);
        store
            .create_link(&sample("https://dribbble.com", Some(collection.id.clone()), vec![]), "")
            .unwrap();
        store.delete_collection(&collection.id).unwrap();
        let snapshot = store.snapshot().unwrap();
        assert_eq!(snapshot.links.len(), 1);
        assert!(snapshot.links[0].collection_id.is_none());
    }

    #[test]
    fn renaming_tag_updates_links() {
        let mut store = Store::open_memory().unwrap();
        store.create_link(&sample("https://a.example.com", None, vec!["old"]), "").unwrap();
        store
            .save_tag(&TagInput { name: "new".into(), color: "#22c55e".into(), original: Some("old".into()) })
            .unwrap();
        let snapshot = store.snapshot().unwrap();
        assert_eq!(snapshot.links[0].tags, vec!["new"]);
        assert_eq!(snapshot.tags.len(), 1);
        assert_eq!(snapshot.tags[0].color, "#22c55e");
    }

    #[test]
    fn favorite_toggles_and_moves_between_collections() {
        let mut store = Store::open_memory().unwrap();
        store
            .save_collection(&CollectionInput { id: None, name: "Работа".into(), icon: "briefcase".into(), color: "#3b82f6".into() })
            .unwrap();
        let collection = store.collections().unwrap().remove(0);
        let id = store.create_link(&sample("https://notion.so", None, vec![]), "").unwrap();
        store.toggle_favorite(&id).unwrap();
        store.move_links(&[id.clone()], Some(&collection.id)).unwrap();
        let link = store.snapshot().unwrap().links.remove(0);
        assert!(link.favorite);
        assert_eq!(link.collection_id.as_deref(), Some(collection.id.as_str()));
        store.toggle_favorite(&id).unwrap();
        assert!(!store.snapshot().unwrap().links[0].favorite);
    }

    #[test]
    fn merge_skips_duplicates_and_maps_collection_names() {
        let mut store = Store::open_memory().unwrap();
        store
            .save_collection(&CollectionInput { id: None, name: "Учёба".into(), icon: "book".into(), color: String::new() })
            .unwrap();
        let existing = store.collections().unwrap().remove(0);
        store
            .create_link(&sample("https://already.example.com", Some(existing.id.clone()), vec![]), "")
            .unwrap();

        let data = BackupData {
            collections: vec![Collection {
                id: "incoming".into(),
                name: "учёба".into(),
                icon: "book".into(),
                color: "".into(),
                created_at: now(),
            }],
            tags: vec![Tag { id: "t".into(), name: "новый".into(), color: "#f97316".into() }],
            links: vec![
                Link {
                    id: "a".into(),
                    url: "https://already.example.com".into(),
                    title: "дубль".into(),
                    description: "".into(),
                    collection_id: Some("incoming".into()),
                    color: "".into(),
                    favorite: false,
                    created_at: now(),
                    updated_at: now(),
                    tags: vec![],
                },
                Link {
                    id: "b".into(),
                    url: "https://fresh.example.com".into(),
                    title: "новое".into(),
                    description: "".into(),
                    collection_id: Some("incoming".into()),
                    color: "".into(),
                    favorite: true,
                    created_at: now(),
                    updated_at: now(),
                    tags: vec!["новый".into()],
                },
            ],
        };
        store.merge(data).unwrap();
        let snapshot = store.snapshot().unwrap();
        assert_eq!(snapshot.links.len(), 2, "дубликат по URL не добавляется");
        assert_eq!(snapshot.collections.len(), 1, "коллекция с тем же именем не дублируется");
        let fresh = snapshot.links.iter().find(|l| l.url == "https://fresh.example.com").unwrap();
        assert_eq!(fresh.collection_id.as_deref(), Some(existing.id.as_str()));
        assert_eq!(fresh.tags, vec!["новый"]);
    }

    #[test]
    fn data_survives_reopening_database_file() {
        let dir = std::env::temp_dir().join(format!("linkvault-test-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("test.db");
        {
            let mut store = Store::open(&path).unwrap();
            store.create_link(&sample("https://persist.example.com", None, vec!["тест"]), "").unwrap();
        }
        let store = Store::open(&path).unwrap();
        let snapshot = store.snapshot().unwrap();
        assert_eq!(snapshot.links.len(), 1);
        assert_eq!(snapshot.tags.len(), 1);
        drop(store);
        std::fs::remove_dir_all(&dir).ok();
    }
}
