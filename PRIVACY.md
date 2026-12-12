# Privacy Policy

*Fortnite Chest Counter for Stream Deck. Last updated: December 12, 2026.*

Short version: the plugin collects nothing. Your data stays on your computer, and nothing is sent to the developer or to anyone else. The only exception is Twitch, and only if you connect it yourself.

## What the plugin stores

The plugin stores the following on your computer, in the Stream Deck plugin settings:

- your chest counts, games, days and records
- the treasures you logged and any odds you set
- your settings, such as language, sounds and keyboard hotkeys
- if you connect Twitch: your Twitch Client ID, channel name and sign-in token

This data never leaves your computer, except as described under Twitch below. Uninstalling the plugin removes it.

## The local server

The stats page and the OBS overlay are served by a small web server inside the plugin. It listens only on `127.0.0.1` (your own computer), so other devices on your network or the internet cannot reach it. It also rejects requests from other websites. The stats page and overlay load nothing from the internet.

## Twitch (optional)

Twitch is off until you connect it. When you connect:

- You create your own Twitch app and use your own Client ID. The developer has no access to it.
- The plugin talks directly to Twitch, with no server in between:
  - `id.twitch.tv` to sign in (Device Code flow) and to check the token
  - `irc-ws.chat.twitch.tv` to read and send chat messages in your channel
- It asks only for the `chat:read` and `chat:edit` permissions.
- Your token is stored only on your computer and is never included in backups or exports.
- It reads chat messages only to answer the plugin's commands (such as `!chests` and `!tip`). It does not save chat messages. Viewer names are kept in memory only for the current guessing game.

Twitch's own privacy policy applies to your use of Twitch. You can disconnect in the plugin at any time, or remove access on Twitch under Settings → Connections.

## What the plugin does not do

- No analytics or telemetry
- No ads
- No accounts
- No crash reporting
- No third-party servers
- No selling or sharing of data

## Backups

Backups and CSV exports are files you save yourself. They contain your chest and treasure data, and never your Twitch sign-in.

## Children

The plugin collects no personal data from anyone, including children.

## Changes

If this policy changes, the new version will be published here with a new date.

## Contact

Questions? Email **innoxgamescz@gmail.com** or open an issue at <https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin/issues>.
