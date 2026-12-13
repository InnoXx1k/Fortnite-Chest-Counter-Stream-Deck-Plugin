# Changelog

## 1.6.4
- New **Remove Chest** key: a tap takes one chest off the current game, for a +1 pressed by mistake. It shows the game's count and only alerts on an empty game. With the desktop app running, the chest comes off in the app.
- Fix: with the desktop app running (1.6.4 or later), the **Game Tag** key now shows the app's tag and a press switches to the next one. Before, it only showed an alert.
- Fix: the stats page opened with the Stats key while the desktop app runs shows the **Leaderboard** again, with a way back to the stats.

## 1.6.3
- The stats page sits in the middle of the window next to the left menu, instead of hugging the left edge on wide screens.

## 1.6.2
- Fix: with the desktop app running, the stats page (Stats key or browser) is now in the app's look too. Before, it showed the old design because the app served the page and only styled its own window.
- Fix: the Leaderboard and Settings menu items no longer show on pages where they don't work.
- New ⚙ button on every game in History: game settings with the game tag (moved here from the 🎁 treasures window) and the season. If a game landed in the wrong season, pick the right one and the season comparison counts it there.
- Fix: in the desktop app, chests added or removed with a hotkey or a Stream Deck key now play the add / remove sound. A browser tab still plays sounds only after your first click on the page (browser rule).
- The friends leaderboard links to the privacy policy. PRIVACY.md now has the GDPR details for the leaderboards (controller, legal basis, Google as processor, retention, your rights, complaints) and LEGAL.md has the disclaimer from Epic's Fan Content Policy.

