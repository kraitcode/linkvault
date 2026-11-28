//! Сборка вспомогательного кода Tauri. Работает только при фиче `app`,
//! чтобы обычные `cargo test` не трогали нативный слой.

fn main() {
    #[cfg(feature = "app")]
    {
        if let Ok(tauri_build) = std::panic::catch_unwind(tauri_build::build) {
            let _ = tauri_build;
        }
    }
}
