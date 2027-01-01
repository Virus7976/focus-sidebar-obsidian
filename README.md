# Sidebar Jump

Jump into the left or right side bar with the keyboard. Work there. Jump back to the exact place you were writing: the same note, the same cursor and selection, the same scroll.

Obsidian can open a side bar, but it cannot take you back to where you were. This plugin does that, for every side bar pane: the file list, search, bookmarks, tags, outline, backlinks, and other plugins' panes.

![Alt+Shift+H jumps into the file list, j moves down, Escape goes back to the same selection in the note](https://raw.githubusercontent.com/Virus7976/focus-sidebar-obsidian/main/docs/jump.gif)

## Start in one minute

1. Install **Sidebar Jump** from **Settings → Community plugins → Browse**, and turn it on.
2. Go to **Settings → Sidebar Jump → Keys** and click **Use suggested keys**.
3. In a note, press `Alt + Shift + H`. The open note is marked in the file list.
4. Move with `j` and `k`. Press `Escape` (or `Alt + Shift + L`, back to the right) to go back to your note.

## Move around with Vim keys

`j` and `k` move, `h` and `l` fold and unfold, `gg` and `G` go to the top and bottom, and `Enter` opens.

![In the file list: k, h folds a folder, l unfolds it, G and gg, then Enter opens a note and Escape goes back](https://raw.githubusercontent.com/Virus7976/focus-sidebar-obsidian/main/docs/vim.gif)

## The right side bar too

`Alt + Shift + L` jumps into the right side bar. The two keys move left and right, with your note in the middle: from the right side bar, `Alt + Shift + H` goes back to the note. In the outline, the heading you are in is marked. Pick another heading and press `Enter` to go there.

With panes side by side, each press goes one pane left or right, then into the side bar.

![Alt+Shift+L jumps into the outline, j moves to another heading, Enter goes to it](https://raw.githubusercontent.com/Virus7976/focus-sidebar-obsidian/main/docs/outline.gif)

## How it differs from Focus Sidebar

[Focus Sidebar](https://github.com/revi1337/obsidian-focus-sidebar) moves focus into a side bar and back to its last tab. Sidebar Jump also:

- brings back your exact cursor, selection and scroll in the note, not only the note;
- gives Vim keys in every side bar pane, using Obsidian's own arrow keys where a pane has them;
- has one command per side to go in and come back;
- can close the side bar again when you go back;
- loads on mobile.

It is small (one file, about 70 KB), has no dependencies, and does nothing until you use it.

## Commands

| Command | What it does |
| --- | --- |
| Focus left side bar | Remember where you are, open the left side bar if it is closed, and move the keyboard into it. |
| Focus right side bar | The same, for the right side bar. |
| Left side bar and back | Into the left side bar. From a side bar: back to your note. |
| Right side bar and back | Into the right side bar. From a side bar: back to your note. |
| Go back to where I was | Back to the note, cursor, selection and scroll you left. |
| Jump to a pane | Pick any pane in either side bar, a plugin page open in a tab (Reel library, Clips library, Hours review), or an Obsi plugin view that is not open yet, by typing its name. A view that is not open opens. From a page in a tab, `Escape` goes back to where you were. Your last pick is at the top. It also lists **Tab bar**, **Ribbon**, **Status bar**, **Folder in the file list** and, while one shows, **Pop-up**. On the tab bar: `h` / `l` move, `Enter` goes into a tab, `m` opens its menu, `x` closes it, `<` / `>` move it. On the ribbon `j` / `k` move, on the status bar `h` / `l`; `Enter` presses, `Escape` goes back. |
| Jump to this note in the file list | The open note, marked in the file list. |
| Jump to the pop-up | The keyboard into the box in the corner, a notice with buttons (such as Undo) or a link preview. `Escape` goes back. |
| Preview the link under the cursor | The note a link points to, in a preview, as hovering with `Ctrl` shows. Run it again to go into the preview. `Escape` closes it. |

The plugin sets no hotkeys by itself. In **Settings → Sidebar Jump → Keys**, **Use suggested keys** gives:

| Hotkey | Command |
| --- | --- |
| `Alt + Shift + H` | Left side bar and back |
| `Alt + Shift + L` | Right side bar and back |
| `Alt + Shift + O` | Jump to the pop-up |

A key another command already uses is skipped. Change any key in **Settings → Hotkeys**.

## Keys inside a side bar

Press `?` in a side bar to see every key.

| Key | What it does |
| --- | --- |
| `j` / `k` | Down / up. `5j` goes down 5 rows |
| `h` | Fold the row, or go to its folder |
| `l` | Unfold the row. On a note, open it |
| `Enter`, `o` or `Space` | Open the row (a note, a heading, a search match) |
| `gg` / `G` | First / last row, not the icon buttons at the top of the pane. `5G` goes to row 5 |
| `f` + a letter | The next row with a word that starts with that letter: the first letter of the name, or a letter after a space, `_`, `-`, a dot or a date. So `f s` finds `2026-12-08_school_heart`. It wraps around at the end |
| `F` + a letter | The same, going up |
| `t` / `T` + a letter | The row just before that one |
| `;` / `,` | Do the last `f`, `F`, `t` or `T` again: `;` the same way, `,` the other way |
| `''` | Back to the row before the last jump (`gg`, `G`, `f`, `;`, `{`, `}`, `M`, a page). Press it again to go forward again |
| `yy` | Copy the row: a file's path, else its name |
| `:` | The command palette |
| `}` / `{` | Next / previous folder, open or closed. In the outline: a heading with sub-headings |
| `-` | Up to the folder the row is in |
| `m`, `Shift+F10` or the Menu key | The right-click menu of the row. `Escape` puts you back on the row |
| `gm` | The pane's own menu, as its More options button shows (for Outgoing links: show more context, collapse) |
| `K` | Preview the row's note. `K` again goes into the preview, `Escape` closes it |
| `k` on the first row | Up to the pane's buttons (New note, Sort, Collapse all; in Search its options). `h` / `l` move along them, `Enter` presses one, `j` goes back to the list |
| `M` | The row in the middle of what you see |
| `Ctrl+d` / `Ctrl+u` | Half a page down / up |
| `Ctrl+f` / `Ctrl+b` | A whole page down / up |
| `zz` / `zt` / `zb` | Scroll so the row is in the middle / at the top / at the bottom |
| `zo` / `zc` / `za` | Unfold / fold / toggle the row. `zc` on a note folds its folder |
| `zR` / `zM` | Unfold all / fold all |
| `H` / `L`, `gt` / `gT` | Previous / next tab in this side bar. `2gt` goes to tab 2 |
| `gp` | Jump to another side bar pane by typing its name |
| `gf` | Jump to a folder in the file list by typing |
| `/` or `gi` | Go to the pane's search box, if it has one |
| `r` | Rename the row (file list). `Enter` or `Escape` ends it, and you stay on the row |
| `q` or `Escape` | Back to your note |
| `?` | All the keys |

Keys that need a second key (`f`, `t`, `g`, `z`, `'`, `y`) and counts (`5`) show a small hint at the bottom of the pane, so you see what the plugin waits for. `Escape` cancels a half-typed key first and does nothing else.

`Ctrl+d`, `Ctrl+u`, `Ctrl+f` and `Ctrl+b` are note hotkeys in Obsidian (delete paragraph, bold, find). The plugin takes them only while a side bar pane is active, and only when Vim keys are on. In a note they do what they always did.

The file list, search results, bookmarks, tags and outline already have arrow keys in Obsidian. The Vim keys use the same focus ring, in your highlight colour. In panes with no arrow keys (such as backlinks), the plugin draws the same kind of ring itself. In a pane with no rows at all, `j` and `k` scroll.

In a pane with no rows but with buttons and boxes, `j` and `k` move between them. A row with buttons on it, such as a card in Clips, is one stop: `j` and `k` move from row to row, and `l` and `h` move right and left along its buttons. `Enter` uses the button you are on. Buttons side by side, such as the chips in a filter pop-up, are one line: `j` and `k` go to the line below or above and keep your place across, `h` and `l` move along the line, and `f` + a letter goes straight to the button with that name. A plugin pane with arrow keys of its own (such as Notebook Navigator) gets `j`, `k`, `h`, `l`, `gg`, `G` and `Enter` through its own arrow keys.

The keys never fire while you type in a text box, a note editor, a menu or a pop-up list.

![In the file list: f and r jumps to Reading, f i and ; move between rows that start with i, { and } jump between folders, zM and zR fold and unfold all, ? lists every key](https://raw.githubusercontent.com/Virus7976/focus-sidebar-obsidian/main/docs/find.gif)

## Keys in Settings

Obsidian's Settings already move with `j`, `k`, `h`, `l`, `gg`, `G`, `Enter` and `/`. With **Vim keys in Settings, pop-ups and plugin pages** on, every setting works with the keyboard, also in other plugins' settings:

- `j` / `k` stop on every setting and on a plugin's own buttons;
- `Enter`, `o` or `Space` uses the row: it flips a switch, clicks a button, opens a dropdown, or puts the cursor in a text box. After a switch, you stay on the row;
- a row with more than one button (such as a plugin in Core plugins: options, hotkeys and on/off): `l` moves to the next button and `h` moves back. `Enter` uses the button you are on. On the row itself, `Enter` flips the on/off switch;
- `Escape` in a text box or a dropdown goes back to its row. The next `Escape` goes to the tab list, and the next one closes Settings;
- `Enter` on a row that opens a sub-page (such as **Keys** here) goes to its first setting. `Escape` or `h` goes back a page, to the row you came from. A plugin's own sub-page goes back with `Escape` too, when its back button is marked (see For plugin authors);
- `h` goes back a page (for example from a plugin's sub-page), then to the tab list. `l` or `Enter` on a tab goes back in;
- `q` closes Settings. `Escape` also closes them: from a setting, the first `Escape` goes to the tab list and the next one closes Settings. `Ctrl+,` opens Settings again;
- `H` / `L` open the tab above / below, from anywhere in Settings, and take you to its first setting;
- `Ctrl+o` goes back to the tab you were on before, like Back in a browser. `Ctrl+i` goes forward again;
- `gi` goes to the search box of the tab you are in (such as **Search installed plugins**). A tab with no search box: the top one. `/` always goes to the top search box;
- `f` / `F` / `t` / `T` + a letter, `;` and `,`: jump to a tab or a setting by a word in its name;
- `''`: back to where you were before the last jump;
- `}` / `{`: the next / previous group of tabs or settings (Options, Core plugins, Community plugins);
- counts such as `3j`, `M`, `Ctrl+d` / `Ctrl+u`, `Ctrl+f` / `Ctrl+b`, `zz` / `zt` / `zb`.

When Settings or a tab opens, the cursor goes to the open tab in the list, not to the search box or nowhere. Press `gi` or `/` to search. To let search boxes take the cursor as before, turn on **Search boxes take the cursor**.

## Keys in canvas, bases and the graph

- **Canvas**: `h` `j` `k` `l` pick the card beside the one picked (with none picked, the one in the middle). `Enter` types in a text card or opens a note's card, `m` opens the card's menu, `Escape` lets go. The arrow keys still move the picked card, as in Obsidian.
- **Bases**: `j` / `k` move through the rows of a table, and through cards (in Cards and Board, `h` `j` `k` `l` move as they look). `k` from the first row goes up to the toolbar (views, sort, filter, new), `h` / `l` move along it. `Enter` opens the row's note, `m` its menu.
- **Graph**: `j` goes into the graph's settings panel. `Enter` opens and closes its groups.

## Keys in pop-ups and plugin pages

Other plugins' pop-up windows, and the pages they make in the main area (a calendar, a library, a list), get the same keys: `j` / `k`, `f`, `gg` / `G`, `gi`, `m`, and `Enter` to use a row. In a pop-up or page that is mostly text, such as What's new, `j` and `k` scroll the text smoothly, and the cursor goes to a link or button only when it comes into view. `Ctrl+d`, `Ctrl+u`, `gg` and `G` scroll too. Nothing has to be set up. A page with no buttons at all, such as a calendar made of plain boxes, still works: the plugin moves between the things you can click. Notes, drawings, the graph, PDFs and web pages are left alone, because they have keys of their own.

`Escape` in a search box of a plugin page goes to the list. This needs **Vim keys in Settings, pop-ups and plugin pages**.

## Keys in pick lists

In a pick list with a text box (the command palette, the quick switcher, a plugin's list of choices):

- While you type: `Ctrl+J` moves down and `Ctrl+K` moves up. `Ctrl+N` and `Ctrl+P` also work. They are keys of Obsidian itself.
- `Escape` or `Tab` leaves the text box for the list, and the picked row gets the ring. Then `j` / `k` move, `gg` / `G` go to the top and the end, `Ctrl+D` / `Ctrl+U` move half a page, and `Enter` picks. `gi`, `i`, `a` or `/` goes back to the text box. The next `Escape` closes the list. A list with nothing in it closes on the first `Escape`.
- Buttons above the list, such as a plugin's filter chips: `k` from the top of the list goes up to them, `h` / `l` move along, `Enter` presses one, `j` goes back to the list.

## Keys in menus

In any menu, also a right-click menu that opens while you write: `j` / `k` move, `l` opens a sub-menu, `h` goes back, `Enter` uses the item, `Escape` closes it. In a side bar, `Escape` on a menu keeps you in the side bar.

To open the right-click menu with the keyboard:

- in a side bar, a pop-up or a plugin page: `m` on the row;
- on a property, in a note or in File properties: `Shift+F10` or the Menu key opens its menu (type, copy, remove);
- while you write: `Shift+F10` or the Menu key. This is a key of Obsidian itself. It opens the same menu as a right-click at the cursor. When spell check marks a word, that menu is where Obsidian shows the fixes.

### Escape

- In a side bar, `Escape` takes you back to your note. In the file list, Obsidian's own `Escape` also goes to the note; the plugin then puts your cursor back where it was.
- In a text box (such as the search box), the first `Escape` leaves the box and stays in the pane. The next `Escape` goes back.
- An `Escape` that closes a menu, a modal or a pop-up list only closes it.
- In a note editor inside a side bar, `Escape` is left alone, so Vim mode keeps it.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| Escape goes back | On | `Escape` in a side bar takes you back to your note. |
| Vim keys | On | The keys in the table above. Turn off to keep only the commands. |
| Vim keys in Settings, pop-ups and plugin pages | On | The keys in Settings, in pop-up windows and in pages that plugins make. |
| Keep the cursor in the middle | Off | When a key moves the cursor, the list scrolls smoothly so the row stays in the middle of the pane, like Vim's `scrolloff`. Works in the file list, the outline, plugin side lists, Settings and pop-ups. Not in panes that move with their own arrow keys (such as Notebook Navigator). |
| Keep the writing line in the middle | Off | In the note you write in: as you type or move with the keyboard, the note scrolls so your line stays in the middle of the screen, like a typewriter. A mouse click leaves the page where it is. |
| Remember my place in each note | On | When you open a note again, the cursor is where you left it, not at the top. Obsidian puts it at the top when another note was open in the same tab. Your places are kept until you close Obsidian. A link to a heading still goes to that heading. |
| Search boxes take the cursor | Off | Off: when Settings or a tab opens, the cursor goes to the list. On: Obsidian puts it in the search box. |
| Go through panes side by side | On | With two or more panes side by side, the two toggle keys go one pane left or right, then into the side bar. Off: they go straight into the side bar. The **Focus side bar** commands always go straight. |
| Close the side bar on return | Off | If the side bar was closed before you jumped in, close it again when you go back. |
| Flash the pane when you jump in | On | A short flash shows which pane has the keyboard, and its tab lights up, when you jump in, switch tabs or click a side bar tab. It fades at once and does not stay. |
| Highlight colour | Obsidian purple | The colour of the flash and of the ring on the row you are on: Obsidian purple, your theme's accent colour, or any colour you pick. |
| Show what's new after an update | On | Open the list of changes once after each update. |
| Explain skipped keys | Off | When a key in a side bar does nothing, a short note tells you why. For bug reports. |

## For plugin authors

Your plugin does not need to do anything. Settings rows (`.setting-item`), buttons, links, form controls and your pages in the main area already work. A pane that handles its own arrow keys gets the Vim keys through them. To make a custom view work better, add these attributes to your HTML:

| Attribute | Put it on | What it does |
| --- | --- | --- |
| `data-sidebar-jump` | A box in your view | The Vim keys work only in that box. |
| `data-sidebar-jump-grid` | A grid or a strip of rows | `h` `j` `k` `l` move left, down, up and right, as it looks on screen. |
| `data-sidebar-jump-tab` | Each tab button | `H` / `L` click the previous or next tab. Mark the current one with `aria-current`. |
| `data-sidebar-jump-back` | A back button | `q` clicks it. In Settings, `Escape` clicks it too, instead of closing Settings. |
| `data-sidebar-jump-step` | A row of equal choices, with `data-sidebar-jump-row` | `Enter` goes to the first choice and picks nothing. `l` / `h` move, the next `Enter` picks. |
| `data-sidebar-jump-row` | One row | `j` / `k` stop on the row as one item. Buttons inside it are not stops of their own. `Enter` uses its first control, or clicks the row. |
| `data-sidebar-jump-label="Name"` | A row | The name `f` + a letter looks at. |
| `data-sidebar-jump-group` | A row | `{` / `}` stop on it, like a heading. |
| `data-sidebar-jump-group-box` | A box of rows | Each box is one group for `{` / `}`. |
| `data-sidebar-jump-open` | A row, or the one element on a row that opens it | `Enter` clicks it. Without it, `Enter` uses the row's first button. A button picked with `l` still wins. |
| `aria-expanded="true"` / `"false"` | A row that folds, such as a group heading | `l` opens it, `h` closes it, `zo` `zc` `za` `zR` `zM` work. `h` on a row inside a `data-sidebar-jump-group-box` goes up to that group's row. The click goes to the row, or to a `data-sidebar-jump-fold` element inside it. |
| `data-sidebar-jump-scroll` | The part that scrolls | `Ctrl+d` / `Ctrl+u` and text between rows scroll it, and going back puts its scroll back. |
| `data-sidebar-jump-current` | The row your view marks as current (the open item, the running timer) | The keys start there. `aria-current` on a `data-sidebar-jump-row` counts too. |
| `data-sidebar-jump-ignore` | Any element | The plugin skips it and lets its keys alone. Use it for a canvas, a game or an editor. |
| `data-sidebar-jump-box` | A box with its own keys, such as a grid | `j` and `k` stop on the whole box once. Going in puts the cursor on its item with `aria-selected="true"`, else its first button. Inside it, the plugin lets its keys alone. |
| `data-sidebar-jump-own-keys` | Your view's container, or any part of it | The keys your view handles itself. The plugin lets them pass, in a side pane, a page in the main area or a pop-up. See below. |

### Keys your view keeps: `data-sidebar-jump-own-keys`

Put it on the focused element or any element around it (most simply your view's `containerEl`):

- `data-sidebar-jump-own-keys="digits"`: the number keys `0` to `9` go to your view, not to a count such as `3j`. For grades (`1` / `2`) or faces (`1` to `5`).
- A list, separated by spaces: `data-sidebar-jump-own-keys="digits j k Enter"`. Key names are as in `KeyboardEvent.key` (`G` is Shift+g). Add a key with Ctrl as `ctrl+d`.
- Empty, `data-sidebar-jump-own-keys=""`: every plain key goes to your view, and the plugin draws no ring in it. `H` / `L` (next and previous tab), `:` and `Escape` still work, and so do keys with Ctrl, unless you list them.

The plugin never calls `preventDefault` on a key it lets pass. The older `data-sidebar-jump-keys="digits"` still works and means the same as `"digits"`.

A side pane or page with any `data-sidebar-jump-row` uses these rows first. Without them the plugin uses `role="listitem"`, `role="treeitem"` and `role="row"` rows, Obsidian's `.tree-item-self` rows, and then the buttons and links. All of this is plain markup: no events, nothing to load. Clips, Reel, Spaced Writing, Hours and Excalidraw Hotkeys use it.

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
