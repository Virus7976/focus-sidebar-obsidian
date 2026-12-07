# What's new

## 1.2.0 (7 Dec 2026)

**Move through Settings, plugin settings and pop-ups with the keyboard.**

- In Settings, `j` and `k` now stop on every setting, also in other plugins' settings and on their own buttons.
- `Enter`, `o` or `Space` uses the row: it flips a switch, clicks a button, opens a dropdown, or puts the cursor in a text box. After a switch, you stay on the row.
- `Escape` in a text box or a dropdown goes back to its row. The next `Escape` goes to the tab list.
- `H` and `L` open the tab above or below. `Ctrl+o` goes back to the tab you were on before, like Back in a browser. `Ctrl+i` goes forward again.
- `h` goes back a page (for example from Keys to Sidebar Jump), then to the tab list.
- `gi` goes to the search box of the window you are in. `/` does the same in a side bar.
- Pop-ups: `j`, `k`, `f`, `G`, `Enter` and the other keys work in other plugins' pop-up windows too.
- Side bar panes with no list (only buttons and boxes) now move between their buttons.
- Plugin authors can mark their own views and rows. See **For plugin authors** in the README.

## 1.1.0 (7 Dec 2026)

**Many more Vim keys, and Vim keys in Settings.**

- `f` and a letter jumps to the next row that starts with that letter. `F` goes up. `t` and `T` stop one row short. `;` and `,` do it again. It wraps around at the end.
- `}` and `{` jump to the next and previous folder, open or closed. In the outline, to a heading with sub-headings.
- Counts: `5j`, `3k`, `5G`, `2gt`.
- `Ctrl+d` and `Ctrl+u` move half a page, `Ctrl+f` and `Ctrl+b` a whole page. Only in side bars: in a note they keep their own jobs.
- `zz`, `zt`, `zb` scroll. `zo`, `zc`, `za` fold, `zR` and `zM` unfold and fold all. `-` goes up to the folder. `M` goes to the middle. `gt` and `gT` change tabs. `r` renames in the file list.
- `?` shows every key.
- A small hint shows when a key waits for a second key, like `f` or `g`. `Escape` cancels it first.
- Settings: the same `f`, `;`, `{ }`, counts and page keys. `Escape` in the empty search box goes to the list first, then closes Settings. Turn this off in **Vim keys in Settings**.

## 1.0.3 (7 Dec 2026)

**You see where you are, and Escape always goes back.**

- When you jump in, the file list marks the note you came from, and the outline marks the heading you are in. Before, nothing was marked until you pressed a key.
- `Escape` in the file list now puts your cursor back in the note. Before, Obsidian's own `Escape` went to the note first but left the cursor out of it.
- New setting: **Highlight colour**. Obsidian purple by default, or your theme's accent colour, or any colour you pick. It colours the flash and the ring on your row.

## 1.0.2 (7 Dec 2026)

**Settings look like the other Obsi plugins.**

- Settings now have a Keys page. It shows the suggested keys, Alt+Shift+H for the left side bar and Alt+Shift+L for the right, and the key each one has now. Use suggested keys sets them in one click.
- What's new, in settings, lists the changes in each version. It opens once after an update. You can turn that off.

## 1.0.1 (7 Dec 2026)

**New name: Sidebar Jump.**

- The plugin was Focus Sidebar. Another plugin already has that name, so this one is now Sidebar Jump, with the id `sidebar-jump`. Nothing else changed.

## 1.0.0 (7 Dec 2026)

**Jump into a side bar and back.**

- Commands to move the keyboard into the left or right side bar, and back to the same note, cursor, selection and scroll.
- Vim keys in side bars: `j` `k` `h` `l`, `gg` `G`, `Enter` or `o`, `H` `L` for tabs, `/` for search, `q` to go back. They use Obsidian's own arrow keys where a pane has them.
- `Escape` goes back. In a text box, the first `Escape` leaves the box. An `Escape` that closes a menu only closes it.
- A short flash shows which pane you jumped into.
