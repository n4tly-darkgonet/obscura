// main.js
// Wires together two completely separate script engines behind one
// simple tabbed interface:
//   - Lua runs through our own Rust-compiled-to-WebAssembly interpreter
//   - Python runs through Pyodide (a full CPython compiled to WebAssembly)
// Both run 100% inside your browser tab - nothing is sent to a server.
// CodeMirror provides the syntax-highlighted editor itself.

const STARTERS = {
  lua: `-- Welcome to Obscura! This runs in a real Lua interpreter,
-- written in Rust and compiled to WebAssembly.

function greet(name)
  return "Hello, " .. name .. "!"
end

print(greet("world"))

local total = 0
for i = 1, 5 do
  total = total + i
end
print("Sum 1 to 5 is " .. total)
`,
  python: `# Welcome to Obscura! This runs a real Python interpreter
# (Pyodide / CPython) compiled to WebAssembly.

def greet(name):
    return f"Hello, {name}!"

print(greet("world"))

total = sum(range(1, 6))
print(f"Sum 1 to 5 is {total}")
`,
};

const state = {
  currentLang: "lua",
  code: { lua: STARTERS.lua, python: STARTERS.python },
  luaReady: false,
  pyReady: false,
};

const textareaEl = document.getElementById("editor");
const consoleEl = document.getElementById("console");
const runBtn = document.getElementById("run-btn");
const clearBtn = document.getElementById("clear-btn");
const statusEl = document.getElementById("status");
const tabs = document.querySelectorAll(".tab");

// Turn the plain textarea into a real, syntax-highlighted code editor.
// "obscura" is a custom theme we define ourselves in styles.css to
// match the app's exact dark color palette.
const cm = CodeMirror.fromTextArea(textareaEl, {
  mode: "lua",
  theme: "obscura",
  lineNumbers: true,
  indentUnit: 2,
  tabSize: 2,
  extraKeys: {
    "Ctrl-Enter": () => handleRun(),
    "Cmd-Enter": () => handleRun(),
  },
});
cm.setValue(state.code.lua);

function appendLine(text, kind = "normal") {
  const line = document.createElement("div");
  line.className = kind === "error" ? "console-line console-line-error" : "console-line";
  line.textContent = text;
  consoleEl.appendChild(line);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

function updateRunButton() {
  const ready = state.currentLang === "lua" ? state.luaReady : state.pyReady;
  runBtn.disabled = !ready;
  if (!ready) {
    statusEl.textContent = state.currentLang === "lua" ? "Loading Lua..." : "Loading Python (this can take a few seconds the first time)...";
  } else {
    statusEl.textContent = "Ready";
  }
}

function switchTab(lang) {
  state.code[state.currentLang] = cm.getValue();
  state.currentLang = lang;
  cm.setValue(state.code[lang]);
  cm.setOption("mode", lang);

  tabs.forEach((t) => {
    const isActive = t.dataset.lang === lang;
    t.classList.toggle("active", isActive);
    t.setAttribute("aria-selected", String(isActive));
  });

  runBtn.classList.toggle("run-btn-python", lang === "python");

  updateRunButton();
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => switchTab(tab.dataset.lang));
});

clearBtn.addEventListener("click", () => {
  consoleEl.innerHTML = "";
});

// --- Lua setup ---
// The Rust/WASM module calls this function every time Lua's print() is
// used - it must exist on the global scope BEFORE any Lua script runs.
window.jprintln = function (msg) {
  appendLine(msg);
};

let runLuaFn = null;

async function setupLua() {
  try {
    const mod = await import("./pkg/obscura_lua.js");
    await mod.default(); // loads the .wasm file
    mod.init_panic_hook();
    runLuaFn = mod.run_lua;
    state.luaReady = true;
    if (state.currentLang === "lua") updateRunButton();
  } catch (err) {
    console.error("Failed to load the Lua engine:", err);
    if (state.currentLang === "lua") {
      statusEl.textContent = "Lua engine failed to load - see browser console for details";
    }
  }
}

function runLua(code) {
  const result = runLuaFn(code);
  // silt-lua's run() returns either the script's final return value or
  // an error message as plain text - we can't perfectly tell which is
  // which from the return type alone, so we label it neutrally.
  if (result && result.length > 0 && result !== "nil") {
    appendLine(`=> ${result}`);
  }
}

// --- Python setup ---
let pyodideInstance = null;

async function setupPython() {
  try {
    pyodideInstance = await loadPyodide();
    pyodideInstance.setStdout({ batched: (msg) => appendLine(msg) });
    pyodideInstance.setStderr({ batched: (msg) => appendLine(msg, "error") });
    state.pyReady = true;
    if (state.currentLang === "python") updateRunButton();
  } catch (err) {
    console.error("Failed to load the Python engine:", err);
    if (state.currentLang === "python") {
      statusEl.textContent = "Python engine failed to load - see browser console for details";
    }
  }
}

function runPython(code) {
  try {
    pyodideInstance.runPython(code);
  } catch (err) {
    appendLine(String(err), "error");
  }
}

// --- Run button ---
function handleRun() {
  if (runBtn.disabled) return;
  consoleEl.innerHTML = "";
  const code = cm.getValue();
  appendLine(`Running ${state.currentLang}...`);

  try {
    if (state.currentLang === "lua") {
      runLua(code);
    } else {
      runPython(code);
    }
  } catch (err) {
    // Catches anything unexpected (e.g. a WASM panic bubbling up as a
    // JS exception) so the page never just silently breaks.
    appendLine(`Unexpected error: ${err.message || err}`, "error");
    appendLine("If this keeps happening, try refreshing the page.", "error");
  }
}

runBtn.addEventListener("click", handleRun);

// Kick off loading both engines as soon as the page loads. Lua is a
// tiny WASM file and should be ready almost instantly; Python (Pyodide)
// downloads a much larger runtime and typically takes a few seconds.
updateRunButton();
setupLua();
setupPython();