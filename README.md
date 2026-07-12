# Obscura

Write and run Lua or Python scripts directly in your browser - nothing
installed, nothing uploaded to any server. Two completely different
engines power this, chosen to run 100% client-side:

- **Lua** runs through a Lua interpreter written entirely in Rust,
  compiled to WebAssembly (a way of running near-native-speed code
  inside a web page). This is the Rust part of the project.
- **Python** runs through [Pyodide](https://pyodide.org) - a real,
  complete build of Python (CPython) also compiled to WebAssembly.

```
luna/
├── rust/               the Rust source for the Lua interpreter
│   ├── Cargo.toml
│   └── src/lib.rs        thin wrapper exposing one function to JS
├── pkg/                 GENERATED - the compiled WebAssembly + JS glue
│                         (you build this yourself, see below)
├── index.html            the page itself
├── styles.css            all styling (dark theme only, by design)
├── main.js               ties both language engines to the UI
├── favicon.svg
└── og-image.png
```

## An honest note on the Lua interpreter

The Rust crate powering Lua here (`silt-lua`) is a young, community-made
project - not a complete, spec-perfect Lua implementation. It handles
real Lua well: variables, functions, closures, loops, if/else, tables,
recursion, string concatenation. But it doesn't have a full standard
library yet (only `print` and `clock` out of the box), so things like
`string.format` or file I/O won't work. Python, on the other hand, runs
through Pyodide, which is essentially the *real* CPython - genuinely
complete.

## Setting it up

This project needs one extra step compared to TaskFlow or Bloom:
**compiling the Rust code into WebAssembly** before the website can use
it. You only need to redo this step when you change the Rust code
itself - not every time you tweak the HTML/CSS/JS.

### 1. Install the WebAssembly build tool

You already have Rust installed. Add one tool on top of it:

```bash
cargo install wasm-pack
```

This downloads and compiles in place - it can take a few minutes the
first time.

### 2. Build the Lua interpreter into WebAssembly

```bash
cd rust
wasm-pack build --target web --out-dir ../pkg
cd ..
```

This creates a new `pkg/` folder at the project root containing the
compiled `.wasm` file and the JavaScript glue code that lets `main.js`
call into it.

### 3. Serve the site locally

Opening `index.html` directly by double-clicking it won't work -
browsers block WebAssembly and some JavaScript features from loading
over a plain `file://` path. You need an actual (if tiny) local server.
Since you already have Node.js, the easiest way is:

```bash
npx serve .
```

It'll print a URL like `http://localhost:3000` - open that in your
browser.

### 4. Try it

- The **Lua** tab should be ready almost immediately (small file).
- The **Python** tab takes a few seconds the first time (Pyodide is a
  much bigger download - it's downloading an entire Python runtime).
- Type some code, click **Run** (or press `Ctrl+Enter`), and watch the
  console panel on the right.

## Using Git

Same flow as your other projects, just a new repo since this is a new project:

```bash
git init
git add .
git commit -m "Initial commit: Obscura code runner"
git branch -M main
git remote add origin https://github.com/<your-username>/luna.git
git push -u origin main
```

**Important:** unlike a normal `.gitignore` setup, we deliberately
**do** commit the `pkg/` folder (the compiled WebAssembly output) to
Git. That's because there's no build step configured on the hosting
side - the site deploys exactly as-is, including the pre-built Lua
engine. If you change `rust/src/lib.rs` later, remember to re-run the
`wasm-pack build` command and commit the updated `pkg/` folder again.

## Deploying it live

Since this is a fully static site (no backend, no database - same
simplicity as Bloom), deployment is one step:

- **Vercel**: import your repo, set:
  - Framework Preset: **Other**
  - Build Command: *(leave empty)*
  - Output Directory: `.` (the project root)
- No environment variables needed.

## Ideas for what to build next

- **Syntax highlighting** in the editor (a library like CodeMirror or
  Monaco would make this look like a real IDE)
- **Save/load scripts** using localStorage, like Bloom's habit data
- **Share a script** via a URL (encode the code into the link)
- **More starter examples** for each language
- **A proper output distinction** between print() calls, return values,
  and errors (right now they're all just text in the same console)
- **Dark/light toggle** - though given this is a code tool, staying
  dark-only might be the right call anyway

Tell me which one you want next and we'll build it the same careful,
step-by-step way we've built everything else.
