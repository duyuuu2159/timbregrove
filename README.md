> **Development has moved.** [Open the maintained project](https://github.com/duyuuu2159/duyu-offline/tree/main/apps/timbregrove). This repository preserves the original versions and history.

# TimbreGrove

**Make a sound, keep the recipe.** TimbreGrove is a small offline foley and game sound studio. Design a footstep, a mechanical latch or a forest at night, then export a stereo WAV or a pack of related takes. The pictures are original pixel landscapes. The sounds are synthesized from parameters, not recordings.

[简体中文](README.zh-CN.md) · [Patch format](docs/patch.md) · [Mobile view](docs/mobile.png) · [MIT license](LICENSE)

![TimbreGrove editing Firefly Hollow](docs/cover.png)

**Language links.** Open `timbregrove.html?lang=zh-CN` or append `?lang=en` to the editor URL to choose the initial UI language. Without a recognised value the usual default applies. The language switch stays available.

## Start in the browser

Download and unpack the repository, then **double-click `index.html`** in a modern browser. Keep `src/` and `art/` beside it. No server, installation, accounts, network requests or runtime dependencies. First visit follows the browser's preferred language; the top-bar switch is remembered when local storage is available. On small screens the library opens as a drawer and project actions are in the menu.

| Listen | Reopen | Inside |
| --- | --- | --- |
| [Firefly Hollow · WAV](examples/firefly-hollow.wav) | [JSON](examples/firefly-hollow.json) | 3.200 s · Wind, tiny chirps and scattered glass bells |
| [Seed Found · WAV](examples/seed-found.wav) | [JSON](examples/seed-found.json) | 0.708 s · Three rising tones for an item pickup |

1. **Choose** from 24 presets in Nature, Mechanical, Atmospheres and Signals. Search English or Chinese names, or mark favorites.
2. **Listen.** Press Play and click the waveform to cue a point. The loop, volume and speaker buttons only affect monitoring. A loop repeats the entire take, not a seamless crossfade.
3. **Build** up to six layers. Select a voice, tweak its frequency sweep, level and pan, and drag the envelope handles or edit their values. M mutes, S solos. The layer menu also offers rename, duplicate and remove.
4. **Explore.** Enter a seed or click Variation for a related take. Undo reverts a drag or a whole variation. Reset restores the loaded patch. The pencil renames the sound.
5. **Keep it.** Save patch downloads JSON; Open restores it. Export WAV writes 48 kHz stereo 16-bit PCM. The export arrow offers ZIP packs of 2–12 takes with paired JSON recipes and a manifest. Take 01 is the current mix.

Space plays/stops when the page has focus. Ctrl/⌘ Z undoes; add Shift to redo. Focused controls retain their native keys. The editor keeps 60 undo states in memory. **Save before closing**: only language and favorites use local storage, when permitted.

## Render from the command line

Node.js 20+; no install step. Run from the project root. Output files must be new and their parent directories must exist.

```sh
node tools/cli.cjs list
node tools/cli.cjs render pine-footstep foot.wav --seed 42
node tools/cli.cjs patch brass-winder spring.json --variant 3
node tools/cli.cjs render spring.json spring.wav
node tools/cli.cjs pack spring.json springs.zip --count 6
```

A preset id or JSON file can be used for any render. Seed is an integer from 0 to 4294967295. A variant index (1–65535) is evaluated after the optional seed override. Pack indices are always relative to the source, not cumulative. Identical inputs reproduce the same bytes on the same engine/runtime; floating-point math can differ slightly across JavaScript implementations.

### Carry one HTML file

This bundles the styles, scripts, license and all 24 scenes. Pass an **absolute, unused** HTML path. For example, in a POSIX shell:

```sh
node tools/inline.cjs "$PWD/TimbreGrove.html"
```

In PowerShell use `node tools/inline.cjs (Join-Path $PWD 'TimbreGrove.html')`. The resulting file works offline by itself.

## What gets synthesized

Eleven voices cover pitched oscillators, inharmonic glass, moving band-pass noise and event-based chirps, drops, crackle and bells. Each layer has its own seeded stream. The editor and CLI share the same renderer, envelope and WAV writer. A DC blocker and short end fade precede peak protection. Quiet patches are not normalized. [Read the exact units and limits](docs/patch.md).

This is a **short sound designer**, not a multitrack recorder. No import of recorded audio, plug-ins, MP3 encoder or cloud sync. The longest layer sets the duration (up to 14 s), including muted layers. Rendering is local and CPU-bound; large packs need more time and memory. Use a browser with Web Audio and file downloads enabled. Device output may resample; the WAV format is fixed.

## Verify

```sh
npm test
python3 tools/check-audio.py examples/firefly-hollow.wav examples/seed-found.wav
```

The Node suite renders every preset, checks waveform properties, envelope boundaries, stereo pan, sweep rate, mixer isolation, deterministic variants, binary encoding, ZIP contents, validation failures, CLI round trips and the single-file builder. The optional Python 3 auditor uses only the standard library and also accepts generated ZIPs. It intentionally rejects silence.

For browser QA, make `playwright-core` resolvable separately and provide a Chromium-family executable. No browser dependency is bundled. Set `BROWSER_EXE` to the executable, `STUDIO_PATH` to the absolute local HTML path (default: the repository's index) and `QA_OUT` to a dedicated absolute output directory. Run `node tests/browser.cjs`. It exercises offline playback, editing, touch, two languages, downloads and a JSON round trip, retaining a report, screenshots and audio files. Run it separately for the source and standalone HTML.

The 24 landscapes are checked in. Their optional regeneration tool is `python3 tools/paint.py` with Pillow. No Python is needed to use the studio.

## License

MIT © 2026 TimbreGrove contributors. See [LICENSE](LICENSE).
