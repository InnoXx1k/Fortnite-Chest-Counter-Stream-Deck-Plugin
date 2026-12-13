# Privacy Policy

*Fortnite Chest Counter for Stream Deck. Last updated: December 13, 2026 (GDPR details for friends' leaderboards).*

Short version: the plugin collects nothing. Your data stays on your computer, and nothing is sent to the developer or to anyone else. The only network connections are Twitch, Discord and friends' leaderboards, and only if you turn them on yourself.

## What the plugin stores

The plugin stores the following on your computer, in the Stream Deck plugin settings:

- your chest counts, games, days and records
- the treasures you logged and any odds you set
- your settings, such as language, sounds and keyboard hotkeys
- if you connect Twitch: your Twitch Client ID, channel name and sign-in token

The settings from the stats page's Settings tab (tags, look, your own sound files, Discord webhook, backup folder, friends' groups) are kept in `%APPDATA%\Fortnite Chest Counter Plugin`:

- `plugin.json`: tags, theme, backup folder, your Discord webhook URL (if you set one) and, if you join a friends' group, your nickname, your groups' codes and names, and the random id of your anonymous leaderboard account with its sign-in token
- `sounds\`: sound files you picked yourself

If daily backups are on (they are by default), a copy of your chest data (without your Twitch sign-in) is saved once a day to `Documents\Fortnite Chest Counter\Backups` or the folder you choose; the newest 30 are kept.

This data never leaves your computer, except as described under Twitch, Discord and friends' leaderboards below. Uninstalling the plugin removes the Stream Deck settings; delete the folders above to remove the rest.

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

## Discord (optional)

Discord is off until you paste your own Discord webhook URL in Settings. The plugin then sends a day summary (a picture of your stats and a short text) to that webhook **only when you click the button** to send it. Nothing is sent automatically, and nothing goes to the developer. Discord's own privacy policy applies to what you post there. Remove the webhook URL in Settings to turn it off.

## Friends' leaderboards (optional)

Leaderboards are off until you create or join a group on the stats page's *Leaderboard* tab. Only then does the plugin send anything, and only this:

- the **nickname** you type (it does not have to be your real name)
- these **totals**: chests overall, today and this week, number of saved games, most chests in one game and in one day, tokens, treasures logged, and your level
- the date of "today" and of the current week, so friends see today's number only on the same day

Single games, game notes, times, tags, hotkeys, Twitch or Discord details and anything else stay on your computer.

How it works:

- The data is stored in Google **Firebase** (Cloud Firestore, servers in the EU, `eur3`), in a project run by the developer on Firebase's free plan. The plugin connects to `identitytoolkit.googleapis.com`, `securetoken.googleapis.com` and `firestore.googleapis.com`. The desktop app uses the same groups, so friends with the app and friends with the plugin can share one group.
- You get an **anonymous account**: a random id, no e-mail, no password, no name. Its sign-in token is kept in `plugin.json`.
- A group can be opened only with its **8-character code**. Groups cannot be listed or searched. Only members of a group can see its leaderboard, and everyone can change only their own numbers. The group's creator can remove members.
- Your numbers are sent about 20 seconds after they change and are shown to the members of your groups. The developer can technically see the stored nicknames and numbers in the Firebase console, but does not use them for anything else.
- **Leave a group** to delete your numbers from it. *Turn sharing off* leaves all your groups and deletes your numbers from each of them. To delete the anonymous account too, email the address below.

Google's privacy terms for Firebase apply to the storage (<https://firebase.google.com/support/privacy>).

## Your rights under the GDPR (friends' leaderboards)

Everything except the friends' leaderboards stays on your computer, so the developer never receives it. For the leaderboards, this is the information required by the EU General Data Protection Regulation (GDPR):

- **Controller:** the developer, InnoXx1k, a private individual in the Czech Republic. Contact: **innoxgamescz@gmail.com**.
- **What and why:** your nickname, the totals listed above, the random id of your anonymous account and the groups you are in, used only to show the leaderboards of your groups. When the app or plugin connects, Google also sees your IP address, as with any internet connection.
- **Legal basis:** Art. 6(1)(b) GDPR: the data is needed to provide the leaderboard you chose to join. Nothing is shared until you join a group, and you don't have to: without it, you just can't use the leaderboards.
- **Who receives it:** the members of your groups (nickname and numbers), and Google as the developer's processor (Firebase, under Google's Data Processing and Security Terms for Firebase).
- **Outside the EU:** the leaderboard data is stored in the EU (`eur3`), but Google may process data in other countries, and Firebase Authentication runs in data centres in the USA. Google is certified under the EU-U.S. Data Privacy Framework.
- **How long:** your numbers stay in a group until you leave it, turn sharing off or the group's creator removes you. The anonymous account stays until you ask for it to be deleted. According to Google, Firebase Authentication keeps IP address logs for a few weeks.
- **Your rights:** you can ask for access to your data, correction, deletion, restriction, a copy (portability) or object to the processing. Email the address above and you get an answer within one month. You can change your nickname and delete your numbers yourself in the app.
- **Complaints:** you can complain to the Czech data protection authority, Úřad pro ochranu osobních údajů (<https://uoou.gov.cz>), or to the authority where you live.
- There is no automated decision-making or profiling.

## Desktop app

When the Fortnite Chest Counter desktop app runs too, the two talk to each other over the same local server (127.0.0.1 only): the plugin hands its data to the app and its key presses go to the app. Nothing leaves your computer.

## What the plugin does not do

- No analytics or telemetry
- No ads
- No accounts (the leaderboards use an anonymous account with no e-mail or name, only if you join a group)
- No crash reporting
- No third-party servers (other than Twitch, Discord and Firebase, only if you turn them on)
- No selling or sharing of data

## Backups

Backups, Excel and CSV exports are files you save yourself (or, with daily backups on, the plugin saves to the folder above). They contain your chest and treasure data, and never your Twitch sign-in.

## Children

Apart from the optional leaderboards, the plugin collects no personal data from anyone, including children. Leaderboards share only a nickname of your choice and totals, and only with people who have your group's code.

## Changes

If this policy changes, the new version will be published here with a new date.

## Contact

Questions? Email **innoxgamescz@gmail.com** or open an issue at <https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin/issues>.
