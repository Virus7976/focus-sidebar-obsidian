# What's new

## 1.11.1 (1 Jan 2027)

- In any side pane, `k` from the first row goes up to the pane's own buttons at the top, also in plugin panes that move with their own arrow keys (such as the Start, Switch and Review buttons in Hours Today). `h` / `l` move along them past greyed ones, `Enter` presses one, `j` goes back to the list.
- A menu pick that takes you into a note (such as Open, or Insert a heading) keeps you in the note. 1.11.0 pulled the keyboard back to the row the menu came from.
- `Escape` from a menu goes back to the row you opened it from, not to the top of the pane. This also works when the view draws its rows anew as the menu closes.
- The Menu key opens one menu, not two, also in plugin views that open their own menu on a right-click.
- In the command palette, the quick switcher and other pick lists, the first `Escape` moves the keyboard to the list and the picked row gets the ring, so you can see where `j`, `k` and `Enter` act. `gi` goes back to the text box. A list with nothing in it closes on the first `Escape`.
- What's new opens only after an update, and waits until no other window (such as another plugin's welcome) is open.
- `H` and `L` go through every tab of the side bar, also into a second group of tabs below the first. Before, only `gp` reached it.
- In a notice whose buttons wrap onto two lines (such as Hours' reminder with Start, Switch, Not now and Turn off), `h` / `l` and `j` / `k` reach every button in reading order. Before, one or two could not be reached.
- In File properties and a note's properties, one `Escape` leaves a property's name, value or tags box: a tags box goes to its last tag, so `h` and `l` reach the tags, and any other box goes to the property's row. `Escape` on a tag goes to the row. Before, `Escape` only closed the suggestions and the tags could not be reached by keys.
- `l` on a button or a plugin's row no longer presses it. `Enter` does that. `l` still opens a note in the file list.
- **Jump to a pane** now also lists **Folder in the file list**, and **Pop-up** while a notice with buttons or a box in the corner shows. **Use suggested keys** now also gives **Jump to the pop-up** `Alt+Shift+O`.
- Fewer commands. These are gone, and here is how to reach each now:
  - Jump to the tab bar, Jump to the ribbon, Jump to the status bar: **Jump to a pane** (or `gp` in a side bar), then Tab bar, Ribbon or Status bar.
  - Jump to a folder in the file list: **Jump to a pane**, then Folder in the file list, or `gf` in a side bar.
  - Move tab left and Move tab right: on the tab bar, `<` and `>`.
  - Toggle: keep the cursor in the middle, and Toggle: keep the writing line in the middle: the switches of the same name in Settings, Sidebar Jump.
  A hotkey you gave one of these does nothing now.
- Plugin authors: new `data-sidebar-jump-own-keys`. A view lists the keys it handles itself (`digits` for grades and faces, or any keys), or leaves it empty to keep every plain key. It works in side panes, pages and pop-ups. See the README.

## 1.11.0 (31 Dec 2026)

- **Jump to the pop-up**: the keyboard into the box in the corner, a notice with buttons (such as Undo) or a link preview. `Escape` goes back It also reaches boxes inside the open view, such as Excalidraw Hotkeys' practice card.
- **Jump to the tab bar**, **Jump to the ribbon** and **Jump to the status bar**, also in **Jump to a pane**. On the tab bar: `h` / `l` move, `Enter` goes into the tab, `m` its menu, `x` closes it, `<` / `>` move it. New commands **Move tab left** and **Move tab right**.
- `K` in a side bar previews the row's note; `K` again goes into the preview. In a note: **Preview the link under the cursor**.
- `gm` opens a pane's own menu, such as the options of Outgoing links, which had no key before.
- `k` from the first row goes up to the pane's buttons (Sort, Collapse all, Search options), in the file list, bookmarks, search and backlinks.
- Canvas: `h` `j` `k` `l` pick cards, `Enter` types in one, `m` opens its menu, `Escape` lets go.
- Bases: rows and cards move with the keys, `k` goes up to the toolbar, `Enter` opens the note, `m` its menu.
- The graph's settings panel is reachable with `j`.
- The Menu key on a property opens its menu. The Menu key and `Shift+F10` now open one menu, not two.
- `Escape` from a menu puts you back on the row or button it came from, and does nothing else (a plugin page no longer jumps to the last note).
- `r` (rename) works again, and after `Enter` or `Escape` you stay on the row.
- A dropdown or switch in a side pane no longer stops `j` and `k`.
- Settings open with the keyboard on the open tab. A sub-page (such as Keys) lands on its first setting, and a plugin's sub-page can go back with `Escape`.
- In a pick list, buttons above the list (a plugin's filter chips) are reachable with `k`.
- Plain buttons below a list (Load more) are stops, and get the keyboard.
- A pane with some marked rows (`data-sidebar-jump-row`) also stops on its other rows.

## 1.10.0 (24 Dec 2026)

- **Jump to a pane** now also lists plugin pages open in a tab, such as the Reel library or Hours review, and the Clips, Reel, Spaced Writing and Hours views that are not open yet. Picking one that is not open opens it.
- From a page you jumped to that way, `Escape` goes back to where you were.
- Going back to a drawing, a PDF, a canvas, a base or a plugin page puts you back on the row you were on, scrolled as it was. Before, only notes kept their place.
- Going back no longer puts an old cursor place into a different note that opened in the same tab.
- In Clips, Reel, Spaced Writing, Hours and Excalidraw Hotkeys: `Enter` opens the row you are on (before, it could press the row's first button), `h` and `l` fold and unfold groups, `h` goes up to a row's group, and the keys start on the item the page marks as current.
- The graph's settings panel works with the keys: `j` and `k` move through its rows and switches, `Enter` uses them.
- Plugin authors: new `data-sidebar-jump-open`, `data-sidebar-jump-scroll` and `data-sidebar-jump-current`, and `aria-expanded` for rows that fold. See the README.

## 1.9.0 (24 Dec 2026)

- **Jump to a side bar pane**: type part of a pane's name, such as Clips, Reel, Spaced Writing or Outline, and the keyboard goes there. `Escape` goes back to your note as always. In a side bar: `gp`.
- **Jump to a folder in the file list**: type part of a folder's name. The folder opens in the file list with the keyboard on it. The folders the Obsi phone apps write to come first. In a side bar: `gf`.
- **Jump to this note in the file list**: the open note, marked in the file list, with its folders opened.
- Give each of them a hotkey in **Settings → Hotkeys**. **Settings → Sidebar Jump → Keys** now lists them with the key they have.
- The pane list says which side bar each pane is in, and which one you see there now. The folder list says how many files and folders are inside, not a bare number. Both show the keys at the bottom, like the quick switcher.
- If the file list is closed, jumping to a folder or a note opens it for you.
- The two toggle commands have plain names: **Left side bar and back** and **Right side bar and back**. Your hotkeys stay.
- What's new after an update shows only what changed since your last version. **Show every version** shows the rest.
- A side bar with no tabs now says how to open one.
- **Recent picks first**: the pane and folder lists put the ones you picked last at the top, so `Enter` on an empty box goes back there. A renamed folder keeps its place. Turn it off, or clear the list (with Undo), in **Settings → Sidebar Jump**.
- When nothing matches what you type, the pane and folder lists say what to try. With no folders in the vault, the folder jump says so.

## 1.8.6 (22 Dec 2026)

- With panes side by side, such as a note and Clips, `Alt + Shift + L` and `Alt + Shift + H` now go one pane right or left, and then into the side bar. Before, they jumped over the pane next to you. To go straight into the side bar as before, turn off **Go through panes side by side** in the settings, or use the **Focus left side bar** and **Focus right side bar** commands.

## 1.8.5 (22 Dec 2026)

- Fixed: the cursor jumped to the top of the note while you typed, or while you were in another tab. This came when a plugin, Sync or another program changed the note in two places at once, such as a date in the properties and a row in a table. Obsidian then moved your cursor to the first change. Now the cursor stays on its line.

## 1.8.4 (22 Dec 2026)

- When you open a note again, the cursor is where you left it. Before, Obsidian put it at the top of the note when another note was open in the same tab, or when you had closed the tab. A link to a heading still goes to that heading. To turn this off: **Remember my place in each note** in the settings.
- When you click a tab, or when another plugin changed the note in the meantime (a "last edited" date, for example), the note now also keeps its place.

## 1.8.3 (22 Dec 2026)

- Fixed: after you turned the plugin on or updated it from the Settings window, the Vim keys did not work in pop-ups until you restarted Obsidian. In new versions of Obsidian, Settings is a window of its own, and the plugin listened there and not in the main window.
- The keys now also work in pop-ups that open in a pop-out window.
- The ring now always shows in your highlight colour, also in plugins with a focus ring of their own, such as Hours.

## 1.8.2 (21 Dec 2026)

- `Tab` in a pop-up now goes round inside the pop-up. Before, `Tab` after the last button sent the keyboard out of the pop-up, and the keys stopped working.
- In a pick list with no `Tab` of its own, such as **Start what?** in Hours, `Tab` now leaves the text box. Then `j`, `k`, `gg`, `G` and `Enter` work, as in the command palette.

## 1.8.1 (21 Dec 2026)

- In a small pop-up with only one line of buttons, such as **Never mind** and **Create** in Calendar Plus, `j` and `k` now move between the buttons too, as `l` and `h` do.
- When `Tab` moves the keyboard to another button, the ring moves with it. Before, the ring could stay on one button while `Enter` used another.

## 1.8.0 (19 Dec 2026)

- `f` + a letter, `;` and `,` now find the right button in a line of buttons, such as the chips in Clips' Filter pop-up. Before, they could land on the button under your cursor or not move at all.
- A half-typed `f`, `t` or `g` no longer follows you to another place. Press `f` in the file list, then open Settings: the next key works as normal there.
- **Keep the writing line in the middle** is safer:
  - It works the same in pop-out windows. The command and the setting change every window at once.
  - It moves the page only for your own typing and keyboard moves. A change from Sync, another pane or another plugin leaves the page where you scrolled it.
  - It waits while you type with an input method (Chinese, Japanese, Korean), so the scroll never breaks a character.
  - The extra room under the last line is only in note tabs. Canvas cards, hover previews and embedded notes stay as they were.
- The key list (`?`) shows the keys for a line of buttons.

## 1.7.5 (13 Dec 2026)

- Safer: when your line is far off screen, the fix from 1.7.2 no longer touches the cursor at all.

## 1.7.4 (13 Dec 2026)

- Fixed: in the right side bar, the hint for `f`, `g` and other keys that wait for a second key was hidden behind Obsidian's status bar. It now shows above it.

## 1.7.3 (13 Dec 2026)

- Fixed: a note could still jump to its top when it got the keyboard back by another path, such as after `Alt+Tab` or a button in a side bar. Now, when a note gets the keyboard back without a click, its cursor and scroll stay where you left them.

## 1.7.2 (13 Dec 2026)

- Fixed: after you went back to your note, the next key could move the cursor to the top of the note. This came after a click in the side bar, such as on **Right** in Spaced Writing. Going back now always puts you at your place.

## 1.7.1 (13 Dec 2026)

- Fixed: in a row of buttons at the top of a plugin pane (such as Spaced Writing), `Enter` clicked the first button, not the one you moved to with `l` or `h`. Now `Enter` uses the button you are on.

## 1.7.0 (11 Dec 2026)

- New: **Keep the writing line in the middle**. In the note you write in, the line you are on stays in the middle of the screen as you type or move, like a typewriter. Turn it on in Settings, next to **Keep the cursor in the middle**, or give the command **Toggle: keep the writing line in the middle** a hotkey. The command works only while you are in a note you edit.

## 1.6.7 (11 Dec 2026)

- Fixed: in a plugin pane such as Clips, after you went up to the top buttons with `k`, `j` could get stuck. The keyboard stayed on the button.
- The row of buttons at the top of a plugin pane is now one line, as in pop-ups. `j` and `k` pass it in one step. `h` and `l` move along it.

## 1.6.6 (11 Dec 2026)

- Buttons side by side on one line, such as the chips in Clips' Filter pop-up, now count as one line. `j` and `k` go to the line below or above, and keep your place across. `h` and `l` move along the line.
- In a plugin list with cards you can focus, such as Clips in the side bar, the mark now shows on each card, and the card gets the keyboard too. Before, the mark was hidden on cards and only showed on the headings.

## 1.6.5 (10 Dec 2026)

- `gg` and `G` go to the first and last row of a pane, not to the icon buttons at its top. A count (`5G`) and `{` / `}` count rows only too. `k` from the first row still goes up to the buttons.
- `zM` and `zR` fold and unfold every group in a plugin list built like Obsidian's Search, such as Clips. `}` jumps over a whole group to the next one.

## 1.6.4 (10 Dec 2026)

- Fixed: after you used a side bar, the keys could stay there. In a page such as Reel, clicking back or jumping back did nothing for `j` and `k`, because they still moved in the side bar. Now the keys follow you to the page.

## 1.6.3 (10 Dec 2026)

- In a plugin list built like Obsidian's Search (groups with matches under them, such as Clips), `l` and `h` move along the buttons of a match, and `Enter` uses the button you are on. `h` on the match itself goes up to its group, as before.

## 1.6.2 (10 Dec 2026)

- In a plugin's side bar pane, `j` and `k` skip the row of icon buttons at the top, as they do in the file list. They move only through the list.

## 1.6.1 (10 Dec 2026)

- In a side bar list of cards with buttons on them, such as Clips: `j` and `k` move from card to card, and `l` and `h` move right and left along the buttons of a card. `Enter` uses the button you are on.

## 1.6.0 (10 Dec 2026)

- In a grid, such as a wall of movie posters, `h` `j` `k` `l` now move left, down, up and right, as you see it.
- In a plugin page with tabs, `H` and `L` switch tabs. Where there is a back button, `q` presses it.
- Reel 0.9.71 uses all of this. Other plugins can too: see **For plugin authors** in the README.

## 1.5.5 (10 Dec 2026)

- In a pick list with a text box, such as the command palette, `Tab` now leaves the text box, as `Escape` does. Then `j` and `k` move. In the quick switcher, `Tab` still fills in a name first.

## 1.5.4 (9 Dec 2026)

- `f` + a letter now also finds a word inside a name, as Vim finds a letter inside a line. A word starts after a space, `_`, `-`, a dot or a date. So `f s` finds `2026-12-08_school_heart`, and `;` goes on to the next one.
- New keys from Vim and Vimium: `''` goes back to the row before the last jump (press it again to go forward), `yy` copies the row's path or name, and `:` opens the command palette.
- Fixed: far down a long file list, the files of an open folder at the top were skipped by `j`, `k`, `f` and `gg`. The file list draws only the rows near the screen, and the plugin took a folder that was not drawn for a closed one.

## 1.5.3 (9 Dec 2026)

- In a pick list with a text box, such as the command palette, the quick switcher or a plugin's list of choices, `Escape` now leaves the text box. Then `j` and `k` move, `gg` and `G` go to the top and the end, and `Enter` picks. `i` or `/` goes back to the box. The next `Escape` closes the list.

## 1.5.2 (9 Dec 2026)

- A pop-up can now mark a box with its own keys, such as a grid of emoji, with `data-sidebar-jump-box`. `j` and `k` stop on the whole box once, and inside it the box's own keys work. Spaced Writing's emoji picker uses it.

## 1.5.1 (8 Dec 2026)

- In a pick list with a text box, such as a template's list of choices, the command palette or the quick switcher, `Ctrl+J` now moves down and `Ctrl+K` moves up. Plain `j` and `k` still type in the box.

## 1.5.0 (8 Dec 2026)

- New setting: **Keep the cursor in the middle**. When `j`, `k` or another key moves the cursor, the list scrolls smoothly so the row stays in the middle of the pane, not at the bottom edge. A new command, **Toggle: keep the cursor in the middle**, turns it on and off, so you can give it a hotkey.
- In a plugin's side list that draws itself again when you open a row (such as Spaced Writing), the cursor now stays on the same row. Before, it went back to the top.

## 1.4.12 (8 Dec 2026)

- `Enter` on a folder now opens and closes it with no animation too, the same as `h` and `l` in 1.4.11. Before, fast `Enter` presses could leave a folder that looked open but showed no files. `Enter` on a file still opens the file.

## 1.4.11 (8 Dec 2026)

- A folder in the file list could look open but show no files, after you closed it and opened it again. Obsidian's close animation ended late and took the files away. Now `h` and `l` open and close folders with no animation, so this does not happen. `l` on a folder that is already stuck brings its files back, and `j` no longer goes into files you cannot see.

## 1.4.10 (8 Dec 2026)

- In a plugin's side list with text under its rows (such as a check in Spaced Writing), `j` and `k` now scroll the text when the next stop is far away or there is none. So you can read right to the bottom. `G` goes to the very end and `gg` to the top. Obsidian's own lists (files, outline) still move one row at a time.

## 1.4.9 (8 Dec 2026)

- In a plugin's side list (such as Spaced Writing), the buttons at the top (filter, sort, new) are now stops too. Press `k` on the first row to go up to them, and `Enter` to use one. A menu that opens moves with `j` / `k`, and `Enter` picks.

## 1.4.8 (8 Dec 2026)

- In a side list where a row opens to show buttons (such as **Right** and **Wrong** under a word in Spaced Writing), `j` and `k` now stop on those buttons too. `Enter` clicks the one you are on. Before, `j` jumped over them to the next row.

## 1.4.7 (8 Dec 2026)

- With Caps Lock on, `j` comes as `J`, and `h` / `l` switch tabs. Now a short note says that Caps Lock looks on, at most once in 10 seconds.

## 1.4.6 (8 Dec 2026)

- `Enter` on a button in a plugin's side pane (such as **Start** in Spaced Writing) clicks it again. Since 1.3.5, the plugin caught its own `Enter` over and over, and nothing happened.

## 1.4.5 (8 Dec 2026)

- The ring on your row in the file list (and other side lists) no longer disappears while you move. Obsidian shows it only in the active pane, and some plugins make another pane active for a moment. Now the ring stays while you work in the pane, and goes away when you go back to your note.

## 1.4.4 (8 Dec 2026)

- After `Alt+Tab`, Obsidian can mark a note or a drawing as active while the cursor is on the bare page. Now `j` and `k` still go to the side pane you were in last.
- `Escape` back to a drawing (or another plugin view) gives it the keyboard, so its keys work at once, with no click.
- With Excalidraw Hotkeys: update it to 0.9.3 too. Before, it took `J` and `K` for an open drawing in this case.

## 1.4.3 (8 Dec 2026)

- After `Alt+Tab` back to Obsidian, the cursor can be in a side pane while Obsidian marks a note as the active pane. Obsidian then hides the ring, so `j` and `k` moved a ring you could not see. Now the first key makes the side pane active, and the ring shows. `Escape` then goes back to the note you were in.

## 1.4.2 (8 Dec 2026)

- After `Ctrl+Tab` (or a click on a tab) in a side bar, the cursor now goes into the pane. Before, it stayed outside: Notebook Navigator then missed `j` and `k`, and only the buttons at the top moved.
- The Search tab still puts the cursor in its search box, as Obsidian does. Press `Escape` once, then `j` and `k` work.

## 1.4.1 (8 Dec 2026)

- A side bar tab that Obsidian had not loaded yet (it loads tabs only when you first open them) now loads on the first key. Before, `j` and `k` could find no list there.
- In an empty Search tab, `j` no longer takes the cursor out of the pane. It moves to the tab's buttons.
- **Explain skipped keys** now also says what each key did, and in which pane. This helps to find a bug.

## 1.4.0 (8 Dec 2026)

**Alt+Shift+H and Alt+Shift+L move left and right, with your note in the middle.**

- From your note, `Alt+Shift+H` goes into the left side bar and `Alt+Shift+L` into the right one.
- From the left side bar, `Alt+Shift+L` goes back to your note. From the right side bar, `Alt+Shift+H` goes back. Before, it jumped across to the other side bar.
- The same key again in a side bar still goes back, as before.

**You see which tab you are on.**

- When you jump in, switch tabs with `H` / `L`, or click a side bar tab, the tab lights up for a moment in your highlight colour. Its icon also pops, unless your computer is set to show less motion.

## 1.3.6 (8 Dec 2026)

- **Explain skipped keys** no longer shows a note for each letter you type in a text box. Typing there is normal, not a skipped key.

## 1.3.5 (8 Dec 2026)

**j and k work in the side bar, even when another plugin catches them.**

- Some plugins listen to every key on the page and stop the keys they do not use. That blocked `j` and `k` in the file list. Now Sidebar Jump takes the keys of a side bar pane first. Obsidian's own hotkeys still come first, and menus and pop-ups keep their keys.

## 1.3.4 (7 Dec 2026)

**j and k are no longer blocked by a hidden pop-up.**

- Some plugins leave a hidden menu or list of suggestions on the page. The plugin then thought a pop-up was open, and skipped `j` and `k` in the side bar. Now it only counts pop-ups you can see.
- New setting **Explain skipped keys**, at the bottom of the settings. When a key in a side bar does nothing, a short note tells you why. Use it to report a bug. Turn it off again when you are done.

## 1.3.3 (7 Dec 2026)

**Read long pop-ups with j and k.**

- In a pop-up or plugin page that is mostly text (such as this What's new), `j` and `k` scroll the text smoothly. Before, `j` jumped straight to the one button at the end.
- The cursor goes to a link or button only when it comes into view, so you never jump over text.
- `Ctrl+d` / `Ctrl+u` scroll half a page, `Ctrl+f` / `Ctrl+b` a whole page, and `gg` / `G` go to the top and the bottom, all smoothly.

## 1.3.2 (7 Dec 2026)

**gi finds the right search box, and side panes work after a click on their tab.**

- Settings: `gi` goes to the search box of the tab you are in (such as **Search installed plugins** or the Hotkeys filter). A tab with no search box: the top one. `/` always goes to the top search box.
- The first time you open Settings after Obsidian starts, the cursor no longer stays in the search box.
- A click on a side bar tab now flashes the pane, so you see where you are. `j` and `k` then work at once, also in plugin panes such as Clips and Notebook Navigator.

## 1.3.1 (7 Dec 2026)

**Every button on a row, and q closes Settings.**

- A row with more than one button (in Core plugins: options, hotkeys and the on/off switch): `l` moves to the next button and `h` moves back. The button you are on gets a ring. `Enter` uses it. `h` on the first button goes back to the row.
- `Enter` on such a row flips its on/off switch. Before, it clicked the first button.
- A button that opens another tab (a plugin's options) takes you to that tab's first setting. `Ctrl+o` goes back.
- `q` closes Settings, from anywhere in them. `Escape` still works too.
- The same `l` and `h` work in pop-ups and plugin pages.

## 1.3.0 (7 Dec 2026)

**Vim keys in menus, in plugin pages, and in plugin panes with lists of their own.**

- Right-click menus: `j` and `k` move, `l` opens a sub-menu, `h` goes back, `Enter` uses the item. This works in every menu, also one that opens while you write.
- `m` opens the right-click menu of the row you are on. `Shift+F10` and the Menu key do the same.
- Pages that plugins make in the main area (a calendar, a library, a list) now get the Vim keys with no setup. Notes, drawings, the graph and other views with keys of their own are left alone.
- A calendar made of plain boxes, with no buttons, can now be moved through and clicked with `Enter`.
- Plugin panes with arrow keys of their own, such as Notebook Navigator: `j`, `k`, `h`, `l`, `gg`, `G` and `Enter` use them, so you move through the list and not the buttons at the top.
- Settings: a search box no longer takes the cursor when Settings or a tab opens. Press `gi` or `/` to go there. To get the old way back, turn on **Search boxes take the cursor**.
- Settings: `H`, `L`, `Ctrl+o`, `Ctrl+i`, and `Enter` or `l` on a tab now take you into the tab, to its first setting.
- `Escape` in a filter box (such as in Hotkeys) or in a plugin page's search box goes to the list.
- Pop-ups: the close X is no longer a stop. `Escape` closes the pop-up.
- The keys now work in Settings right after you update the plugin, with no need to close Settings first.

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
