use log::{Level, Metadata, Record};
use wasm_bindgen::prelude::*;
use web_sys::console;

pub struct ConsoleLogger;

impl log::Log for ConsoleLogger {
    fn enabled(&self, metadata: &Metadata) -> bool {
        metadata.level() <= Level::Trace
    }

    fn log(&self, record: &Record) {
        if self.enabled(record.metadata()) {
            // We can add more specific console levels here if we want
            // e.g. console::warn, console::error
            let msg = format!("[{}] {}", record.level(), record.args());
            
            match record.level() {
                Level::Error => console::error_1(&JsValue::from_str(&msg)),
                Level::Warn => console::warn_1(&JsValue::from_str(&msg)),
                Level::Info => console::info_1(&JsValue::from_str(&msg)),
                Level::Debug => console::log_1(&JsValue::from_str(&msg)),
                Level::Trace => console::debug_1(&JsValue::from_str(&msg)),
            }
        }
    }

    fn flush(&self) {}
}

static LOGGER: ConsoleLogger = ConsoleLogger;

pub fn init() -> Result<(), String> {
    log::set_logger(&LOGGER)
        .map(|()| log::set_max_level(log::LevelFilter::Trace))
        .map_err(|e| e.to_string())
}