## 1.6.1
Everything the desktop app has that fits a Stream Deck plugin:
- **Game tags**: Solo, Duo, Trio, Squad and your own. Every saved game carries the tag you picked; History shows it, filters by it and lets you change it. New **Game Tag** key: shows the tag, a tap picks the next one.
- New **Game Timer** key: how long the current game runs and your chests per minute.
- **New look** for the stats page (the app's Mica design, a menu on the left), plus Graphite, Black, Midnight blue and Light themes and seven accent colours.
- **Own sounds**: replace any built-in sound with your own file.
- **Day summary to Discord** in one click through your own webhook.
- **Daily backups** to a folder (on by default, the newest 30 kept).
- **Friends' leaderboard**: groups with a join code, shared with the desktop app's groups. Opt-in, only your nickname and totals are shared.
- All of these are on the new **Settings** tab of the stats page. They are kept in `%APPDATA%\Fortnite Chest Counter Plugin`.

## 1.6.0
- **Works together with the Fortnite Chest Counter desktop app.** When both run, the app keeps the data: the keys count straight into the app and show the app's numbers, the stats page and OBS overlay stay on the usual address (served by the app), and keyboard hotkeys are read only once (by the app), so nothing counts twice. When the app closes, the plugin takes over again with the same data. Chests counted with only the plugin running are handed to the app the next time it starts; if both sides changed, the app asks which data to keep and saves the other one as a backup.
- Only 127.0.0.1 is used for this; nothing leaves the computer.
- New treasure drop sounds (Pixabay, see LEGAL.md): one for pickaxe / back bling, vehicle and gold outfit, one for the small treasures, a victory bell fanfare for the token.
- Excel export (games, days and treasures in one .xlsx) on the Export & backup tab.
- Game notes and own seasons on the stats page.

## 1.5.1.1
- Renamed to **Fortnite Chest Counter** (manifest, category, stats page, overlay, day summary and Wrapped cards). The manifest keeps only a short description.

## 1.5.1
- Global keyboard hotkeys no longer use a hidden PowerShell process. The plugin asks Windows directly for the key state (user32.dll `GetAsyncKeyState`) through the Koffi library (MIT, https://koffi.dev). Its prebuilt module for Windows x64 and ARM64 goes in `bin/koffi`; `node tools/fetch-koffi.mjs` downloads it.
- Windows only (macOS removed from the manifest).
- A treasure logged before the first chest of a game now belongs to the current game and is deleted together with that game. Old treasures without a game are shown on the Treasures tab and can be deleted with one button.
- "Any treasure" odds are computed like in the game: categories you have completed no longer count (all pickaxes, jam tracks and loading screens found = 1 in 123).
- The 14-day chart shows at most 3 drop marks per day and the rest as +N.
- The mouse wheel no longer changes the number in an odds field by accident.
- Each streamer creates their own Twitch Client ID (the guide is on the page). The plugin ships without one.

## 1.5.0
- The whole plugin is available in English and Czech: stats page with all tabs, Wrapped cards, day summary, OBS overlay, keys, key settings (Property Inspector), Twitch guide and chat messages, celebrations, achievements, quests and CSV export.
- A CZ / EN switch is in the stats page header and at the bottom of the Chest Counter and Treasure Drop key settings. The choice is saved in the plugin and applies everywhere at once (the page and overlay switch by themselves).
- Default language: Stream Deck has no Czech, so the plugin follows the computer's language (Czech or Slovak = CZ, anything else = EN).
- The overlay can still be fixed to one language with `?lang=en` or `?lang=cs`; otherwise it follows the plugin setting.
- Twitch chat language can be "Same as the plugin" (default) or a fixed choice.
- Action names in the Stream Deck list stay in English, because Stream Deck does not support Czech as an app language.

## 1.4.1
- Personal records: best game, best day, best week (Monday to Sunday), most treasures in one game and fastest game (chests per minute, games of at least 5 minutes and 5 chests).
- Every record you beat is celebrated on the keys, on the stats page, in the OBS overlay and (if enabled) in Twitch chat. Several records at once are shown one after another. Day and week records are celebrated once per day / week, game and treasure records once per game. Small records are not celebrated (game and day from 5 chests, week from 10, treasures from 2, pace after 3 games).
- The Milestones & records card shows all five records with value, date and the record they beat. Everything is computed from current data, so deleting or editing a game recalculates records right away.
- Overlay: `?test=record-day`, `record-week`, `record-loot` and `record-pace` preview the new celebrations.

## 1.4.0.4
- New Milestones & records card on the Overview: milestones reached with their date, the next milestone with a progress bar and chests to go, and the three best games. Computed from current data, so deleting a game updates it right away.
- Fixed: when deleting or editing a game (or restoring a backup) drops the total below a milestone, that milestone is celebrated again when you pass it. Before, it was not celebrated again until the plugin restarted.

## 1.4.0.3
- The Twitch guide is one step-by-step walkthrough: create the app on dev.twitch.tv, paste the Client ID, connect with a code, choose features. Viewer commands and troubleshooting come after that.

## 1.4.0.2
- An expandable guide under the Connect Twitch button: connecting with a code, viewer commands, what to do when the chat window has no input box, and how to get a Client ID (dev.twitch.tv, Category Chat Bot, Client Type Public, Redirect http://localhost).
- Chat message language can be chosen (English / Czech).

## 1.4.0.1
- Fixed: Wrapped stayed empty when the page was opened before the first chest was logged (the period picker got stuck on "Custom range" with no data). It now switches to the current month after the first chest.
- Fixed: Wrapped in Preview mode shows random data, and periods and custom ranges can be switched there.

## 1.4.0
- Chest Wrapped: a summary of a month, a whole year or a custom range (for example a season) in 8 cards in the style of a yearly music recap. Chests, best day and game, treasures, luck, play style and hunter personality. Cards can be saved as images (1080×1350) or copied.
- Twitch chat (optional, off by default): sign-in with a code at twitch.tv/activate, a `!chests` command for viewers, announcements for drops, records and milestones, and a guessing game (`!tip N`) on how many chests until the gizmo drops. The plugin only gets the `chat:read` and `chat:edit` permissions; the sign-in stays on the computer and is never in a backup.
- The Chest Counter key changes its look with your level: wooden chest (levels 1–4), gold (5–9) and diamond (10+).

## 1.3.3.1
- New icons in the Stream Deck action list (category, Chest Counter, Treasure Drop, Chest Stats): solid white icons on a transparent background, following Elgato's guidelines. Source SVGs are in `tools/icons`.

## 1.3.3
- The token has a pirate sound: ship's bell, two booming cannon shots, a fast accordion shanty with drum and tambourine, a rain of gold coins and a big finale with another cannon and bells.
- Vehicle: a realistic engine (idle, short throttle, a proper rev) and a two-tone sports horn.
- All sound effects are levelled to the same loudness (`tools/level-sounds.mjs` measures and sets them).
- A volume slider next to the 🔊 Sounds button (remembers its setting). In the OBS overlay: `&volume=0` to `100`.
- Sounds live in one shared `/sound.js` file for the page and the overlay.

## 1.3.2
- The three rarest treasures have their own big sounds by rarity: vehicle (engine, horn, riff), gold outfit (royal fanfare with timpani), token (jackpot: build-up, bass drop, coin rain, epic chords). Other treasures sound as before. Works on the page and in the overlay with `&sound=1`.

## 1.3.1
- The Treasure Drop key shows the per-chest odds at the top (for example 1:127). When you change the odds on the Treasures page, the key updates right away.

## 1.3.0
- New "Treasure Drop" key: a tap logs the chosen treasure (gizmo, token, gold outfit…) to the current game, a hold takes it back. The key shows the count (×12, 3 / 5, DROPPED / NOT YET).
- Records and milestones: "New game record!" (once per game, from 5 chests) and milestones at 50, 100, 250 and then every 500 chests. Shown on the keys, on the page and in the OBS overlay (preview: `/overlay?test=record` or `test=milestone`).
- Sounds on the page: a short one on +1, a chord on a drop, an epic one on a rare drop and the token, a fanfare on records and milestones. 🔊 switch in the header. In the overlay optionally with `&sound=1`.
- Day summary: a card on the Overview; pick a day and save or copy it as a PNG image.
- Luck comparison: the Bad luck & good luck card says "you are X % luckier / less lucky than average".

## 1.2.5
- 14-day chart: rare drops have a soft round glow instead of a square.

## 1.2.4
- 14-day chart: bars and dates stay aligned even on a day with a rare drop.
- Bad luck & good luck: an estimate of when the next treasure will drop ("≈ in 43 chests", around chest #X, 90 % by #Y).
- Game history: every treasure shows its name, not just its icon (for example "🔺 Gizmo ×2").

## 1.2.3
- Quests have their own SVG icons by type (chests, games, game record, days, treasures): daily gold, weekly purple, completed green.
- Achievements have rarities: Common, Rare, Epic, Legendary (by difficulty), with colored frames, a summary at the top and sorting from common to legendary.
- 👁 Preview button: the page shows random sample data (`/api/demo`). Real data does not change, and adding and removing is locked until preview is turned off.

## 1.2.2
- Game history shows how long each game lasted (from the first chest until it was saved).
- Drop celebration right on the stats page: confetti in the treasure's color, fireworks for rare ones, and for the token the whole page shakes and fireworks run. Preview: `/?test=shop`.
- The token has the biggest animation in the OBS overlay: JACKPOT, flash, shake, coin rain, double rays and fireworks the whole time (12 s).

## 1.2.1
- The Bad luck & good luck card makes it clear that 50 % / 90 % is an estimate (for example "50 % chance within 43 chests, 90 % within 142"), not stuck progress.
- With no chests yet, the card shows an empty state instead of "62 under average".

## 1.2.0
- OBS overlay: `http://127.0.0.1:28999/overlay` (transparent background; options `?lang=en&scale=1.5&pos=br&only=game`, `&test=gold` shows a celebration). The address and a guide are on the dashboard in History.
- Bad luck & good luck: how many chests you are over / under the average without a treasure, and the longest run without a treasure (in total and per category).
- Drop estimate: on average every N chests, with a 50 % / 90 % chance within X / Y chests.
- Pace: chests per minute now and on average, chests per game, average game length (measured from the first chest until the game is saved).
- Export and backup: JSON backup (with restore), games and treasures to CSV for Excel.
- Drop celebration: an animation on the Stream Deck key (longer for rare drops) and in the overlay.

## 1.1.9
- Map Cleared = 25 chests in one game (10 = Loot Machine, 15 = No Mercy), new achievement Nothing Left for 40 chests in one game.
- Marathoner = 100 chests in a day, All-Day Hunt = 200 chests in a day.

## 1.1.8
- The Rewards tab is renamed to Achievements.
- 28 achievements instead of 8: chests (up to 5,000), saved games, best game, chests per day, days played, treasures, gizmos, rare catch and full collection. Each shows its progress (for example 12 / 15).
- "Next achievement" on the Overview shows the one you are closest to.
- 15 quests instead of 7 (8 daily, 7 weekly), now including treasure quests.

## 1.1.7
- The token (Pirate Shop Access) shows only Dropped / Not yet and can be logged only once.
- Limits from the in-game page: gold outfit, vehicle, pickaxe/backpack, Jam Track and loading screen max. 5, gizmo unlimited. At the limit the + button is greyed out.
- Bigger colored tags on games, dots in the chart and a legend.
- Rare drops (gold outfit, token, vehicle) glow, pulse and show their name; in the chart they appear as a big icon.
- BETA label next to the dashboard title.

## 1.1.6
- Overview: a "💾 Save game" button next to +1 / −1 saves the current game (same as holding +1).

## 1.1.5
- Every treasure type has its own color and icon (legend under the chart).
- 14-day chart: colored dots under each day for what dropped that day (hover shows the list).
- Game list: colored tags with what dropped in the game, or "no treasure".

## 1.1.4
- XP, levels, achievements, completed quests and the reward list are always computed from current chests and games. Deleting a game, editing its count or −1 takes them away again (before, they stayed).
- Quests are also computed back for past days and weeks (from saved days and games).
- Fixed: game quests counted games from the start of the period but without an end.

## 1.1.3
- Every saved game has a 🎁 button that opens a window with the treasures that dropped in that game (+/−).
- A treasure logged during a game (+ Found on the Treasures tab) is added to that game when it is saved (hold +1).
- Deleting a game also deletes the treasures logged to it.

## 1.1.2
- The Overview also shows the last 14 days and the last 5 games.
- A saved game's chest count can be typed straight into the field and confirmed with Enter (Esc restores it); +/− stays.

## 1.1.1
- Default odds from the in-game treasure page (pickaxe/backpack 1:568, Jam Track 1:391, loading screen 1:272, any treasure 1:62); the "Any treasure" row has its own odds field.
- History: +/− chest for each saved game (also changes the total and that game's day) and deleting a whole game with its chests (double-click the bin).

## 1.1
- Treasures: log rare drops from chests (gold outfit, Pirate Shop Access token, vehicle, pickaxe/backpack, Jam Track, loading screen, gizmo) with odds from the in-game page (editable), chests since the drop and the chance it should have dropped already. Token = Pirate Shop Access, 14 days of free item shop.
- Quests: 4 daily and 3 weekly, completed automatically from counted chests and saved games, giving XP.
- Rewards: achievements and quests give XP and levels, with a log of rewards earned.
- A chest alone never gives the token.
