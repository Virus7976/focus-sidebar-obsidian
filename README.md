# Sidebar Jump

Jump into the left or right side bar with the keyboard. Work there. Jump back to the exact place you were writing: the same note, the same cursor and selection, the same scroll.

Obsidian can open a side bar, but it cannot take you back to where you were. This plugin does that, for every side bar pane: the file list, search, bookmarks, tags, outline, backlinks, and other plugins' panes.

![Alt+Shift+H jumps into the file list, j moves down, Escape goes back to the same selection in the note](https://raw.githubusercontent.com/Virus7976/focus-sidebar-obsidian/main/docs/jump.gif)

## Start in one minute

1. Install **Sidebar Jump** from **Settings → Community plugins → Browse**, and turn it on.
2. Go to **Settings → Sidebar Jump → Keys** and click **Use suggested keys**.
3. In a note, press `Alt + Shift + H`. The open note is marked in the file list.
4. Move with `j` and `k`. Press `Escape` (or `Alt + Shift + H` again) to go back to your note.

## Move around with Vim keys

`j` and `k` move, `h` and `l` fold and unfold, `gg` and `G` go to the top and bottom, and `Enter` opens.

![In the file list: k, h folds a folder, l unfolds it, G and gg, then Enter opens a note and Escape goes back](https://raw.githubusercontent.com/Virus7976/focus-sidebar-obsidian/main/docs/vim.gif)

## The right side bar too

`Alt + Shift + L` jumps into the right side bar. In the outline, the heading you are in is marked. Pick another heading and press `Enter` to go there.

![Alt+Shift+L jumps into the outline, j moves to another heading, Enter goes to it](https://raw.githubusercontent.com/Virus7976/focus-sidebar-obsidian/main/docs/outline.gif)

## How it differs from Focus Sidebar

[Focus Sidebar](https://github.com/revi1337/obsidian-focus-sidebar) moves focus into a side bar and back to its last tab. Sidebar Jump also:

- brings back your exact cursor, selection and scroll in the note, not only the note;
- gives Vim keys in every side bar pane, using Obsidian's own arrow keys where a pane has them;
- has one command per side to go in and come back;
- can close the side bar again when you go back;
- loads on mobile.

It is small (one file, about 27 KB), has no dependencies, and does nothing until you use it.

## Commands

| Command | What it does |
| --- | --- |
| Focus left side bar | Remember where you are, open the left side bar if it is closed, and move the keyboard into it. |
| Focus right side bar | The same, for the right side bar. |
| Toggle focus: left side bar / back | Into the left side bar, or back to your note if you are in it. |
| Toggle focus: right side bar / back | The same, for the right side bar. |
| Go back to where I was | Back to the note, cursor, selection and scroll you left. |

The plugin sets no hotkeys by itself. In **Settings → Sidebar Jump → Keys**, **Use suggested keys** gives:

| Hotkey | Command |
| --- | --- |
| `Alt + Shift + H` | Toggle focus: left side bar / back |
| `Alt + Shift + L` | Toggle focus: right side bar / back |

A key another command already uses is skipped. Change any key in **Settings → Hotkeys**.

## Keys inside a side bar

| Key | What it does |
| --- | --- |
| `j` / `k` | Down / up one row |
| `h` | Fold the row, or go to its parent |
| `l` | Unfold the row, or go into it. On a file, open it |
| `gg` / `G` | First / last row |
| `Enter` or `o` | Open the row (a file, a heading, a search match) |
| `H` / `L` | Previous / next tab in this side bar |
| `/` | Go to the pane's search box, if it has one |
| `q` or `Escape` | Back to your note |

The file list, search results, bookmarks, tags and outline already have arrow keys in Obsidian. In those panes, `j`, `k`, `h` and `l` use Obsidian's own arrow keys, so you see Obsidian's own focus ring. In panes with no arrow keys (such as backlinks), the plugin draws the same kind of ring itself. In a pane with no rows at all, `j` and `k` scroll.

The keys never fire while you type in a text box, a note editor, a menu, a modal or a pop-up list.

### Escape

- In a side bar, `Escape` takes you back to your note. In the file list, Obsidian's own `Escape` also goes to the note; the plugin then puts your cursor back where it was.
- In a text box (such as the search box), the first `Escape` leaves the box and stays in the pane. The next `Escape` goes back.
- An `Escape` that closes a menu, a modal or a pop-up list only closes it.
- In a note editor inside a side bar, `Escape` is left alone, so Vim mode keeps it.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| Escape goes back | On | `Escape` in a side bar takes you back to your note. |
| Vim keys in side bars | On | The keys in the table above. Turn off to keep only the commands. |
| Close the side bar on return | Off | If the side bar was closed before you jumped in, close it again when you go back. |
| Flash the pane when you jump in | On | A short flash shows which pane has the keyboard. It fades at once and does not stay. |
| Highlight colour | Obsidian purple | The colour of the flash and of the ring on the row you are on: Obsidian purple, your theme's accent colour, or any colour you pick. |
| Show what's new after an update | On | Open the list of changes once after each update. |

## Mobile

The plugin loads on mobile. The commands open the side drawer and move focus into it. The keys work with a hardware keyboard. It uses only Obsidian's public API and the page, nothing from Node or Electron, so `isDesktopOnly` is false.

## Install

Find **Sidebar Jump** in **Settings → Community plugins → Browse**.

To install by hand, copy `main.js`, `manifest.json` and `styles.css` from the latest release into `<your vault>/.obsidian/plugins/sidebar-jump/`. Then turn on **Sidebar Jump** in **Settings → Community plugins**.

## Build

```
npm install
npm run build
npm run lint
```

## License

MIT
