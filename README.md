# Fortnite Chest Counter for Stream Deck

![Fortnite Chest Counter for Stream Deck](docs/images/00-thumbnail.jpg)

Count every chest you open with one tap on your Stream Deck, log rare treasure drops, and see your stats on a local dashboard, an OBS overlay, a friends' leaderboard and (optionally) in your Twitch chat.

Project page: <https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin> · Author: [InnoXx1k](https://github.com/InnoXx1k)

No Stream Deck? There is also a standalone Windows app: **[Fortnite Chest Counter desktop app](https://github.com/InnoXx1k/Fortnite-Chest-Counter-App)**.

> Unofficial fan project. Not affiliated with, endorsed, sponsored or approved by Epic Games, Inc. Portions of the materials used are trademarks and/or copyrighted works of Epic Games, Inc. All rights reserved by Epic. This material is not official and is not endorsed by Epic. See [LEGAL.md](LEGAL.md).

**Requirements:** Windows 10 or later, Stream Deck software 7.1 or later. macOS is not supported.

- [Screenshots](#screenshots)
- [Install](#install)
- [The keys](#the-keys)
- [Keyboard hotkeys](#keyboard-hotkeys)
- [Stats page](#stats-page)
- [OBS overlay](#obs-overlay)
- [Settings: tags, look, sounds, Discord, backups](#settings-tags-look-sounds-discord-backups)
- [Friends' leaderboard (optional)](#friends-leaderboard-optional)
- [Twitch (optional)](#twitch-optional)
- [Language (CZ / EN)](#language-cz--en)
- [Backup and restore](#backup-and-restore)
- [Troubleshooting](#troubleshooting)
- [Support](#support)
- [Building from source](#building-from-source)

## Screenshots

| | |
|---|---|
| ![Keys](docs/images/01-keys.jpg) | ![Stats page](docs/images/02-dashboard.jpg) |
| ![Records and milestones](docs/images/03-records.jpg) | ![Treasures](docs/images/04-treasures.jpg) |
| ![Friends' leaderboard](docs/images/05-leaderboard.jpg) | ![History with game tags](docs/images/06-history.jpg) |
| ![Settings](docs/images/07-settings.jpg) | ![Wrapped](docs/images/08-wrapped.jpg) |
| ![OBS overlay and Twitch](docs/images/09-stream.jpg) | |

## Install

1. Install it from the Elgato Marketplace, or download `com.fonko.chestcounter.streamDeckPlugin` from the [Releases](https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin/releases) page and double-click it.
2. Stream Deck opens and installs the plugin. You find its actions in the **Fortnite Chest Counter** category.
3. Drag the keys you want onto your Stream Deck.

All your data stays on your computer. See [PRIVACY.md](PRIVACY.md).

## The keys

### Chest Counter
- **Tap** adds one chest to the current game.
- **Hold** (about 0.7 s) ends and saves the current game.
- The key shows your count. Its look changes with your level: wood, then gold from level 5, then diamond from level 10.
- In the key settings (Property Inspector) you can set keyboard hotkeys for +1 and −1, open the stats page, reset, and switch the language.

### Remove Chest
- **Tap** takes one chest off the current game, for a +1 pressed by mistake.
- The key shows the current game's count. On an empty game it only shows an alert.

### Treasure Drop
- In the key settings, pick which treasure this key logs (for example a pickaxe, jam track or loading screen).
- **Tap** logs a drop. **Hold** undoes the last drop.
- The key shows the drop odds. You can type your own odds in the settings.
- "Any treasure" odds are computed like the game does: categories you have already completed are skipped.

### Chest Stats
- **Tap** opens the stats page in your browser.

### Game Tag
- Shows the tag the next saved game gets (Solo, Duo, Trio, Squad or your own).
- **Tap** picks the next tag. Edit the tags on the stats page under **Settings**. While the desktop app runs, the key shows and switches the app's tag.

### Game Timer
- Shows how long the current game runs (from its first chest) and your chests per minute.

## Keyboard hotkeys

You can count chests without touching the Stream Deck, for example while playing.

1. Select the Chest Counter key and open its settings.
2. Click the hotkey field for **+1** (or **−1**) and press the key combination you want, for example `F8` or `Ctrl+Shift+F8`.
3. The hotkey works in every app, including Fortnite. The status line in the settings shows whether hotkeys are active.

Hotkeys only read whether a key is pressed. They do not block or change the key for other apps.

## Stats page

Open it with the Chest Stats key, from the Chest Counter settings, or at:

```
http://127.0.0.1:28999/
```

The page only runs while Stream Deck is running. Tabs:

| Tab | What it shows |
|---|---|
| Overview | Today, the current game, pace, a 14-day chart, milestones and personal records |
| Treasures | Every treasure, its odds, your drops, and progress per category |
| Quests | Daily and weekly goals |
| Achievements | Unlocked and locked achievements |
| History | All games (edit, tag or delete them, notes), best hour, season comparison, Twitch, backups |
| Wrapped | Shareable summary cards for a month, a year or a custom range |
| Leaderboard | Opens the friends' leaderboard |
| Settings | Tags, page look, your own sounds, Discord webhook, daily backups |

Personal records (best game, day, week, most treasures in a game, fastest pace) are celebrated on the keys, on the page, in the overlay and in Twitch chat. Use the **Sounds** switch and volume slider in the header. **Preview mode** fills the page with demo data so you can try things without touching your real data.

## Settings: tags, look, sounds, Discord, backups

On the stats page's **Settings** tab:

- **Game tags**: Solo, Duo, Trio and Squad out of the box, plus your own (up to 12). Every saved game carries the tag you had picked; History shows it and lets you filter by it. Switch tags here or with the **Game Tag** key.
- **Page look**: the Mica design (the default) and Graphite, Black (OLED), Midnight blue and Light themes, with seven accent colours.
- **Own sounds**: replace any built-in sound with your own mp3, wav, ogg or m4a file (up to 5 MB). It plays on the stats page and in the OBS overlay.
- **Discord**: paste your own Discord webhook to send the day summary picture with one click (Overview → Day summary → To Discord).
- **Daily backups**: on by default. Once a day the plugin saves a backup to `Documents\Fortnite Chest Counter\Backups` (or a folder you type in); the newest 30 are kept.

These settings are kept in `%APPDATA%\Fortnite Chest Counter Plugin`, so plugin updates don't touch them. While the desktop app runs too, its own settings are used.

## Friends' leaderboard (optional)

Compare chests with your friends: create a group on the **Leaderboard** tab and send your friends its 8-character code, or join with a code you got. The leaderboard shows today, this week, total, best game, best day, tokens and level. Groups work across the plugin and the [desktop app](https://github.com/InnoXx1k/Fortnite-Chest-Counter-App). It is off until you join a group, and then only your nickname and totals are shared. Details in [PRIVACY.md](PRIVACY.md).

## OBS overlay

1. In OBS, add a **Browser** source.
2. Set the URL to:
   ```
   http://127.0.0.1:28999/overlay
   ```
3. Set the size to **1920 × 1080**. The background is transparent.

Add options to the URL with `?` for the first one and `&` for the rest, for example `http://127.0.0.1:28999/overlay?pos=br&sound=1&volume=60`.

| Option | Values | What it does |
|---|---|---|
| `scale` | e.g. `1.5` | Makes the overlay bigger or smaller |
| `pos` | `bl`, `br`, `tl`, `tr` | Corner: bottom-left (default), bottom-right, top-left, top-right |
| `only` | `game` | Shows only the current game counter |
| `sound` | `1` | Plays celebration sounds in OBS |
| `volume` | `0`–`100` | Sound volume |
| `lang` | `cs`, `en` | Fixes the overlay language (otherwise it follows the plugin) |
| `test` | `gizmo`, `record`, `milestone`, `record-day`, `record-week`, `record-loot`, `record-pace` | Shows a sample celebration |

If you use `sound=1`, tick **Control audio via OBS** in the source settings so the sound goes to your stream.

## Twitch (optional)

The Twitch features are off until you connect. Each streamer creates their own free Twitch app. This takes about two minutes and you only do it once.

### 1. Create a Twitch app
1. Open <https://dev.twitch.tv/console/apps/create> and sign in. Twitch requires two-factor authentication for this.
2. Fill in:
   - **Name:** anything unique, for example `chestcounter-yourname`
   - **OAuth Redirect URLs:** `http://localhost`
   - **Category:** Chat Bot
   - **Client Type:** Public
3. Click **Create**, then **Manage** next to your new app, and copy the **Client ID**.

### 2. Connect
1. Open the stats page, go to the **History** tab and find the **Twitch** card.
2. Paste the Client ID and click **Save**.
3. Click **Connect Twitch**. A code appears.
4. Open <https://www.twitch.tv/activate>, enter the code and click **Authorize**.
5. Wait until the page says **Connected as @yourchannel**.

### 3. Choose features
- **!chests command** for viewers
- **Drop announcements** when you log a treasure
- **Record and milestone announcements**
- **Gizmo guessing game** (`!tip`)
- **Chat language:** follow the plugin, or choose Czech or English

### Chat commands

| Command | What it does |
|---|---|
| `!chests` (also `!chestky`, `!truhly`) | Shows chests today, in this game and in total, your level and the last treasure |
| `!tip N` | Guess after how many chests the next gizmo drops. One guess per viewer; guessing closes 3 chests after the round starts. The closest guess wins a point when the gizmo drops. |
| `!tips` (also `!tipy`) | Shows the guessing game status and the best guessers |

Each command has a 10 second cooldown.

### Disconnect
Click **Disconnect** in the Twitch card. You can also remove access on Twitch under **Settings → Connections**.

## Language (CZ / EN)

The plugin is in English, with Czech as an option. By default it follows your Windows language: Czech or Slovak gives Czech, anything else gives English. Switch it with **CZ / EN** in the stats page header or at the bottom of the key settings. The choice applies everywhere at once. Action names in the Stream Deck list stay English, because Stream Deck has no Czech.

## Backup and restore

In the **History** tab:

- **Backup (JSON)** saves everything: games, chests, treasures, records and settings.
- **Excel** saves games, days and treasures on three sheets.
- **Games (CSV)** and **Treasures (CSV)** export tables for Excel or Google Sheets.
- **Restore backup** loads a JSON backup. Your hotkeys stay as they are.

Your Twitch sign-in is never included in a backup.

## Troubleshooting

- **The stats page does not open.** Stream Deck must be running. Check that nothing else uses port 28999.
- **Hotkeys do nothing.** Look at the status line in the Chest Counter settings. Make sure the same combination is not taken by another app.
- **The overlay is empty in OBS.** Check the URL, and right-click the source and choose **Refresh**.
- **Twitch says the code expired.** Click Connect Twitch again; codes last a few minutes.
- **I can't type in my own chat in OBS.** A Twitch chat dock in OBS is read-only unless you log in to Twitch inside OBS. This is not caused by the plugin.

## Support

Found a bug or have an idea? Open an issue: <https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin/issues>, or email **innoxgamescz@gmail.com**. Please include your Windows version, Stream Deck version and plugin version, and what you did before the problem happened.

## Building from source

Requirements: Node.js 24.

```
npm install
node tools/fetch-koffi.mjs   # downloads the Koffi native module for Windows into bin/koffi
npm run build                # builds com.fonko.chestcounter.sdPlugin/bin/plugin.js
npm test                     # tests with a simulated Stream Deck
npm run pack                 # validates and packs to dist/
```

Source is in `src/`. The key settings panels are in `com.fonko.chestcounter.sdPlugin/ui/`. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

- Property Inspector test: `PLAYWRIGHT=<path to playwright index.mjs> CHROME=<browser path> node test/pi.mjs`
- Icons: `npm run icons` (needs `rsvg-convert`; finished PNGs are already in `imgs/`)

## License

[MIT](LICENSE). Third-party notices are in [LEGAL.md](LEGAL.md).
