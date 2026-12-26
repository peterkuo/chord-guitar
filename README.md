# Guitar Chords

Live site (pending publication): https://peterkuo.github.io/chord-guitar/ · [Web Apps directory](https://peterkuo.github.io/webApps/)

A calm, offline-ready guitar chord dictionary for phones, tablets, and desktops. Explore **all 12 roots × 19 chord qualities** with **823 verified CAGED voicings**, **realistic Web Audio Karplus-Strong strum audition**, **individual string plucking**, **fingering / interval / note labels**, **interactive 0–15 fret CAGED neck map**, **left-handed mirror mode**, **saved chords with JSON backup**, and **zero ads or accounts**.

## Features

- **All keys & 19 chord types**: Major, Minor, 7, maj7, m7, sus2, sus4, add9, Power (5), dim, dim7, aug, m7b5, 6, m6, 9, maj9, m9, 7sus4.
- **Verified CAGED voicings**: Every voicing across the neck is mathematically checked against standard tuning (`E2 A2 D3 G3 B3 E4`) for legal chord tones and a playable fret span (`≤ 4` frets).
- **Acoustic strum synthesis**: Pure Web Audio Karplus-Strong plucked guitar strings (zero audio downloads, zero CDN). Supports Down strum, Up strum, Arpeggio, and tapping any individual string on the diagram.
- **Left-handed mode**: Mirrors both the main chord diagram and the 0–15 fret CAGED neck map instantly.
- **Share & deep links**: Share a readable chord summary and direct link (`#root=G&q=maj7&pos=1&lh=1`).
- **Favorites & backup**: Pin frequently used chord shapes locally, remove with Undo toast, and export/import a clean JSON backup inside Help (`?`).
- **Keyboard shortcuts**: `Space` strum down, `U` upstrum, `A` arpeggio, `L` mirror left-handed, `1–6` pluck strings, `←`/`→` switch CAGED voicing, `?` help, `Esc` close dialog, `Ctrl+S` / `⌘S` download offline HTML.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/chord-guitar/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input, and chord choices. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy; use **? → Check for updates and install** in the installed app to upgrade it.

With the page focused, press **Ctrl+S** / **⌘S** or use **? → Download offline HTML** to save a standalone single-file copy that works via `file://` without internet or updates.

For iPhone and iPad, use Safari’s Share menu → **Add to Home Screen**. For Android phones and tablets, use Chrome’s menu → **Install** or **Add to Home screen**. Launch once online to cache all assets.

## Languages

Automatic uses the browser’s primary language (English if unsupported). Choose among 18 languages inside **? → Language**. English and Traditional Chinese carry full chord terminology; all 18 locales are included with localized UI labels and public directory names.

## Version history

Open Help (`?`) and expand **Version history** while online to open or download older releases in isolated storage.

## Development

Use Node.js 22.15+ (or 24+) and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Preview at `http://127.0.0.1:4173/`. Run `node tools/icons.mjs` only if regenerating the default icon artwork.

## Privacy & audio notes

All preferences, saved chords, and JSON backups stay strictly on your device. No servers, accounts, cookies, or external CDNs are used. On iPhone/iPad, turn off the physical silent switch and tap **Strum** once to unlock Web Audio output.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
