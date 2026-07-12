// lib.rs
// This is a deliberately thin wrapper. All the actual Lua interpreting
// is done by the `silt-lua` crate (a pure-Rust Lua VM) - we're just
// exposing one function from it to JavaScript via wasm-bindgen, which
// is the tool that lets Rust and JS call each other's functions.

use wasm_bindgen::prelude::*;

// Call this once when the page loads. If our Rust code ever panics
// (crashes), this makes the error show up readably in the browser's
// console instead of a cryptic "unreachable" WebAssembly trap.
#[wasm_bindgen]
pub fn init_panic_hook() {
    console_error_panic_hook::set_once();
}

// Runs a Lua script and returns either:
// - the string form of whatever value the script's top-level `return`
//   produced, or
// - an error message, if the script failed to parse or run
//
// Note: this does NOT capture `print()` output - that's handled
// separately. silt-lua's print() calls a JavaScript function named
// `jprintln`, which we define on the JS side (see main.js). As long as
// that global function exists before this runs, printed lines appear
// live in the console panel while the script executes.
#[wasm_bindgen]
pub fn run_lua(source: &str) -> String {
    silt_lua::run(source)
}
