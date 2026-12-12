# Contributing and maintenance

- Repository: https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin
- Maintainer (GitHub): InnoXx1k
- Bug reports and ideas: https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin/issues
- Support email: innoxgamescz@gmail.com

## Releasing an update

1. Bump the version in `com.fonko.chestcounter.sdPlugin/manifest.json` (4 numbers) and `package.json` (3 numbers).
   - 4th number: tiny tweaks
   - 3rd number (patch): small changes
   - 2nd number (minor): big feature sets
2. Add the changes to the top of `CHANGELOG.md` (in English).
3. Run `npm test` and `npm run pack`.
4. Create a GitHub release tagged `v<version>` and attach `dist/com.fonko.chestcounter.streamDeckPlugin`.

Use the GitHub username `InnoXx1k` everywhere (LICENSE, README, links) and the support email innoxgamescz@gmail.com (README, PRIVACY, LEGAL, SECURITY). Never commit a Twitch Client ID, token or other secret: each streamer creates their own Client ID.
