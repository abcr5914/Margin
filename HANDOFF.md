# Margin: handoff for Claude Code

You are taking over a nearly finished desktop app. The interface was built and tested in a headless browser in a cloud sandbox. The Rust shell was compiled (`cargo check`, no errors or warnings) but **never run**. Your job is to build and run it on the owner's Fedora machine, fix what breaks, and verify the native behaviour that could not be tested.

## The product

Margin is a quiet Markdown reader (Tauri 2 + Rust, Svelte 5, TypeScript, Vite). The owner is Abhi. His priorities, in his words:

- Light, not barebones, not heavy.
- Select a passage and comment on it, so the document plus comments can be given to an AI as context.
- The UI must be "very beautiful, not AI slop" and the UX handled "at the utmost level": a feature is there when needed and not attention-grabbing when not.
- Fedora is the target platform. RPM packaging is deferred ("not yet"), but `tauri build` should still work.

Decisions already made with him: comments are stored in a sidecar file (`<doc>.comments.json` beside the Markdown file, deleted when empty), and the Markdown file is never modified by commenting.

## Read first

`README.md` (Fedora setup), `src-tauri/src/lib.rs` (all native commands), `src/lib/platform/{types,web,tauri,index}.ts` (the bridge), `src/lib/store.svelte.ts` (app state, file opening, sidecar saving).

## Setup on Fedora

```sh
sudo dnf install webkit2gtk4.1-devel openssl-devel curl wget file \
  libappindicator-gtk3-devel librsvg2-devel libxdo-devel rpm-build
sudo dnf group install "c-development"
# Rust via rustup, Node via dnf or nvm
cd <this folder>
npm install
npm run check        # svelte-check: expect 0 errors, about 7 a11y warnings (known)
npm run tauri dev
```

If `npm install` complains about peer dependencies, the project pins `typescript@6` on purpose (TypeScript 7 conflicts with svelte-check).

## What is verified and what is not

Verified in headless Chrome against the web platform backend (in-memory files plus localStorage):

- Rendering: typography, callouts, tables, code, KaTeX, Mermaid, in light, dark and sepia.
- Selection toolbar, composer, margin notes, highlights, Copy for AI preview.
- Command palette, appearance menu, edit mode, narrow layout, link navigation with back/forward history.
- Edit, re-anchor, save flow, and lost-note flagging. No console errors.

Compiled but never run (this is where you should spend your time):

- `src-tauri/src/lib.rs`: commands `read_text`, `read_text_opt`, `write_text`, `delete_file`, `is_dir`, `list_markdown`, `allow_dir`, `watch_file`, `unwatch_file`, `launch_paths`; the single-instance handler that emits `open-paths`; the macOS `RunEvent::Opened` branch (ignore on Linux).
- `src/lib/platform/tauri.ts`, the JS side of the same calls.
- `tauri.conf.json`: CSP, asset protocol, file associations for md/markdown/mdown, bundle targets.
- `capabilities/default.json` permissions (dialog open/save, opener scoped to http/https/mailto).

## Verification checklist (do these in the running app)

1. **Open a file** with Ctrl+O (native dialog), and open one by passing a path on the command line: `npm run tauri dev -- -- /path/to/file.md`. Also try a second launch while the first is running; it should focus the existing window and open the file there (single-instance).
2. **Open a folder** with Ctrl+Shift+O. The sidebar tree should list `.md` files; Ctrl+K should fuzzy-search them.
3. **Images**: open a Markdown file with a relative image (`![](./img/a.png)`). It should render via the asset protocol (`allow_dir` widens the scope when a file's folder is opened). Check the browser console equivalent (right-click, Inspect, or `WEBKIT_INSPECTOR`) for CSP or asset errors.
4. **Comments round trip**: select text, comment, then confirm `<file>.comments.json` appears beside the file with `{version:1,file,annotations[]}`. Close and reopen: notes must re-anchor. Delete all notes: the sidecar file must be removed.
5. **Editing**: Ctrl+E, change text, Ctrl+S. Notes before the edit should keep their place; notes whose passage was deleted should show "This passage is no longer in the text."
6. **External change**: edit the open file in another editor. The banner offering reload should appear (`watch_file` watches the parent directory and emits `file-changed`). Check it does not fire on Margin's own save, and does not fire repeatedly.
7. **Window state** persists across restarts (window-state plugin). Links to http(s) open in the system browser via the opener plugin, not inside the app.
8. **Drag and drop** a file or folder onto the window. This was written but is the least likely to have been exercised correctly under Tauri 2, which reports dropped paths through window drag-drop events instead of the DOM `drop` event. Verify and fix in `store.svelte.ts` or `platform/tauri.ts`.
9. **WebKitGTK rendering checks** (the sandbox used Chrome, so these are the likeliest differences):
   - Find-in-page uses the CSS Custom Highlight API (`::highlight(find-all|find-current|draft)` in `src/prose.css`). Confirm it paints in WebKitGTK; if not, add a fallback.
   - Fonts (Charis SIL, Hanken Grotesk, JetBrains Mono, latin woff2 subsets) load from bundled files.
   - `color-mix()` is used in several rules; confirm it renders.
   - Mermaid and KaTeX lazy chunks load under the production CSP.
10. `npm run tauri build`, then confirm the RPM appears under `src-tauri/target/release/bundle/rpm/` and installs and launches. If bundling fails on `libxdo` or `rpm-build`, install the package it names and retry.

## Known loose ends

- Rust warnings are zero today, but the code was compiled on Ubuntu with Tauri 2.x. If Fedora pulls different versions, expect small API drift (look at `app.asset_protocol_scope()`, the single-instance closure signature).
- About 7 Svelte a11y warnings remain on dialog scrims. Harmless, but tidy if time allows.
- Editing is source-level only (CodeMirror 6). Block-level or WYSIWYG editing is intentionally not built.
- Syntax highlighting uses highlight.js (about 21 languages), not Shiki, to keep the app light.
- `confirm()` is unreliable in Tauri, so closing a dirty tab uses an arm-to-discard toast. Keep it that way.

## Rules for changes

- **Do not regress the design.** It is deliberately quiet: a serif reading page, hairline structure, one blue accent, shadows only on popovers, no all-caps labels, no card grids, no gradients. Controls appear only when needed (the notes button appears only when a document has notes; tabs only appear with two or more files). Respect `prefers-reduced-motion`. Check any visual change in all three themes (light, dark, sepia).
- Keep it light: no new heavy dependencies without a reason.
- Keep the web backend working (`npm run dev`), since it is the fast loop for UI work.
- Keep line numbers stable in the Markdown pipeline (`data-l="start-end"` attributes, front matter replaced by blank lines). Copy for AI depends on them.
- Do not change the sidecar format (`version: 1`) without a migration.

## Done means

All ten checks above pass on Fedora, `npm run check` shows 0 errors, `npm run tauri build` produces an installable RPM, and you have a short list of what you changed and why.
