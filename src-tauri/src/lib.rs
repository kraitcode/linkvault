//! LinkVault: хранилище SQLite и (с фичей `app`) слой Tauri.

pub mod store;

#[cfg(feature = "app")]
pub mod app;
