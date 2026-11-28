# Margin

A quiet Markdown reader. Select a passage, leave a note on it, then copy the document and your notes as one block of context for an AI.

Built with Tauri 2 (Rust) and Svelte 5.

## What it does

- Renders Markdown with callouts, task lists, tables, code highlighting, math (KaTeX) and Mermaid diagrams.
- Select text to comment, highlight, or copy the quote. Notes appear in the margin (or in a side panel on narrow windows).
- Notes are stored beside the document as `<file>.comments.json`. The Markdown file itself is never changed by commenting.
- **Copy for AI** (Ctrl+Shift+A) builds a prompt with line-numbered document text and your notes, either the whole file or just the passages around notes. Presets: revise, answer, review.
- Light editing (Ctrl+E) with CodeMirror. Notes re-anchor to the edited text; any that can't be found are flagged instead of silently dropped.
- Folder sidebar, outline, find (Ctrl+F), command palette (Ctrl+K), tabs, history (Alt+←/→), light/dark/sepia themes, focus mode (Ctrl+.).

## Install

Download the file for your system from the [latest release](https://github.com/abcr5914/margin/releases/latest).

| System | File | |
| --- | --- | --- |
| macOS (Apple Silicon or Intel) | `Margin_<version>_universal.dmg` | |
| Windows 10 or 11 | `Margin_<version>_x64-setup.exe` | `.msi` also provided |
| Fedora, RHEL, openSUSE | `Margin-<version>-1.x86_64.rpm` | |
| Ubuntu, Debian | `Margin_<version>_amd64.deb` | |
| Any other Linux | `Margin_<version>_amd64.AppImage` | |

Margin is not yet signed by Apple or Microsoft, so each system asks once before the first launch.

### macOS

1. Open the `.dmg` and drag **Margin** into **Applications**.
2. The first time, macOS may say the app "is damaged" or "can't be opened". That is the warning for unsigned downloads, not real damage. Run this once in Terminal:

   ```sh
   xattr -dr com.apple.quarantine /Applications/Margin.app
   ```

   Then open Margin as usual. (On older macOS you can instead Control-click the app, choose **Open**, then **Open** again.)

### Windows

1. Run `Margin_<version>_x64-setup.exe`.
2. If SmartScreen shows "Windows protected your PC", click **More info**, then **Run anyway**.
3. Margin is installed for your user and appears in the Start menu. WebView2, which Margin needs, is already part of Windows 10 and 11; the installer fetches it if it is missing.

### Fedora

```sh
sudo dnf install ./Margin-*.x86_64.rpm
```

Start it from the app grid, or run `margin notes.md` in a terminal. To make Margin the default for Markdown files:

```sh
xdg-mime default Margin.desktop text/markdown
```

### Ubuntu and Debian

```sh
sudo apt install ./Margin_*_amd64.deb
```

### AppImage

```sh
chmod +x Margin_*_amd64.AppImage
./Margin_*_amd64.AppImage
```

### Uninstall

- macOS: drag Margin from Applications to the Trash.
- Windows: Settings, Apps, Margin, Uninstall.
- Fedora: `sudo dnf remove margin`. Ubuntu: `sudo apt remove margin`.

Your notes live beside your documents as `.comments.json` files, so uninstalling never touches them.

## Build on Fedora

```sh
# system libraries
sudo dnf install webkit2gtk4.1-devel openssl-devel curl wget file \
  libappindicator-gtk3-devel librsvg2-devel libxdo-devel rpm-build
sudo dnf group install "c-development"

# Rust and Node
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
sudo dnf install nodejs npm

# project
npm install
npm run tauri dev       # run with hot reload
npm run tauri build     # produces rpm, deb and AppImage
```

The RPM ends up in `src-tauri/target/release/bundle/rpm/`. Install it with `sudo dnf install ./Margin-*.rpm`.

On machines with little memory (8 GB or less), limit parallel Rust jobs: `CARGO_BUILD_JOBS=4 npm run tauri build`. If the AppImage step stops with `timeout: global` while downloading `linuxdeploy`, download that file yourself into `~/.cache/tauri/` and run the build again.

macOS and Windows installers are built by GitHub Actions, not locally; see Releasing.

## Releasing

1. Bump the version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`.
2. Commit, then tag and push:

   ```sh
   git tag v0.1.0
   git push origin v0.1.0
   ```

3. The **Release** workflow (`.github/workflows/release.yml`) builds macOS, Windows and Linux in about 15 minutes and attaches every installer to a GitHub Release named after the tag. It can also be started by hand from the Actions tab.

## Browser preview

`npm run dev` runs the interface alone in a browser, using localStorage in place of the file system and the bundled sample documents.

## Layout

- `src/` Svelte interface. `src/lib/` holds rendering (`markdown.ts`), text anchoring (`anchors.ts`), the AI export (`export.ts`) and state (`store.svelte.ts`).
- `src/lib/platform/` has the web and Tauri back ends behind one interface.
- `src-tauri/` Rust shell: file read/write, folder listing, file watching, single-instance, file associations.
