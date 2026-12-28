# open-world-baseball-sim

Read `CrispyCabot/agent-rules/CLAUDE.md` for the global coding rules: minimal
comments (3 lines max), no emojis in files, one TypeScript interface per file,
docs written as standalone documentation, and update this file and README.md
at the end of a task. See README.md for setup and the one-time deploy steps.

Whenever a mechanic changes (a price, a rule, a key, a place, a new store,
facility or practice), update its article in `app/src/wiki/articles/` in the
same change, reading numbers from the game's own constants rather than typing
them in, so the pause menu's Wiki stays true. See Wiki below.

The game started as the City Walk experiment in `CrispyCabot/ai-playground`
and moved here to grow into its own app.

## Google Play

This app ships to Google Play as `dev.chrisbridewell.openworldbaseballsim`, so code changes can leave its Play Console entry out of date. When a change touches any of the following, update the matching Play items in the same task:

- Data collected or shared (new fields, uploads, analytics or crash SDKs, third-party services), Android permissions, sign-in, or account deletion: the Data safety answers and the shared privacy policy at `https://chrisbridewell.dev/privacy` (`app/src/routes/Privacy.tsx` in CrispyCabot/chrisbridewell-home-website). The game is rated for ages 13 and over and sold as a paid download with no ads or in-app purchases; a change that conflicts with that needs the owner's decision first.
- Features, name, icon, look or anything shown in the screenshots: the store listing text, graphics and screenshots.
- Content (violence, crime, user-generated or public content, chat, ads, purchases) or who the app is for: the content rating questionnaire and target audience.
- Anything behind sign-in that a Play reviewer must reach: the App access notes for the reviewer test account.
- Paid features or purchases: Google Play Billing rules before anything ships.

The repo-side copies are in CrispyCabot/chrisbridewell-app-monetization: `docs/play-store/open-world-baseball-sim.md` (listing, Data safety, App content) and `docs/play-store/privacy-policy.md`. Update those and the privacy policy page in their own repos. The Play Console itself is only changed by hand by the owner, so end the task by telling the owner exactly which Console page and field to change and the new value, or that nothing in Play needs to change.

Console links and which account owns each console are in the README's "Consoles and accounts" section and in `docs/accounts-and-consoles.md` in CrispyCabot/chrisbridewell-app-monetization. When a console ID, link, owning account or the app's Play status changes, update both. This repo is public, so it names the accounts only as the personal Google account and the Play developer account, never their addresses.

## Shape

npm workspaces, Node 24, TypeScript strict with `exactOptionalPropertyTypes`
and `noUncheckedIndexedAccess`, zod v4.

- `packages/shared` (`@owbs/shared`): the contract between app and api.
  `controls.ts` (`controlsSchema`, `DEFAULT_CONTROLS`), `snapshot.ts`
  (`snapshotSchema`, the full saved game state), `profiles.ts` (profile
  request and record schemas, `MAX_PROFILES`), `economy.ts` (prices), `crime.ts`
  (wanted levels, police numbers, bail shares, `cooledHeat`, Sketchy Shop and
  getaway prices, `CLEAR_HEAT_PRICES`, `crimeStateSchema`; see Crime below), `thieving.ts` (the
  Thieving skill's levels, XP and police timings; see Crime below), `races.ts` (`RACE_PRIZES`, `RACE_RIVALS`, `racePrize`; see Street races below) and `gameModes.ts` (`GAME_MODES`, `gameModeRules`; see Game modes below). The
  api and app import it from source.
- `api` (`@owbs/api`): Hono. `src/lambda.ts` is the API Lambda,
  `src/dev-server.ts` runs the same app locally on port 8787.
- `app` (`@owbs/app`): React 19, Vite, Three.js. `app/android/` is the
  Capacitor Android app wrapping the same build (see Android below).
- `models/`: the Sculta sources of the vehicles (`vehicles/`), street and
  ballpark props (`props/`) and store shelf items (`items/`), built into
  `app/src/assets/models/<folder>/` by `scripts/build-models.sh` (see Vehicle
  models and Prop and item models under Game).
- `infrastructure` (`@owbs/infrastructure`): CDK. Stacks `OpenWorldBaseballSim`
  and `OpenWorldBaseballSimBootstrap`, both in us-east-1.

The root `tsconfig.json` holds project references to `api` and
`packages/shared`; `npm run typecheck` runs `tsc --build` on them and then
checks `infrastructure` and `app` on their own.

## Game (`app/src/`)

Plain Three.js driven from `App.tsx`, which mounts a `Game` per `Session`
(a new `key` builds a fresh world, from a saved `Snapshot` when there is one)
and runs three modes: `home` (Play or Continue, New game, both of which open
the game mode picker for a fresh game, load a profile, and
All profiles, which opens the profiles list on Home itself), `playing`
(pointer locked, or touch), and `paused` (tabs Paused with Resume,
Save, Home and, when signed in, Sign out, which autosaves first; Profiles;
Controls; Stats, every player stat as a read-only bar with its note, then the
Thieving level with a bar of progress to the next; Schedule,
`ui/SchedulePanel.tsx`, every booked game from `Game.scheduleView` (see Scouts
and the schedule); and, only
when the mode's `sandboxSettings`, Sandbox, `ui/SandboxPanel.tsx`, one
`menu__section` per setting: a slider per stat, then Day and night, the
Automatic day and night switch (`ui/DayNightSetting.tsx`, a `menu__switch`
label with the text on the left and a `role="switch"` checkbox drawn as a pill
on the right, through `Game.setAutomaticTime`), then the Time accelerator,
`ui/TimeAccelerator.tsx`, 1x to 100x on `GameClock.scale`, then Ballpark plots,
`ui/BuyAllPlots.tsx`, which buys every plot left in one go through
`Game.buyAllPlots` and `BallparkManagement.buyAllPlots`, still needing the ballpark owned
and the whole total, then Team momentum, `ui/MomentumSetting.tsx`, a -100 to 100 slider and
`MOMENTUM_PRESETS` buttons through `Game.momentum` and `Game.setMomentum`, a note until the team exists; `SandboxPanel` holds the switch's state and passes it to the accelerator's hint). Add a
Sandbox-only setting as another section there. Sound (`ui/SoundPanel.tsx`, see
Sound below) comes next, in every mode. The last tab is Wiki
(`ui/WikiPanel.tsx`), which widens the card with `menu--wiki`. The pause card carries `menu--pause` and `menu--<tab>` (`menu--stats`, `menu--controls` and so on) for the wide layouts below. The Paused tab names the mode. `ProfilesClient` logs every failed API call to the console with
its method, path, status and error body. `Game.setPaused` stops the simulation and
`Input.setEnabled` stops input while a menu is open. It also shows the money
and practice clock chips, the game time chip (`ui/GameClockChip.tsx`, a 12-hour
time with an SVG sun or moon and the time scale when above 1x; it listens to
`Game.clock` and rerenders itself at most ten times a second, never `App`), a vehicle health chip while driving (a bar that goes
green, gold, then red and pulses on fire), the interaction prompt (with the bound use key), the
board's options from `BallparkHud.options`, board notices, and swaps in
`TouchControls` on coarse-pointer devices (with a Pause chip). `App.css` holds
every style (`--cw-` variables), and `preview.svg` is the portfolio card image.

Wide screens: the `@media (min-width: 1024px)` block at the end of `App.css`
spreads menus over `--cw-wide` (`min(1200px, 92vw)`); under 1024 px every menu
keeps its phone-sized single column. Only layout changes there, never DOM order,
so Tab order and the wiki's arrow keys read the same as on a phone.
- Pause menu: one width for every tab. Paused centers its buttons; Stats and the
  Sandbox Stats section are an auto-fill grid of stat cards; Sound puts its
  sliders in two columns; Controls flows the bindings into two CSS columns;
  Profiles (also `menu--home-profiles` on Home) is a grid of profile cards;
  Sandbox puts its sections two to a row under a full-width Stats section; the
  Wiki is taller with a wider topic sidebar. `menu--modes` (New game) lays the
  modes side by side.
- Counter and management screens (`.manage`) with two or more direct `section`
  children become a two-column grid (selected with `:has()`, so a browser
  without it keeps the single column): anything that is not a `section` spans
  both columns, an odd last section spans both with its `manage__ladder` as a
  grid, and `store__stats` fills the width. The Team tab's `team__roster`
  section always spans and shows players as cards. A screen with one section
  (a showroom car, the scout's offer) stays narrow, and the barber and mechanic
  lift (`barber__card`) stay docked on the right so the preview shows.
- A new screen gets this for free when it is a `.manage` card of `section`s; put
  a screen-specific rule inside that block rather than changing the phone styles.

- Touch is multi-touch: the move stick and the look layer (a full-screen div
  under the controls) each track their own pointer id with pointer capture,
  so steering, looking and pressing buttons all work at once. Every in-game
  button (Run, Crouch, Use, Jump, Dive, Brake, Lights, Swing, Throw, the Map, Minimap, Night and Pause chips and
  the board options) acts on `pointerdown`, never `onClick`: mobile browsers
  drop the click of a tap made while another finger is down. Hold buttons
  (Swing, Throw, Brake, Boost) set their flag on down and clear it on up or cancel;
  the rest use `ui/pressHandlers.ts`, which acts on down, swallows the click
  that follows (so a Pause tap cannot also press the menu button that appears
  under the finger) and still acts on keyboard clicks (`detail` 0). The Run
  and Crouch toggles live on `Input` (`touchSprint`, `touchCrouch`) and the
  buttons read their state from it when they mount.
- Icons: `assets/favicon.svg` (a baseball with red stitching over a wooden
  bat on the `#1d1f1c` rounded tile) is the favicon, with
  `assets/favicon-32.png` and `assets/apple-touch-icon.png` (180 px, full
  bleed, art at 0.86 scale) as fallbacks linked from `index.html`.

Home never shows the 3D world: no `Game` and no WebGL renderer exist there.
`ui/HomeBackdrop.tsx` shows `assets/city-overview.*` full-bleed (`object-fit:
cover`) under a soft dark gradient, picked up with `import.meta.glob` so the
format can change; with no such file it draws `overview/topDownOverview.ts`
(the minimap's flat drawing on a 2D canvas) instead. `App` builds the `Game`
(two animation frames after the press, so Loading paints) only when Play or
Continue is pressed or a profile is loaded, then enters play and takes the
pointer lock (see Escape and pointer lock below). Home from the pause
menu takes one snapshot, autosaves it, keeps it on the session for Continue,
and disposes the `Game` and its renderer. With no `Game`, saving (page hide,
switching profile) uses that kept snapshot.

Escape and pointer lock (`App.tsx`): one capture-phase `keydown` listener and
the `pointerlockchange` listener both call `escapeRef.current`, the only place
that decides what Esc does. While playing it pauses; on any screen it closes
everything back to play: the pause menu (any tab, which also has an X in its
top-right corner), Ballpark Management, the scout's offer (which Esc turns
down), the
city map, the board (both screens, through `Game.closeBoard`) and the sign-in screen. On
Home it only closes the profiles list or sign-in. It skips repeats and does
nothing while `Input.capture` waits for a key to bind (Esc cancels that).
- The browser eats Esc while the pointer is locked and unlocks instead, so an
  unlock the app did not ask for (`release()` sets `releasing`) while the page
  is visible and focused counts as an Esc press. Other unlocks pause as before.
- Calls within `ESCAPE_PRESS_MS` of the last are the same press (a browser
  that sends both the key and the unlock), so one press never closes a screen
  and then pauses. Closing a screen with Esc can relock during that same press
  and the browser then drops the lock, so an unlock right after a press that
  went back to play (`backToPlay`) shows the Click to resume layer.
- `enter` sets mode `playing` at once and requests the lock. Chrome refuses a
  request without a user gesture after the user pressed Esc to unlock (and for
  about 1.25 s after), and Esc keydown is not a gesture; it allows one after
  the page's own `exitPointerLock`, so closing Ballpark Management with its
  Close button relocks directly. On a refusal (`lockRefused`) the game keeps running with the
  `game__relock` "Click to resume" layer, a full-screen button over everything
  whose pointerdown asks again (as does any other key press). Touch never locks, so none of this applies there.

- `game/overview/`: the Home picture. `captureOverview(build, options)` calls
  `build()` for an `OverviewScene` (a root object and the `Box3` to frame),
  renders it once on its own renderer at 2560x1440 in daylight (the `sky.ts`
  `DAY` mood, sun shadows over the whole city, fog only past the city) and
  resolves the canvas as a blob (PNG unless `type` says otherwise).
  `frameBounds` aims the camera from `OVERVIEW_VIEW`'s yaw and pitch and solves
  exactly for the nearest position that keeps all eight corners in view with
  the margin (0.18, so wide phones that crop the image still show the city).
  `baseCityScene` is the classic city (`cityDesign(null)`): `City`, the `Ballpark` and the parked
  `Fleet`, no player, traffic or HUD. To picture another player's city, write
  a builder that restores their snapshot into the same pieces and pass it in.
  `runCapture` is the `?capture=overview` page (`main.tsx` skips the app):
  `format`, `width`, `height` and `quality` come from the query and it
  downloads `city-overview.<format>`.
- `app/scripts/capture-overview.mjs` (`npm run capture:overview`): starts Vite
  on 127.0.0.1:5199, opens that page in headless Chromium through Playwright
  with SwiftShader, saves the download to `app/src/assets/city-overview.webp`
  (`--out`, `--width`, `--height`, `--quality`, default 0.82) and warns over
  600 KB. Re-run it and commit the image whenever the city's look changes.
- `game/sky.ts` (sky dome, the `DAY`, `TWILIGHT` and `NIGHT` moods, each a
  `SkyMood`, and `SUN_OFFSET`) and `game/dispose.ts` (`disposeTree`) are
  shared by `Game` and the capture, which uses `DAY` only.

## Wiki (`app/src/wiki/`, `ui/WikiPanel.tsx`)

The pause menu's Wiki tab explains every mechanic. Articles are data:
`articles/*.ts` each export a function of `WikiContext` (the player's
`controls`, the game `mode` and `touch`) returning a `WikiArticle` (`id`,
`title`, a `group` from `WIKI_TOPIC_GROUPS`, `summary`, search `keywords`,
`sections` of `WikiBlock`s and `related` ids), so key names come from the live
bindings (`format.ts` `keysFor`/`keyFor`), touch devices name the on-screen
buttons and Standard and Sandbox get their own rules. Numbers are read from
the game's constants (prices, speeds, fees, tier shapes, difficulty curves);
description maps typed `Record<Facility | StoreKind | ...>` make a new key a
type error until it is described. Build blocks with `blocks.ts` (`text`,
`list`, `table`) and add a new article to `ARTICLES` in `articles/index.ts`.
- `search.ts`: every whitespace-separated term must appear in the title,
  summary, keywords, section titles or block text; `snippet` gives the text
  round the first hit for the topic list, and `WikiPanel` marks hits with
  `<mark>`.
- `WikiPanel`: the search box over a grouped topic list on the left and the
  article on the right, which scrolls on its own. Under 640 px wide the list
  gives way to a `<select>` picker above the article. The search is focused on
  open (not on touch); ArrowUp and ArrowDown in it step through the shown
  topics and Enter moves focus to the article; in the list the arrows, Home
  and End move between topics. See also buttons open related articles. The
  last topic read is kept for the session in a module variable.
- `ui/fixedControls.ts` (`FIXED_CONTROLS`, the unbindable mouse, number and
  Esc controls) is shared by the Controls tab and the wiki, and
  `account/autosave.ts` holds `AUTOSAVE_MS`.

## Sound (`app/src/game/audio/`)

Every sound is synthesised at run time with the Web Audio API from oscillators,
filtered noise and envelopes: there are no audio files and no audio libraries,
and none should be added. Keep sounds short, soft and cheap (a handful of nodes
each), since the Android WebView runs the same code.

Pieces:
- `audio.ts` exports `audio`, the one `AudioEngine`. Import it from anywhere
  (`import { audio } from '../audio/audio.js'`); never make another engine or
  AudioContext. Importing it installs capture-phase `pointerdown`, `keydown` and
  `touchend` listeners on `window` that create and resume the context on the
  first gesture (browsers and the WebView start it suspended), and a
  `visibilitychange` listener that suspends it while the page is hidden. Until
  the first gesture every call is a silent no-op, so callers never check.
- Graph: each sound's voice gain (and a `StereoPannerNode` when placed) into one
  of three buses, `effects`, `ambience` and `ui` (`SoundBus.ts`), then the
  master gain, then a `DynamicsCompressorNode` used as a limiter at -6 dB, then
  the speakers. Bus and master levels are the player's settings squared, so a
  slider half way is about half as loud. Every level change ramps with
  `setTargetAtTime` (30 ms), never a jump, so nothing clicks.
- `Game.setPaused` calls `audio.setWorldPaused`: while paused (the pause menu,
  any store, map or management screen) the effects and ambience buses fade to
  silence, new effects and ambience one-shots are dropped and their loops let go
  of their nodes, starting again by themselves on resume. The ui bus keeps
  playing. `Game.dispose` stops every loop and pauses the world.
- Muting suspends the whole context after the master fades (no CPU, no battery);
  so does hiding the page.
- The listener: `Game.step` calls `audio.setListener(x, z, forwardX, forwardZ)`
  every frame with the player's position (the driven vehicle's while driving)
  and the camera's facing, so left and right follow the view.
- Placement (`at: { x, z }`, world metres on the ground plane): gain is
  `(1 - distance / range) ** 2`, nothing at all past `range` (the sound is not
  even built), and pan is the side the source is on relative to the camera,
  up to 0.85, narrowing to center within 4 m so a sound at the player's feet is
  not hard to one side. Unplaced sounds play centered at full level.
- Caps: at most 16 effects, 6 ambience and 6 ui one-shots at once (more are
  dropped), each sound at most `maxVoices` (3) at once and never again within
  `gapMs` (40 ms) of its last play, so a sound fired every frame plays about 25
  times a second at most, and usually far less with a larger `gapMs`. At most 10
  loops hold nodes at once; one that is out of range, paused or over the cap
  holds none and starts by itself when it can.
- Settings (`AudioSettings.ts`, `settings.ts`): `master`, `effects`,
  `ambience`, `ui` (0 to 1) and `muted`, in `localStorage` under `owbs:audio`
  (every access in try/catch), never in the cloud save. `audio.settings` reads
  them and `audio.configure(changes)` applies and stores them. The pause menu's
  Sound tab (`ui/SoundPanel.tsx`) is the only UI for them; its Menus slider is
  the `ui` bus. The wiki article is `wiki/articles/sound.ts`, reading
  `DEFAULT_AUDIO_SETTINGS`.

### The API

```ts
audio.play(name: string, options?: { volume?: number; pitch?: number; at?: { x: number; z: number }; delay?: number }): void
audio.loop(name: string, options?: { volume?: number; pitch?: number; at?: { x: number; z: number } | null }): LoopHandle
handle.set(options: LoopOptions): void   // only the fields given change; smoothed, fine to call every frame
handle.stop(fade?: number): void         // fades out (0.25 s by default); the handle is dead after
handle.alive: boolean
audio.stopLoops(): void
audio.setListener(x, z, forwardX, forwardZ): void   // Game does this
audio.setWorldPaused(paused): void                   // Game does this
audio.settings / audio.configure(changes)            // the Sound tab does this
```

`volume` and `pitch` multiply the sound's own (1 each by default); `pitch`
multiplies every frequency. `delay` is in seconds. A loop's owner keeps its
handle, calls `set` with the new `pitch`, `volume` and `at` as things change
(an engine's revs, a siren following its car) and calls `stop` when done, and
on its own `dispose`. Names are strings; an unknown one warns once in the
console in dev and does nothing.

### Adding a sound

Sounds live in `sounds/`, one file per area: `ui.ts` today, and for example
`vehicles.ts`, `baseball.ts` and `city.ts`. Every file there that exports
`library` (a `SoundLibrary`: `sounds` and `loops` records) is picked up by
`registry.ts` through `import.meta.glob`, so a new file needs no list edited
anywhere, and adding a sound is one change to its area's file plus the call
site. Names are the full dotted name, area first (`ui.press`,
`vehicles.horn`), so a call can be found by searching for its name; a
duplicate name warns in the console.

```ts
import type { SoundLibrary } from '../SoundLibrary.js';
import { noiseBurst, thump, toneLoop } from '../synth.js';

export const library: SoundLibrary = {
  sounds: {
    'baseball.catch': {
      bus: 'effects',
      range: 50,
      vary: 0.05,
      gapMs: 80,
      play: (voice) => Math.max(thump(voice, { from: 180, to: 70, length: 0.12, volume: 0.5 }), noiseBurst(voice, { frequency: 2500, length: 0.04, volume: 0.3 })),
    },
  },
  loops: {
    'vehicles.engine': { bus: 'effects', range: 70, build: (voice) => toneLoop(voice, { frequency: 55, lowpass: 600, volume: 0.25 }) },
  },
};
```

Then at the call site: `audio.play('baseball.catch', { at: ball.position })`,
or `const engine = audio.loop('vehicles.engine', { at: car })` and each frame
`engine.set({ pitch: 1 + revs, at: car })`.

A `SoundDefinition` has `bus`, `play(voice)` returning how many seconds the
sound lasts (the engine frees its nodes after that), and optional `volume`,
`range` (60 m), `gapMs` (40), `maxVoices` (3) and `vary` (random pitch spread
per play, such as 0.05). A `LoopDefinition` has `bus`, `build(voice)` returning
a `LoopSynth` (`setPitch(pitch, at)` and `stop(at)`), and optional `volume` and
`range`; the engine owns the loop's fade in, fade out, level and pan. A
`SynthVoice` is `{ ctx, out, at, pitch, noise }`: connect everything to `out`,
start it at `at`, multiply every frequency by `pitch`, and loop sources from
`noise`, the engine's one shared second of white noise.

Building blocks in `synth.ts`, each scheduled from `voice.at` and returning its
length in seconds (combine with `Math.max`, or offset `{ ...voice, at: voice.at + 0.1 }`
for a second part):
- `envelope(voice, peak, attack, decay, hold?)`: the gain shape under all of
  them, a linear rise from 0 then an exponential fall to -80 dB. Use it for any
  new source so it cannot click.
- `noiseBurst(voice, { length, volume?, attack?, type?, frequency?, to?, q? })`:
  filtered white noise, the filter optionally sweeping to `to`.
- `thump(voice, { from?, to?, length?, volume? })`: a falling low sine.
- `click(voice, { frequency?, length?, volume?, type? })`: a tiny falling blip.
- `chime(voice, { notes, gap?, length?, volume?, shimmer? })`: sine notes with a
  fading octave above, one after another.
- `whoosh(voice, { length?, from?, to?, volume?, q? })`: band-passed noise that
  swells while its band sweeps.
- `sweep(voice, { from, to?, length?, volume?, type?, attack?, lowpass? })`: one
  gliding oscillator.
- `noiseLoop(voice, { type?, frequency?, q?, volume? })` and
  `toneLoop(voice, { frequency, type?, volume?, detune?, lowpass?, q? })`:
  `LoopSynth`s for wind, tyres and crowds, and for engines and sirens.

Levels: UI sounds peak at about 0.15 to 0.25 inside their definitions, which at
the default settings (master 0.8, ui 0.7, both squared) comes out near -22 dBFS
peak and -30 dBFS loudness. Band-passed noise carries far less energy than its
`volume` suggests (a Q of 1 near 1 kHz keeps roughly a tenth), so noise parts
need volumes near 1 to sit level with tones near 0.2. World sounds can run
louder than UI ones, but keep any single sound's peak under about 0.7 and let
distance and the buses do the rest; the limiter is a safety net, not a mixer.

### Where the UI sounds come from

- `ui/buttonSounds.ts` (`installButtonSounds`, called once from `App.tsx`): one
  capture-phase listener ticks `ui.press` for every enabled button, switch label
  and checkbox on `pointerdown` (and keyboard clicks, `detail` 0), and `ui.tab`
  for an unselected `role="tab"`. Gameplay touch buttons (`.touch-buttons`,
  `.touch-stick`) and anything inside `data-sound="none"` stay quiet; mark a
  new silent control that way rather than adding another listener.
- `App.tsx` plays `ui.open` when the mode leaves `playing` for a menu, store,
  map or management screen, and `ui.close` when it comes back, and the same
  pair as the ballpark board opens and closes.
- Money: `Economy.money` is an accessor whose setter calls `Economy.onChange`
  with the change, and `Game` (after a save is restored, so loading is silent)
  plays `ui.earn` for a gain and `ui.purchase` for a spend. Store takings that
  stay in a store or stand until collected make no sound until they are taken.
- `ui.denied`: after a store, barber, mechanic, concession, management or
  Buy all plots action, `App.turnedDown` plays it when the money did not move
  and the returned note reads as a refusal (`ui/deniedNote.ts`, a pattern such
  as "You need", "Not enough", "... first", "already"). Game code that refuses
  something without a note can call `audio.play('ui.denied')` itself.

### Vehicle, crash and police sounds (`sounds/vehicles.ts`)

`sounds/vehicles.ts` holds every sound with wheels (`vehicles.*`) and the
police and crime cues (`police.*`). Most are driven by
`vehicles/VehicleSounds.ts`, which `Game.step` updates once a frame (after the
listener is set) with a `VehicleSoundFrame`: the driven vehicle and its
`Drive`, the ears' position, `everyone`, and the chasing police (`Crime.pilots()`
while `Crime.status()` is set and not jail). It only listens and never changes
a vehicle, so driving and crashes behave exactly as without sound.

- Getting in (a change of `Game.driving`): `vehicles.doorOpen`, then
  `vehicles.doorClose` and `vehicles.start` after short delays, and the engine
  loop 1.05 s later. A car the game loads into is already running and silent.
  Getting out: `vehicles.stop` and the doors, skipped when the vehicle blew up.
  Door and starter pitch drop for heavy vehicles (`sqrt(1500 / mass)`).
- Engine: one loop per character, `vehicles.engine.<sedan|suv|pickup|boxTruck|bus|semi|superCar>`
  (`engineLoop`: a main wave at the firing note, a triangle sub an octave down,
  a throb at the sub rate on the amplitude, band-passed noise rasp for the
  diesels and the super car). `ENGINES` maps every `VehicleKind` to its loop,
  how far the pitch climbs over a gear (`revs`) and how many gears it pretends
  to have: the vehicles have no gears, so `VehicleSounds.revs` makes them up
  from speed over top speed (gear starts at `(n / gears) ** 1.3`, revs fall to
  0.4 after an upshift, reverse revs to 0.75 at 8 m/s) and adds a little under
  throttle. Pitch is `1 + rpm * revs`; volume follows throttle and rpm. Each
  upshift under throttle plays `vehicles.shift`. The tow truck borrows the box
  truck's diesel (`vehicles.engine.boxTruck`, revs 1.7, 6 gears) and beeps in
  reverse; the starter car borrows the sedan's (revs 2.6, 4 gears, so it
  strains).
- `vehicles.squeal` (loop, made on the first slide and then kept at 0 volume
  when quiet, which frees its nodes): the most of sideways slip over 1.2 m/s,
  hard braking over 9 m/s and handbrake looseness. `vehicles.boost` runs while
  `Vehicle.boosting`. `vehicles.reverseBeep` every second while a box truck,
  bus, semi or tow truck reverses. `vehicles.lights` when the headlights key is pressed
  while driving (`Game.lightUp`). There is no horn: every key is taken.
- Traffic: one `vehicles.traffic` loop (ambience bus) for every moving vehicle
  within 45 m but the driven one, weighted by closeness, speed and mass, placed
  at their weighted middle and pitched by their pace. Parked cars are silent.
- Fire: one `vehicles.fire` loop on the nearest burning vehicle or hulk still
  in flames (`HULK_FIRE`, exported from `Crashes.ts`) within 60 m.
- Sirens: `police.siren` (a sawtooth wail swinging 950 +/- 330 Hz at a random
  0.19 to 0.25 Hz per car) on the two nearest chasing cars within 170 m; a car
  that drops out of that set has its loop stopped.
- Crashes (`crash/impactSounds.ts`, called at the end of `Crashes.react`): one
  sound a frame for the hardest impact over 1.2 m/s, `vehicles.bump` up to 4,
  `vehicles.crash` up to 9 and `vehicles.crashHeavy` (more glass and debris)
  beyond, louder with dv and lower for heavier vehicles; with no such hit, the
  fastest scrape over 4 m/s plays `vehicles.scrape`. `Crashes.explode` plays
  `vehicles.explosion` (range 240 m) scaled by the blast size.
- Police and crime call sites: `Gun.fire` plays `police.gunshot` at the muzzle
  and `police.bulletHit` where a shot hits a police car. `Crime` plays
  `police.taser` when an officer tases the player, `police.coolOff` when a star
  cools off, `police.getaway` when the getaway spot opens, `police.clear` when
  the heat is gone (the last star cooling off, the fixer, the getaway contact),
  `police.cuffs` and `police.cellDoor` (0.9 s later) on arrest and
  `police.cellOpen` when bail is paid.
- Pursuit sounds (`sounds/pursuit.ts`, effects bus): `pursuit.spikes` (five
  quick highpass pops, a thump and a falling hiss, range 90 m) where a spike
  strip hits the driven car, `pursuit.radio` (squelch, two-tone chirp,
  squelch, at the listener) when a roadblock goes up, the `pursuit.alarm` loop
  (a 1180 Hz triangle and 2830 Hz sine chopped at 17 Hz, range 110 m) at a
  robbed jewelry store while its bell rings, and the `pursuit.helicopter` loop
  (low-passed noise thudding at 11 Hz over a faint 430 Hz whine, range 220 m)
  that follows the helicopter. Rendered offline: spikes peak about -7 dBFS,
  the radio -22, the alarm -17 and the helicopter -17 at the source.
- `Downtown` plays `vehicles.showroomRev` when a showroom or special car is
  bought and `vehicles.wrench` on a mechanic repair or rebuild.
- The crime cues, the cell, the showroom rev and the wrench are on the ui bus:
  they fire as a screen opens or while one is open, when the world buses are
  silent. Everything else is effects, but the traffic bed, which is ambience.
- Loop budget: at most the engine, squeal, boost, traffic, fire, two sirens,
  the helicopter and the jewelry alarm, so a chase at its worst holds 9 of the
  10 loop slots; usually 2 or 3.

### Ballpark sounds (`sounds/baseball.ts`)

`sounds/baseball.ts` holds every `baseball.*` sound: the pitch, the bat, the
ball, the gloves, the runners, the umpire, the crowd, the organ and the horn.
Its own blocks are `vowel` (a sawtooth through two band-pass formants, the
umpire and the vendors: stylised, never speech synthesis), `ring` (the foul
pole), `held` (the horn), `organ` (drawbar notes) and `crowdBed` (the crowd
loop). Every sound is heard only: nothing here is read back by a play, and the
only randomness is the engine's own pitch `vary` and the vendors' timing, so
pitches, swings and fielding play out exactly as without sound.

- Observers (`ballpark/`): `ballSounds.ts` (`heard` turns field space into a
  world position by adding `HOME`, `dirtAt` says dirt or grass, `playContact`,
  `callPitch`, `qualityFromExit`, `UMPIRE`), `PathSounds` (follows a batted or
  thrown path from its `step` and the seconds since it started: a bounce on
  `baseball.ball.dirt` or `.grass` louder with the fall, `baseball.ball.wall`
  at the fence and, pitched up, the backstop, `baseball.ball.pole` once within
  0.45 m of a foul pole), `PitchSounds` (`baseball.pitch` at release, bounces
  before the mitt, `baseball.mitt` when the pitch reaches `MITT_Z` (or the
  drill's catch z) unless `struckRecently()`, 400 ms after a contact or a hit
  batter), and `fielding/PlaySounds.ts`.
- `PlaySounds.hear(play)` is called at the end of `FieldingView.draw` and
  `GameView.draw` and reads the `PlayState`: the ball through `PitchSounds` or
  `PathSounds`, new `events` (`catch` plays `baseball.glove`, or
  `baseball.glove.base` for a thrown ball; `throw` plays `baseball.throw`;
  `out` plays `baseball.ump.out` at the bag; `safe` and `score` play
  `baseball.ump.safe` only on a close play: a throw caught in the last 0.6 s,
  the ball held within 5 m of the bag or thrown within 18 m of it), a new
  `diveAt` (`baseball.dive`, delayed to land with the body after `DIVE_AIR`),
  and a bot runner's `baseball.step` every 2.1 m of `along`. A bot runner going
  into second, third or home on a close play plays `baseball.slide` first and
  the call 0.25 s later. The player's own runner makes no steps here.
- Batting: `PlayerSwing` plays `baseball.swing` on release, louder with power.
  `PlayerAtBat.meet` calls `playContact` with `contactQuality` (`swing.ts`:
  the barrel's sweet spot times how square the contact was, 0 to 1) on a hit:
  a ball going back is `baseball.bat.tip`, a swing at power 0.25 or less
  `baseball.bat.bunt` (there is no bunt mechanic), else quality 0.7 up is
  `baseball.bat.barrel`, 0.35 up `baseball.bat.crack` and below that
  `baseball.bat.thunk` (jammed or off the end). `BatterBot` returns the same
  `quality` in its `SwingDecision`, and the pitching drill and the practice
  game play the bot's whoosh, timed to its swing, and its contact. The
  fielding drill has no swing to measure, so it uses `qualityFromExit` on the
  planned exit speed. The bullpen (`BullpenSet`) plays the pitch and the mitt;
  the batting cage has its own `city.cage.*` sounds (`TrainingSounds`).
- Umpire (`callPitch`, at `UMPIRE` behind the catcher): `baseball.ump.strike`
  (louder and higher on strike three), `baseball.ump.ball`, and
  `baseball.hitByPitch` on the batter. Batting practice calls only a pitch not
  swung at; the pitching drill and the practice game call a called strike, a
  ball, strike three (looking or swinging) and a hit batter, never a swinging
  strike before strike three. The game's calls are made in `hearCall`, read
  before `callPitch` (the rules function) changes the count; that function is
  also used by the simulation, so it plays nothing.
- Crowd (`ballpark/crowd/CrowdNoise.ts`, the one `crowdNoise`): `Crowd.update`
  feeds it the attendance, momentum and vendors each frame, and the
  `baseball.crowd` loop (ambience, at the middle of the park) grows from 0.3
  to full volume and brightens with `log10(1 + attendance) / log10(7501)`,
  and a little with momentum; an empty park stops it. While vendors sell,
  `baseball.vendor` calls from a random vendor every 7 to 16 s. `react(kind,
  strength)` plays `baseball.crowd.cheer`, `.groan` or `.roar` scaled by the
  crowd's size; a reaction no bigger than the last within 1.5 s is dropped
  (a roar counts double). `Crowd.follow` passes the practice game's HUD to
  `crowdNoise.follow`, which diffs a `Scoreline`: `baseball.organ.start` and a
  cheer at the first sight of a game, `baseball.organ.inning` 0.8 s after
  every half-inning change, a cheer on a home run scored or a home hit, a groan
  on an away run, and at the final `baseball.horn` with a roar, groan or cheer
  by who won. `walkUp()` (from `PracticeGame.callUp`) plays
  `baseball.organ.up` (a da-da-da-da-DAH charge riff) delayed past any
  `baseball.organ.inning` still playing (`organUntil`), with a small cheer.
  `PracticeGame.settle` adds a roar (or a groan) on a home run, so
  a walk-off home run roars twice over the horn; `hearCall` groans or cheers a
  strikeout and cheers a home walk.
- Loops: only `baseball.crowd`, one at a time; the rest are one-shots. Levels:
  impacts peak around -12 to -15 dBFS at the source before distance, the
  umpire around -18 to -20, the organ and vendors well under the crowd.

### City and on-foot sounds (`sounds/city.ts`)

Every name starts `city.`. Nothing here changes game logic or timing: the
listeners only read state that already exists.
- On foot (`onFoot/Footfalls.ts`, from `Game.listen` after the crowd updates):
  `city.step.pavement|grass|dirt|floor` on each half of the avatar's walk cycle
  (`Avatar.footfalls`, its phase over pi) while on the ground, louder running
  and quiet crouched, at least 0.14 s apart. The surface is `onFoot/surface.ts`
  (`surfaceAt`): floor indoors, pavement on kerbs and roads, the park's lawn as
  grass and its paths and ring as dirt, the fountain's stone as pavement, the
  ballpark lot's infield as dirt and its outfield as grass, grass outside the
  city. Take-off plays `city.jump` (upward speed over 3.8, a jump) or
  `city.dive`; a landing after a fall faster than 3.2 m/s plays `city.land`,
  scaled by the fall, and a dive's landing `city.slide`. Toggling crouch plays
  `city.crouch`; after 3 s of sprinting `city.breath` breathes every 0.8 s.
- Doors and ambience (`city/CityAmbience.ts`, the same call): crossing a
  building's threshold (`Downtown.doorway`, or the ballpark's shelter) plays
  `city.door` for shops, homes, the gym, cages, police and ballpark, plus
  `city.bell` for the store, car store, pizza and sketchy shops. Loops:
  `city.ambience.traffic` and `wind` and birds (`city.ambience.bird`, random
  chirps around you, more by the park) by day, `city.ambience.crickets` and an
  occasional `city.ambience.owl` by night (`Daylight.darkness`); indoors they
  fall and dull while `city.ambience.room` comes up. `city.ambience.fountain`
  sits at the park's center, `city.ambience.stadium` hums by the stands when no
  game is on and no fans are in (then `baseball.crowd` takes over), and `city.pizza.oven` sits behind the pizza counter.
- Shops (`stores/Downtown.ts`): `city.register` when a shelf buy takes money
  (the counter screens keep only `ui.purchase`), `city.grab` on shoplifting a
  shelf, `city.restock` when a truck's delivery lands (and `city.crate` per
  crate in `streets/RestockTrucks.ts`), `city.pizza.doorbell` on a delivery,
  `city.elevator` (ui bus) when the lift changes floor.
- Homes: `city.garage.move` and `city.garage.stop` (`homes/GarageDoor.ts`).
- Ballpark: `city.plot.sold` at the plot's sign (`BallparkManagement`).
- Training (`training/TrainingSounds.ts`, from `Training.update`): the bench's
  `city.training.press` per rep, `clank` as the bar comes down and `rack` at
  the end; the treadmill's `city.training.belt` loop; the cage's
  `city.cage.machine`, `swing`, `crack` (louder for better contact) and `net`
  for a ball not hit.
- Paused screens (ui bus, from `Game`): `city.barber.trim` when the barber
  preview changes cut, `city.barber.clippers` on buying it, `city.map.pin` and
  `city.map.unpin` on setting and clearing a waypoint, `city.map.arrive` on
  arriving.
Outdoors by day only the traffic and wind beds hold nodes (a loop at volume 0
or out of range holds none), and the fountain, stadium, oven and belt only
close by, so with a chase's 7 vehicle loops the 10-loop cap still holds.
`city.ambience.traffic` is the city's distant hum; `vehicles.traffic` is the
moving cars near you.

## Day and night (`app/src/game/time/`, `game/Daylight.ts`)

- `GameClock` (`Game.clock`) is the one game clock: `secondsOfDay`, `day`,
  `elapsed` (game seconds across days), `automatic` and `scale` (1x to 100x,
  `MIN_TIME_SCALE`, `MAX_TIME_SCALE`). A game day takes `REAL_SECONDS_PER_DAY`
  (24 real minutes at 1x, so a game hour is a real minute). `Game.step` calls
  `advance(dt)` only while unpaused; it returns the game seconds that passed
  (0 while `automatic` is off) and calls every `listen` listener
  (`ClockListener`, given that game dt). The scale speeds the clock and the
  owned stores (`Game` listens and calls `Downtown.trade` with store seconds,
  game dt over `GAME_SECONDS_PER_SECOND`, so real seconds times the scale);
  physics, practice time, restock trucks and play time stay real time.
  `jumpTo` (the Day and Night toggle, sleeping at home) sells nothing.
  Mechanics that run on game time should listen here or read `elapsed`.
- Times: `SUNRISE` 6:00, `SUNSET` 18:00, `DAYBREAK` 6:30 and `NIGHTFALL` 19:00
  (where the Day and Night toggle jumps with `jumpTo`, which only moves
  forward, into the next day if needed), `START_TIME` 8:00 for a new game.
  `Game.setNight` is the toggle (N, the Day or Night chip); with automatic on
  the cycle carries on from there, with it off the time stays put.
- `automatic` can only be off in a mode whose `canStopClock` rule allows it
  (Sandbox, from the Sandbox tab's switch). `Game.setAutomaticTime` refuses
  otherwise, and `Game.restore` turns it back on for a Standard save that was
  written with it off, so Standard's clock always runs.
- `time/sun.ts`: `sunDirection` rises in the east (+x), peaks about 60 degrees
  up towards +z at noon and sets in the west; the moon is always opposite.
  `darkness(height)` runs 0 to 1 as the sun goes from 0.05 to -0.15.
- `Daylight` owns the sky dome, hemisphere light, sun light and fog. It
  recolours only when the time changed, blending `NIGHT`, `TWILIGHT` and
  `DAY` by the sun's height into colours made once (no per-frame
  allocation). The sky shader draws the gradient, a haze round the sun (the
  mood's `glow`), the sun disc and the moon disc. The directional light
  follows the sun by day and the moon by night (never flatter than 0.15 up,
  intensity 0 at the swap), and `city.setDarkness` (windows, street lamps,
  vehicle head and tail lights) and `crashes.setDarkness` (smoke shading) fade
  with `darkness` in 0.01 steps. `Daylight.night` (darkness at least 0.5) is
  `Game.night`, `GameStatus.night` and the toggle's label.
- Indoors (`Daylight.shelter`, called every frame from `Game.lightUp` with
  `Downtown.indoors` or `BallparkManagement.sheltered` at the player, or at the
  driven vehicle so a garage counts): interior meshes receive no shadows, so by
  day the sun reaches in and lights them, and at night only the moon (0.25) and
  the dim night hemisphere (0.18) do. Inside, the hemisphere is raised until it
  plus half the sun or moon's intensity reaches `INDOOR_LIGHT` (2) and tinted
  warm white, eased in and out at 4 per second; by day the outdoor 1.1 already
  covers it, so daytime rooms are unchanged. It adds no lights; the street seen
  through the doorway gets the same fill while the player is inside.
  `sheltered` adds the weight room and the executive offices' ground floor
  (`rooms`, field space, under 4 m) to the hall of fame.
- Scene lights, fixed so shaders never recompile: the hemisphere and the
  shadow-casting sun or moon (`Daylight`), the ballpark's 4 spots and office
  point light, the two fire lights in `crash/Effects.ts` and the driven
  vehicle's headlight spot (`vehicles/Headlights.ts`): 10 in all. A new light
  goes in once, at intensity 0 when off, never added or removed at run time.
- The clock is saved as `Snapshot.clock` (`ClockState`: `secondsOfDay`, `day`,
  `automatic`, optional, so an older save starts at `NIGHTFALL` if its `night`
  was set and `START_TIME` otherwise); `automatic` is kept only for Sandbox. `night` is still written. The time
  scale is not saved; it starts at 1x.

- Accounts are optional. `config/getConfig.ts` reads `VITE_API_URL`,
  `VITE_USER_POOL_ID` and `VITE_USER_POOL_CLIENT_ID`; without all three
  `account/AccountProvider.tsx` provides `NO_ACCOUNT` and saving is off.
  Otherwise it wraps `CognitoAuthProvider` from `@chrisbridewell/auth` and
  exposes `useAccount()` (status, email, access token, sign out).
- `api/ProfilesClient.ts` calls the API with the access token;
  `account/useProfiles.ts` keeps the profile list newest first.
- Save while signed out opens `SignInScreen`, then saves: to the profile in
  use, else to a new `Default` when there are none, else the Profiles tab asks
  which to save over or to save as new. Without a save a refresh starts over.
- Autosave (on by default per profile) saves every 60 s, on pause, on Home,
  before switching profile and when the page is hidden (`keepalive`). The last
  profile id is kept in localStorage only to offer "Load <name>" on Home.
- `ui/ControlsPanel.tsx` rebinds up to three keys per `Action` through
  `Input.capture`; mouse sensitivity and invert Y are there too. Controls are
  saved with the profile. Mouse, click, wheel, digits and Esc stay fixed.
- `game/Economy.ts`: money, owned properties, bought special cars, paid
  practice time and the game mode (`mode`, `rules`, `begin`), using
  the prices in `packages/shared/src/economy.ts`. `ECONOMY.md` is the price
  table and must change with them.
- `Game.snapshot()` and the private `restore()` cover the game mode, money,
  ownership, bought special cars,
  practice time, player, camera, vehicle in use, every live fleet vehicle's
  pose, damage, wreck flag and first 12 dents (by `Fleet` creation-order id),
  the bat, the difficulty of each practice (`difficulty` for batting,
  `groundBallDifficulty`, `flyBallDifficulty`, `pitchingDifficulty`) and the `throwMode` (`manual`
  or `automatic`, `THROW_MODES`), the stadium (`StadiumState`: tier, plots,
  facilities, lights on), homes (see Homes), crime (see Crime), night, the clock (see Day and night), minimap, `playerStats` (Strength, Contact,
  Speed, Control, each defaulting to 20), stats and play time. The damage
  fields, difficulties, throw mode and stadium carry zod defaults (25 each,
  manual), so older saves still load. `StadiumState.layout` (default 1) is
  the plot layout; `migrateStadium` moves an older save to `STADIUM_LAYOUT`
  (3): in a layout 1 save west plots bought below Minor Leagues become the
  center field plots, and every built tier is given any plot it now needs (a
  built Space Leagues gets the four plots it took in layout 3).
  Ids use the American spelling (`centerWest`, `centerField`); `legacySpelling`
  (`packages/shared/src/spelling.ts`) preprocesses stored plot ids and roster
  positions so saves holding the older `centre` ids still load.
  The stadium restores last, after the fleet's poses, because rebuilding it
  retires parked vehicles on absorbed plots.
  Traffic is not saved.

- `game/layout.ts`: the grid. 9x9 blocks of 40 m with 14 m roads, centered on
  the world origin: the original 5x5 core (`CORE_BLOCKS`, indices 0 to 4) and
  `OUTER_RINGS` (2) rings round it, indexed from `FIRST_BLOCK` (-2) to
  `LAST_BLOCK` (6). `BLOCK_INDICES` and `ROAD_INDICES` (road k runs along the
  west or north side of block k, so -2 to 7) are what every loop walks.
  `roadCenter` and `blockCenter` are measured from the core, so a core block
  sits where it always has and its `blockTag` stays the same; growing the city
  means raising `OUTER_RINGS`, never re-indexing. `CITY_HALF` (250 m) is the
  half width to the boundary wall. In the core the center
  block is the park and the block east of it is the plaza (crate climb, plank
  bridge with a gap, a 1.3 m tunnel that needs a crouch). `BALLPARK_BLOCKS`
  merges the 2x2 blocks south and south-west of the park into one 94 m lot
  for the ballpark: the roads between them are gone, so road paint, parking
  and traffic routes all skip anything inside `BALLPARK_LOT`.
- `game/City.ts`: builds everything static and the list of `Box3` colliders.
  `bake.ts` then merges every plain mesh into one mesh per material, in the
  root group's own space so a baked group can still be moved (about 45 draw
  calls and 260k triangles for the whole city, about 340k baked vertices);
  trees, lamps and road paint are instanced (about 8k instances).
  - Facades (`city/facades.ts`, `city/paint.ts`): five `FacadeStyle`s
    (render, brick, curtain wall, ribbon windows, panel) with 14
    `FacadePalette`s, painted once into `DataTexture`s: a 512 px colour map
    (window frames, sills, lintels, mullions, glass tinted per pane, curtains,
    brick courses), a 256 px normal map from painted heights (recessed glass,
    raised sills) and a 256 px night map that lights about 45% of panes warm or
    cool, some with blinds half down; `setDarkness` fades it in. One texture
    repeat is 4 bays of 3.2 m by 4 storeys of 3.4 m, with v from the
    building's foot, so storeys line up. A building's facade is weighted by its
    height (low under 12 m, tall over 30 m) and drawn from its own look stream,
    `hashString(`${buildingSalt}:${id}:look`)`; City still makes its one
    shared-stream draw where it used to pick a facade. Store shells
    (`buildings/shell.ts`) map their UVs so their window bays fall where the
    box's did.
  - Exterior (`city/exterior.ts`, `city/Decor.ts`): `dressBuilding` adds, from
    the same look stream, a parapet, chimneys, a water tank, a stair hut and
    plant units on the roof; a plinth, a string course, a cornice and corner
    pilasters on street faces; window boxes, balconies, air conditioners,
    ribbon sunshades, curtain-wall fins and fire escapes (brick, on a street
    face without the door) at the texture's window columns
    (`windowColumns`, `windowFrame`); and the city's awnings (still drawn
    from the shared stream) as striped canvas with a valance. `Decor` writes
    vertex-coloured boxes, beams, quads and cylinders straight into arrays in
    a face's frame, one mesh per layer: `solid` casts shadows, `detail` does
    not and `glow` uses the street-lamp material, so the whole exterior adds
    three draw calls. Parts on the door face's ground floor (door surround,
    step, lamps, canopy, planters, plinth, string course) are tagged
    `entrance:<id>` and collapse with the building's own box in
    `openBuilding` (and come back in `closeBuilding`); `clearEntrance(id)`
    collapses only them. `hasAwning(id)` says whether the door face has a city
    awning. `storefront` dresses a store shell (`Downtown.buildShells`: an
    awning in the store's colour under the sign unless the city hung one,
    lamps, planters clear of a drive-in door) and the police station and
    Sketchy Shop (`Crime`). Decor has no colliders.
  - Trees (`city/trees.ts`): broadleaf, conifer, birch and palm, each one
    instanced trunk mesh and one instanced crown mesh with per-instance
    colour. A spot's kind, size and tint come from its position and a seed
    from `buildingSalt`; street, park and forest spots weight the kinds
    differently. `Trees.hide(index)` takes one out for `clearArea` and
    `clearDoorway`. A seeded RNG
  (`random.ts`) keeps the city the same on every load: the core blocks are
  built first from their own seed in their original order, so their buildings
  never change when rings are added, then the outer blocks and the boundary
  wall and forest (one tree per 8 m of edge) from a second seed.
  `BIG_LOTS` in `layout.ts` (the dealership block 4,0 as one building, the
  mechanic block 3,0 as two half-depth ones) are built as even lots:
  `buildBigLots` builds and takes down the usual buildings first so the shared
  random stream, and every block after it, stays as it was, then builds the
  big lots from their own seed.
  Each block's meshes, colliders, trees and lamps carry a `blockTag(i, j)`;
  `bake` returns the index ranges (`BakedRange`) per tag, and
  `City.clearArea(area, blocks)` collapses those ranges, hides the block's
  instances and road paint inside the `Area`, and returns the colliders it
  took out so the grid can drop them. `Fleet.clearArea` retires parked
  vehicles there.
  `City.clearDoorway(frame, width)` hides the street lamps and trees in
  front of a drive-in door (Downtown calls it for any door 4 m or wider) and
  returns their colliders for the grid to drop.
- `game/Player.ts`: an axis-aligned box resolved one axis at a time against
  the colliders, horizontal moves split into steps of at most 0.25 m (under
  the box's 0.3 m half width) so a sprint or a dive never passes through a
  thin wall. Gravity is 9.81 m/s^2 (the same as the ball and the fielders).
  Steps up to 0.45 m (curbs, benches), coyote time and a jump
  buffer, crouch shrinks the box and stays on while something is overhead.
  Jump and dive are the shared on-foot moves (see On foot): `leaps` is its
  `LeapState`, timed on the player's own clock; the take-off sets
  `velocity.y` to the move's lift and the arc integrates exactly (half the
  gravity step applied before the move), so it matches the fielders' arc. A
  dive overrides the ground velocity through its air and slide and holds
  still while getting up; a jump that lands early (on a ledge) ends at once.
  `ground` is the collider underfoot. `speed` is the Speed stat
  (`runSpeedFactor` on walking, sprinting and crouching, `diveSpeedFactor` on
  the dive). `drift` is horizontal speed carried
  off a vehicle: kept whole through the air (air control acts on `velocity`
  alone, so a jump on a moving vehicle comes down on it) and folded into `velocity` on landing, so ground
  friction bleeds it. `ride()` moves the box by a platform's motion through
  the normal axis collision, so a carry never pushes the player into a wall.
- `game/Ride.ts`: carries the player with the vehicle they stand on, any
  kind, cab or trailer (whichever rect is nearer). `Game` calls `hold()`
  before the vehicles step (snapshots that part's center, y and heading),
  `carry()` before `Player.update` (translates by the part's move and rotates
  the player's position, heading and own velocity about its center by its
  yaw change; the camera's free orbit is left alone) and `land()` after
  (finds which vehicle owns `player.ground`; leaving adds the carried speed to
  `drift`, landing on one subtracts its `velocityAt`, so walking stays relative
  to the vehicle). A crash jolt over 3 m/s throws the rider off with the
  pre-crash speed and a hop; an explosion knocks them off through
  `Game.blast`; a jump of more than 4 m in a frame drops the ride. It zeroes
  `jolt` on vehicles that are not cruising (only traffic reads it, and only
  on cruising cars; traffic also reads `Vehicle.bumped`). A rider is not a traffic obstacle.
- `game/Avatar.ts`: a rounded figure posed procedurally for walk, sprint,
  crouch and air, drawn as one `SkinnedMesh` (one draw call, about 2.4k
  triangles) over ten bones (`avatar/AvatarBone.ts`). `avatar/body.ts` builds
  lathe limbs with ball ends, a shaped torso, a pelvis, a head with eyes,
  brows, nose, ears and mouth, hands with thumbs and shoes; `avatar/hair.ts`
  each hair style, facial hair and the cap. `avatar/skinned.ts` binds every
  part rigidly to its bone and stores a region per vertex
  (`avatar/AvatarRegion.ts`), so `setAppearance` only rewrites vertex colours;
  the geometry is rebuilt only when hair, facial hair or the cap change. The
  joints (`hips`, `torso`, legs, arms) are the bones, so `hand`, `grip`,
  `wear` and every pose keep working as before.
- `game/CameraRig.ts`: orbit camera that ray-casts against the colliders and
  pulls in when a wall is between it and the player.
- `game/ColliderGrid.ts`: the city's static colliders bucketed in 8 m cells,
  so the player, camera and driven vehicle only test what is nearby. `add` and
  `remove` change it at run time (stadium rebuilds).
- `game/vehicles/`: every vehicle.
  - `kinds.ts`: a `VehicleSpec` per kind (sedan, SUV, pickup, box truck, bus,
    semi, semi with a box trailer, super car). `model` names the Sculta model
    drawn for the body (see Vehicle models below; a `TrailerSpec` has its own).
    `parts` is the body's box envelope, which is never drawn: crash slices and
    colliders, kit placement, headlight spots, the police light bar and the tow
    bed are all worked out from it. It is a list of `BodyPart`
    boxes in vehicle space (facing +Z, origin on the ground at the center) with
    a finish (paint, dark trim, chrome, cargo, glass, head or tail light, glow),
    an optional colour override, and optional `topZ`/`topX` spans for the top
    face, which slope or taper the box into a wedge. Plus axles, wheel radius,
    handling, a parking weight and a mass in kg (a trailer adds its own).
    Optional: `toughness` (divides crash and blast damage), `sportWheels` and
    `tuning` (`Tuning.ts`, `Boost.ts`).
  - The super car (`superCar.ts` holds its box envelope, about 45 boxes; the
    `superCar` model draws it): a lime mid-engined wedge with a carbon splitter, front intakes and canards, open
    arches, recessed side intakes under the shoulder, a tinted canopy under a
    black roof, a rear wing on uprights with endplates, a finned diffuser,
    twin exhausts, LED headlights and a taillight bar, and cyan glow strips
    along the sills. Its sport wheels are hollow tyres round recessed
    five-spoke rims with a brake disc and red caliper behind the spokes (the
    brake sits on the steering pivot, so it steers but never spins). 1400 kg,
    toughness 1.8, parking weight 0 (never parked at random, never in
    traffic). Its `tuning`: top speed 48 m/s (sedan 32), acceleration 17
    (10), brakes 38 m/s^2 (16), steering 0.72 rad eased at 6/s (3), and
    stability 0.8, which turns off the power slide, speeds up traction
    recovery and damps slip and impact spin, so it only slides on the
    handbrake. `cornering` 75 m/s^2 caps its yaw rate at speed so it never
    snaps round. Boost (Shift, or the held Boost button on touch, only in a
    vehicle with a boost): acceleration 30 and top speed 66 while the meter
    lasts (4 s full, 7 s to refill, and an emptied meter waits for 25%
    before it fires again); speed over the normal top speed then bleeds off at
    6 m/s^2. Boosting raises `boostGlow`, which brightens its own clone of the
    glow material, widens the camera's field of view by up to 11 degrees, and
    `Crashes` blows short blue-to-orange `LOOKS.boost` flames out of both
    exhaust tips. Smoke and fire start over its engine at the rear.
  - `model.ts`: `bodyGeometry` turns a spec's model in a look, plus the
    box-built kit and underglow from `carStyle.ts`, into one geometry per
    material layer, painting with vertex colors so every vehicle shares five
    materials (the glass material is white and its pieces carry their color,
    darkened for tint; glow is unlit). `staticGeometry` adds the wheels for a
    model that never animates and `trailerStaticGeometry` draws a trailer's
    model. A `ModelDetail` picks the model: `lite` (parked and traffic cars,
    with 10-sided tires), `full` (a live car with turning wheels) or `dent`,
    which cuts each kit box into `DENT_CELL` (0.42 m) pieces and uses the model
    split until no edge is longer than a cell's diagonal, so a dent has
    vertices to move. `charredMaterial` replaces a wreck's glass, lights and glow.
  - Vehicle models: each `VehicleModelName` (`vehicleModelNames.ts`) is a
    Sculta source in `models/vehicles/<name>.sculta` at the repo root and a
    GLB in `app/src/assets/models/vehicles/`, which Vite fingerprints so the
    deploy's year-long immutable caching stays safe. `scripts/build-models.sh`
    rebuilds every GLB with `npx -y sculta-3d@0.4.6 eval --scene --out`, plus
    a `<name>-lite.glb` from a copy of the source with Sculta's `decimate` on
    the heavy parts (wheel wells to a tenth, parts of 90 or more triangles to
    a quarter, 60 to 89 to a half; built with `--no-strict`, since decimating
    can leave a part self-intersecting). A lite model is 430 to 870 triangles,
    a full one 1,500 to 2,400.
    Sculta is GPL-3 and only used offline: it is in no `package.json` and the
    game ships the GLBs alone. Model conventions: Sculta's +X is the front, Y
    across and Z up (exported y up to glTF, then turned so the front is +Z),
    ground at 0 and the origin mid-length, no wheels (the game draws them at
    `wheelSpots`), the box envelope's footprint and heights, and materials
    named after a finish (`paint`, `dark`, `chrome`, `cargo`, `glass`,
    `headlight`, `taillight`, `glow`) or `fixed` (`modelMaterials.ts`). In
    game, `paint` takes the car's paint, `dark` the player's accent color,
    `fixed`, `chrome`, `cargo` and `glow` keep the material's color, `glass`
    keeps it darkened by the tint, and the lights use the shared lamp
    materials. A material's roughness and metalness are ignored: the layer's
    shared material, and for the body the paint finish, decides them.
    CloudFront does not compress `model/gltf-binary`, so the GLBs travel at
    their file size.
    - `vehicleModels.ts`: `modelPieces(name, detail)` reads the scene that
      `loadModels()` (see Prop and item models) parsed at startup, so it is
      synchronous, and converts it on first use. A model is kept as one `ModelPiece` per glTF
      material (`modelPieces.ts` `scenePieces`); colors stay in three's
      linear working space, the same space the game's hex colors are
      converted into.
    - `tessellate` halves each triangle's longest edge until no edge is longer
      than the limit. Whether an edge is halved depends on its length alone, so
      both triangles on an edge split it at the same points and a dent never
      opens a crack. Split pieces are cached per model; a split model is 3.6k
      to 35k triangles (the box trailer's long flat sides split the most).
  - Prop and item models: `models/props/` (`streetLamp`, `bench`, `fountain`,
    `helicopter`, `battingHelmet`, `waterJug`) and `models/items/`
    (`<kind><index>` for glove, bat, grocery, jewelry, mechanic and pizza, 0 to
    7, the `STORE_ITEMS` index) build to `app/src/assets/models/props/` and
    `items/` with no lite level. Their Sculta axes are X = game x, Y = minus
    game z and Z = up, so the exported GLB is in game axes with nothing turned;
    every material's color is drawn as-is as a vertex color, except materials
    named `glow` (drawn with the game's lamp material) and `water`. Origins:
    a prop's base or the curb top at its center, an item at its old wall
    origin facing +z with its back on z = 0.
    - `models/models.ts`: `loadModels()` fetches and parses every GLB under
      `assets/models/*/` (vehicles, lite vehicles, props, items) once with
      `GLTFLoader`; `App` awaits it before building the `Game`, the overview
      capture before building its city and Home's flat-map fallback before
      building one, so nothing drawn from a model is built before it.
      `modelScene(file)` returns a parsed scene by its path, such as
      `props/bench`.
    - `models/modelLayer.ts`: `modelLayer(file, layer, { parts, colors })`
      merges a model's meshes on one layer (`solid`, `glow` or `water`) into
      one non-indexed geometry of positions, normals and colors, optionally
      only some top-level parts (a part with several materials loads as a
      group, so whole parts are matched) and with some materials recolored.
    - Uses: `City` instances each street lamp as the `solid` layer on
      `decorMaterial` (casting shadows) and the `glow` lantern on
      `lampMaterial`; benches and the fountain's stone are `decorMaterial`
      meshes baked with the decor, the fountain's water and spray keep their
      own translucent material. `Helicopter` draws the hull, `rotor` and
      `tailRotor` parts on one vertex-colored material, each rotor moved to
      its bounding box center so it spins about its own hub (y for the main
      rotor, x for the tail). The dugout helmets recolor `pad` to the tier's
      `dugoutStyle.pad`; they and the cooler jug draw on `DugoutKit.colored`
      (a model mesh cannot share a box's material, since bake can only merge
      geometries with the same attributes and boxes carry uvs). `items.ts`
      caches `itemGeometry(kind, index)` from `items/<kind><index>`.
    - Budget: a street lamp is 120 triangles (6-sided), a bench 444, the
      fountain 2,232, the helicopter 1,944, a helmet or jug 300 and an item
      132 to 396. A city's 800 to 930 lamps are about 100k triangles, its
      benches about 17k. Item GLBs are 764 KB in all and props 191 KB.
  - `Vehicle.ts`: pose, oriented rects (`Rect`, `rectMath.ts` for the
    separating-axis test) and AABB collider slices about 1.1 m long whose
    heights follow the body, so the player can climb onto a hood or a trailer.
    `drive()` is a bicycle model (steer angle eased and reduced with speed)
    with a towed trailer that follows its kingpin and is clamped short of a
    jackknife. Above 5 m/s the handbrake drops `traction` (less for long
    vehicles), which lets the body keep its momentum while it turns, so the
    sideways part becomes `slip`, the yaw gets stronger and the pivot moves
    forward; traction comes back when it is let go, more slowly while
    throttle and steering are held for a power slide. `drive()` itself
    never checks for hits; `crash/` resolves them after every substep. It adds
    `spin` (yaw from impacts) and slows top speed, acceleration and steering
    with damage (`damage.ts` `wear`), plus a pull to one side. `coast()` moves
    a vehicle nobody drives: braked as if parked, with sideways and spin grip,
    keeping its world velocity while it turns. The trailer's axles always roll
    towards wherever the hitch went, so a shoved rig swings its trailer.
    `dent()` crumples the cab or trailer near a world point (`crumple.ts`); the
    first dent rebuilds it at the `dent` detail, so traffic, parked and
    undamaged cars draw the lite or full model and `repair()` goes back to it.
    `attach()`ed pieces (the police light bar) stay on through every rebuild.
    `scorch()` darkens the paint, `wreck()` makes the charred hulk (flat tyres,
    dark glass, a hop when it blows), `restoreDamage()` replays saved dents.
    `rects` and `cabRect` are cached objects updated on every move.
  - `Fleet.ts`: parks vehicles along every curb by weighted kind (about 45%
    filled, about 580 in all), with a fixed showcase on the road south of the park: sedan, SUV,
    pickup and box truck on the north side, semi and bus on the south side, and
    a semi with a trailer one block east. The curb in front of the ballpark
    entrance is kept clear, except for one super car parked on it east of the
    entrance, across the road from the spawn and facing east along the empty
    curb. Creation order is the save id, so it is fixed: the showcase, the
    core curbs (roads 0 to 5 along blocks 0 to 4, in their original order),
    the super car, then the outer rings' curbs. Saves from before the super car
    or the outer rings existed keep their `Fleet` ids. In Standard an unbought
    super car is taken off the street (`Fleet.retire`, which keeps its id) by
    `Downtown.placeSpecialCars()` after a load; `Fleet.summon` brings it back
    as a live vehicle at a spot. Parked vehicles are `baked`; anything that hits
    or shoves one wakes it first. `nearest` skips burning vehicles and wrecks.
    Lists: `ordered` (private, creation order, so `byId`/`idOf`; retired
    vehicles keep their place), `present` (what `all` returns: everything in
    the world now, for collisions, getting in, homes and the mechanic bay),
    `live` (woken or adopted models) and `extras` (traffic that pulled over and
    parked: live, in `all`, no id, never saved; `saved()` is `live` without
    them and without `staged`, the parking garage cars). `nearest(x, z, y)`
    skips vehicles more than 2 m above or below. `seeded` is the city's own count, the ids that are the same in
    every game. `ofKind` finds a seeded vehicle by kind even when retired (the
    super car). `adopt` appends a bought or restored car; `keep` gives an
    extra or a stolen loose car an id when the player claims it. `retire`
    calls `onGone` (Game wires it to `Crime.forget`).
    - Traffic parking: `canPark` allows it while fewer than
      `MAX_PARKED_TRAFFIC` (16) extras are parked, and past that retires the
      oldest extra more than 220 m from the player. `spotFree(x, z, heading,
      length, width)` wants the spot inside one curb strip (`onCurb`: 5.6 m off
      a road center, within 16.5 m minus half the car of a block center), off
      the ballpark lot, outside every `clearArea` area (kept in `cleared`, so
      driveways and absorbed plots stay empty) and the showcase and kept-clear
      curbs, and its rect (car plus 0.3 m a side, 1.2 m each end) touching no
      `present` vehicle and nothing `blockers()` returns (police, stolen
      cars and restock trucks). `park` takes the stopped traffic car as an extra. Its model stays
      the baked-wheel one (4 meshes) until `wake` calls
      `Vehicle.articulate()`, which rebuilds it with turning wheels and keeps
      its dents and scorch.
    - `cull(x, z)` hides live models more than 300 m from the player (past the
      fog's 280 m far end); `Traffic.cull` does the same for traffic.
  - `SkidMarks.ts`: a ring buffer of instanced streaks under the rear
    wheels whenever the driven vehicle slides. `FleetMesh.ts` merges the parked
    vehicles into one mesh per layer for each of 3x3 patches of the city (about
    45 meshes, about 488k triangles and 1.46M vertices in all with the lite
    models; the box bodies before them were 327k triangles), so the camera and the sun's small
    shadow box cull the far patches; getting into one zeroes its vertex range
    and swaps in a live model with spinning, steering wheels, which stays live.
  - `Headlights.ts` (`Game.headlights`): the player's car's lights. `attach` on
    getting in (on if `Daylight.night`), `detach` on getting out. Until the
    player presses the `headlights` key (H) or the touch Lights button
    (`Input.pressHeadlights`, read once a frame in `Game.lightUp`) they follow
    night and day; after a press they stay as set for that drive only (not
    saved). One `SpotLight` with no shadow (12, range 40 m, cone 0.36 rad,
    penumbra 0.7, decay 0.5, aimed at the road 14 m ahead) at 0.25 of full by
    day, two additive vertex-faded beam cones (7 m, flattened, `fog: false`) and
    two halo sprites that show only with `darkness`, all in one group placed on
    the vehicle's pose each frame. Lamp spots come from the spec's front
    `headlight` box parts (a bus's sign excluded) raised by the ride height,
    refitted when `look` changes. `Vehicle.setLamps(level)` gives the live model's lenses their own
    clone of the headlight material (kept across `restyle` and `repair`); null
    hands them back to the shared one, which every parked and traffic vehicle
    uses and `setVehicleDarkness` fades on at dusk. `GameStatus.headlights` is
    the state while driving, null on foot.
- `game/Traffic.ts`: sedans, SUVs, pickups, box trucks and buses on four
  rectangular loops in both directions, driving on the right: the core's edge
  roads (0 and 5, detouring by road 7 past columns 4 and 5, since Minor
  Leagues and up pave road 5 and Space Leagues road 6 behind center field;
  `EDGE_LOOP`), roads 1 and 4 by 1 and 3, roads 2 and 3 round the park, and
  the outermost roads (-2 and 7). `ROUTES` gives each loop its count each way
  (5, 3, 1 and 7: `TRAFFIC_CARS`, 32 in all, up from 20), spread evenly by
  distance round the loop (`pointAt`), the other direction offset by half a
  gap. Budget: traffic models are baked-wheel lite models (`build(false)`, 4
  or 5 meshes, the body and glass casting shadows); the mix averages about 820
  triangles, so 32 cars are about 26k triangles and 140 meshes, plus up to 16
  parked extras (about 13k, 70 meshes) and up to 6 tow trucks (about 2,530
  triangles and 11 meshes each). Every number that tunes traffic is
  `TRAFFIC` (`traffic/tuning.ts`), which the city wiki article reads.
  - Cars (`traffic/MovingCar.ts`): `s` is metres round the loop's `Lane`
    (`traffic/Lane.ts`, the loop's polyline by arc length, `at`, `project`,
    `toCorner`). The body is posed on a chord: two points `axleShare` (0.3) of
    its length either side of the middle both sit on the lane and the heading
    is the line between them, so a bus's nose and tail stay in its lane round
    corners. `footprint(travel)` is where its body will be after driving
    `travel` metres more, along the lane or into its curb spot.
  - Planner, each frame in `update(dt, others, walker, driven, viewer)`, for
    cars on their route. Traffic and `others` (live fleet vehicles, restock
    and tow trucks, crime vehicles) go into a `VehicleGrid` (16 m cells) so
    every check only looks at vehicles close by.
    - `sweep`: the car's own footprint every 1 m (`lookStep`) along its path
      for 22 m (`lookAhead`), 0.35 m wider a side (`sideMargin`), against the
      other vehicles' rects and the player on foot (the `walker` point within
      `walkerStop`, 6 m). The first hit is its `blocker`. The room left is
      that distance minus 2.5 m (`stopGap`) plus 0.8 s of its speed
      (`headway`), and its speed is capped at `sqrt(lead^2 + 2 * 4 * room)`
      (`comfortBrake`, with `lead` the blocker's speed along its heading), so
      it follows, slows and stops behind anything round corners too. A
      vehicle already overlapping the body counts only when it is ahead of
      the car's middle. `hard` (no room left) brakes at `emergencyBrake`;
      `held` marks a car stopped by something standing in its path.
    - `foresee`: its body every 0.25 s (`yieldStep`) for 3 s
      (`yieldHorizon`) at its speed, at least 5 m/s (`probeSpeed`, 0 when
      held), grown by 0.5 m (`yieldMargin`).
    - `giveWay`: for every vehicle within 40 m (`yieldRange`) not in its own
      lane ahead or behind (`following`), not driven by the player, not held
      and not blocked by this car, whose future (a moving non-traffic vehicle
      over 1 m/s is extrapolated from its velocity) meets its own, `yields`
      picks exactly one of the two to give way: the one taking a junction
      boldly goes, then the one already in the other's path, then the one
      not `queued` (a car behind something standing in its path could not
      clear the junction, so it waits outside it), then the earlier arrival
      at the meeting point (over 0.25 s apart, `yieldTie`), then the older
      car (lower `id`). The one that yields stops short of where their paths
      first meet; its blocker's future path is kept clear the same way. A car
      that has stood giving way for 4 s (`jamLimit`), not queued, takes the
      junction for 2 s (`boldFor`).
    - `untangle`: a ring of cars each blocked by the next (up to 6) that has
      stood for 1 s (`tangledFor`) is broken by its newest car with 1.5 m
      clear behind it (`reverseRoom`, not pulling over), which backs up at
      1.5 m/s (`reverseSpeed`) while that room lasts and then holds still for
      3 s (`deferFor`), counted as held so nothing waits on it.
  - Knocks: any contact with another vehicle (`Vehicle.bumped`), a jolt over
    0.5 m/s (`knockDv`), fire or a wreck knocks a car off its route, and the
    crash physics moves it. Once it has been still for 2.5 s (`settle`) it
    pulls back into its lane (easing the sideways offset away) if it is
    within 3.5 m of its route, facing the same way, not on fire, and the lane
    spot plus 10 m behind it (`rejoinBehind`) hold nothing moving over 1 m/s;
    every second it cannot counts as stranded. A
    wreck older than 25 s or a car stranded for 40 s is removed once the
    player is 70 m away from it. Smoking cars limp along at 6 m/s.
  - Refill: once a second `fillGap` puts one missing car back on the first
    loop that is short, at a random point at least 70 m from the player, 16 m
    (`spawnClearance`) from any traffic car on any loop (loops share lanes:
    road 7 carries the edge and outer loops, road 3 two loops) and 8 m from
    any other vehicle's body (6 tries); at the start each car moves 4 m on,
    up to 12 times, until it is 16 m from the others. Cars go
    missing when they park, are hijacked (`hijack` rebuilds the model with
    turning wheels and hands it over), are towed (`towable()` gives knocked
    cars that are wrecked or stranded for 2.5 s, with a `release` that
    removes them) or are cleared as above.
  - Parking: each second a car in its lane, not held and not slowed under
    1 m/s, has a 1 in 90 chance (`parkChance`) to look for a curb spot 16, 22
    or 28 m ahead on its current street, at least 8 m plus half its length
    before the corner, if `Fleet.canPark` allows, `Fleet.spotFree` finds the
    spot clear and no other car is pulling into it; buses, smoking cars and
    cars still easing back into their lane never park. `PullOver`
    (`traffic/PullOver.ts`) moves it straight on while easing it 3.35 m
    sideways (`PARKING_OFFSET - LANE_OFFSET`, smoothstep) with the heading
    turned along the curve, slowing at 2.5 m/s squared to stop at the spot;
    then `Fleet.park` takes it. Its footprint follows the curve, so cars
    behind wait for it like any car ahead, and one held up 6 s
    (`pullGiveUp`) pulls back into its lane instead.
- `streets/TowTrucks.ts` (`Game.tows`, its own `RoadGraph`): tow trucks
  (`towTruck`, 7.8 m cab and flatbed, mass 6,500 kg, an amber beacon, colours
  yellow, white, red, blue) that are never parked. Every number that tunes
  them is `TOW_TUNING` (`streets/towTuning.ts`), which the city wiki article
  reads. A drive-through starts every 60 to 150 s (`passEvery`) on
  `RoadGraph.pass`: a route between two random edge intersections, in and out
  45 m off the map.
  - Dispatch, every 2 s (`scanSeconds`), reads `Game.towTargets()`. A target
    is due once first seen 20 s ago (`dispatchDelay`), or 5 s while 3 or more
    targets are waiting (`pileUp`, `pileUpDelay`). Every free truck (running,
    no target, nothing on the bed, a drive-through included) claims the
    closest due unclaimed target (`claim`: a route from its position to one of
    the 4 nodes nearest it, ahead of it preferred, then `RoadGraph.route` to
    the stop and the exit half of `RoadGraph.tour`). Then, while fewer trucks
    hold a target than `ceil(due / wrecksPerTruck)` (2), capped at
    `maxTowJobs` (5), one new truck per scan comes for the oldest unclaimed due
    target from the nearest edge (`RoadGraph.tour`). No new truck at all while
    `maxTrucks` (6) are running or 8 exist with the knocked-out ones
    (`KNOCKED_SPARE`). A claimed target that is not a target for 8 s
    (`lostAfter`: driven off, pushed and still moving, cleared) is dropped and
    the truck is free again. A target with no route at all is marked
    unreachable for good.
  - The stop is `RoadGraph.stopNear` within 14 m (the nearest street with the
    wreck on the right, 5.5 m past it and 11 m clear of the corners), else
    within 120 m (`FAR_REACH`). At the stop, with the bed (`TOW_BED`, top
    1.25 m, center 1.3 m behind the truck's) farther than 11 m (`hookReach`)
    from the wreck, `pullUp` splices in an off-road waypoint that leaves the
    wreck 3.4 m beside the bed and makes it the new stop. The truck also
    hooks early when its own wreck is in the lane ahead and in reach
    (`reached`). While its wreck is not a target (still rolling) it waits at
    the stop, rechecking every 0.5 s.
  - Driving: cruising, so it passes through walls; other vehicles, cruising
    ones included, collide with it.
    `blocker` looks 7 m ahead in its lane through the obstacle points (its own
    wreck left out). The player, on foot or their car, is always waited for
    (so a truck can still be carjacked). Anything else is waited for 2 s
    (`pushAfter`), then shoved through at 4 m/s (`pushSpeed`): wrecks and
    parked cars take the collision and are pushed, and a traffic car it
    touches is knocked off its route and pushed the same way. A truck is knocked out (stops for good, swept 150 m from the
    player, its claim dropped) only when wrecked or burning, by a jolt over
    0.5 m/s while the player's car is touching it, or by a jolt over 6 m/s
    (`BLAST_DV`, a blast). Damage from anything else is undone each frame
    (`TowJob.health`), so bulldozing never sets it smoking.
  - Stuck: `stalled` tracks the closest it has come to its next waypoint; no
    1 m (`stuckProgress`) closer in 15 s (`stuckSeconds`), not counting time
    waiting for the player, calls `unstick`. On the way in it needs its wreck
    to be a target right now (else it tries again each second): `load` puts
    the baked copy straight on the bed and `release`s the wreck. Either way the
    truck jumps to a `safeSpot` (`TowSpot`): points every 8 m along its path
    from the next waypoint (the one after the stop on the way in), clear of
    obstacle points by 7 m, other tow trucks by 10 m and the player by 20 m,
    the first one outside the camera frustum or 220 m away (`TowWatch.camera`)
    preferred, else the first clear one. With none clear it vanishes if the
    player cannot see it, and otherwise tries again a second later.
  - Hooking `release()`s the target and puts a baked-wheel copy (same spec,
    paint, look, damage and dents) in its place, winched in 3.5 s along a
    smoothstep arc with a 1.1 m hop onto the bed, turning to the truck's
    heading, with a `THREE.Line` cable from the winch; `vehicles.bump` plays
    as it lands, and after 1 s the truck drives off the map, where both are
    disposed. `nearest`/`hijack` let the player steal a truck with an empty
    bed (street value $14,000); the claim goes with it.
  - Maps: `markers()` (`TowMarker`) feed `Minimap.tows`; `mapPoints()` adds a
    `towTruck` point per truck to the city map with what it is doing.
  - `Game.towTargets()`: vehicles standing still, not burning, a wreck only
    once its hulk fire is out (`HULK_FIRE`), not driven, not the super car,
    no trailer, at most 7.6 m long (`maxTowedLength`: buses and rigs are
    left), not in an owned garage (`Homes.garaged`) and not inside a store or
    home (`Downtown.indoors`, so the mechanic bay is safe). From the fleet:
    wrecks, and cars that are not the player's with damage at `SMOKE_AT` or
    more; the player's own are towed only as wrecks, and `release` marks the
    record `lost` before `Fleet.retire`. From traffic: `Traffic.towable()`.
    From crime: idle stolen loose cars that are wrecked or smoking.
- `Game.ts` runs walking or driving. Walking near a vehicle's cab shows a
  prompt and E gets in; driving uses W and S for throttle and brake (reverse
  once stopped), A and D to steer, Space as a handbrake that drifts and, in
  the super car, Shift to boost (the HUD shows a cyan boost meter beside the
  vehicle health). The
  camera pulls back with the rig's length and swings behind the direction of
  travel when the mouse is still. E
  under 4 m/s gets out on the driver's side, else the other side, behind, in
  front or on the roof. While the vehicle burns the prompt says so and E bails
  out at any speed, leaving it rolling. `stepVehicles` updates traffic, then
  hands the driven vehicle's controls to `Crashes.simulate`.
- `game/Minimap.ts`: `drawCity` draws the city from above once (blocks, buildings from
  the tall colliders, the ballpark and any absorbed plots passed as lots;
  `redraw` repaints it after a tier change) at 3 px a metre out to 12 m past
  the wall (about 1570 px square), then each frame crops it into a round
  map that turns with the camera, with vehicles, the player's arrow and N, E,
  S and W round the rim. Tow trucks (`tows`, from `TowTrucks.markers()`) get
  a beacon dot over their body, flashing amber every 0.4 s (grey once
  knocked out); a working one out of range is pulled in to the rim. M or the Minimap chip hides it. `paintCity` is that
  drawing in world metres onto any transform, shared with the city map, and
  `layout` (`CityLayout`: the tall building boxes, the absorbed lots and a
  `revision` that bumps on every `redraw`) is what both maps and the road
  graph are built from. While a destination is set it also strokes the route
  ahead and pins the destination, pulled in to the rim when it is out of range.
  `pins` (store building dots, set once from `Downtown.pins()`) draw over the city.
- `game/ballpark/`: a baseball field on its own lot in the city, home plate
  15 m in from the lot's north edge with the field opening south. It starts as the
  simplest level of a park meant to be upgraded towards a stadium later, so
  `BallparkField.ts` builds each piece (skinned dirt infield and mound, chalk,
  an 8 ft outfield fence, side fences, a 6 m backstop, the board, the bat
  rack) in field space (`field.ts`: origin at
  home, +Z to center field, +X to third base) and new pieces such as stands
  or lights slot in the same way. Bases (0.7 m) and the mound (3.9 m radius at regulation)
  are drawn larger than regulation so they read from the game camera; first
  and third sit wholly in fair territory with an edge on the foul line and
  their outer corner at the base path's mark.
  - The infield's size is the live shape's `bases` (the base path): Sandlot
    60 ft, High School 70, College 80, Minor and Major Leagues 90, Space
    Leagues 110. `setFieldShape` sets the live `BASE_PATH`, `INFIELD_SCALE`
    (against regulation's 90 ft, `REGULATION_BASES`), `MOUND` (60.5 ft at
    regulation, about 74 ft at 110) and moves `PITCHER` and `SHORTSTOP` in
    place; it returns true when the size changed, and Ballpark Management then
    stops every practice (`Ballpark.stopPractices`). `BallparkField` scales the
    infield arc (95 ft from the rubber at regulation), the mound, the base
    paths and cut-outs and the home circle by `INFIELD_SCALE`, and so does the
    minimap. The plate, the batter's boxes and the stance stay regulation,
    since the batter, the bat's reach and the strike zone do not change.
    `pitchRelease` is the release point off the mound in use, and
    `pitchFromMound` (`pitching.ts`) throws every mound pitch (batting,
    fielding and pitching practice) from it at the planned speed times
    `INFIELD_SCALE`, so a pitch takes as long to reach the plate on any field
    and each difficulty plays the same (the bot batter's first expected speed
    scales too).
  - The fence follows the live `FIELD_SHAPE` (`FieldShape`: center and line
    depths, a side wall's half width and how far the walls along the foul
    lines stand off them; `Infinity` leaves a wall out), set by
    `setFieldShape`, which also moves `CENTER_FIELD`. The lot's shape is 250 ft
    to center squared off at the lot's sides (206 ft poles); Minor Leagues is
    361 ft and 269 ft, Major 400 ft and 330 ft, Space 500 ft and 400 ft.
    `FieldShape.openings` puts a 3 m walk-through gap (with gate colliders
    that only stop a carried bat, `BallparkField.gates`) in both foul
    territory walls at each distance down the lines, out to the lower deck. `fenceReach(x, z)`,
    `fenceNormal`, `fenceLine`, `sideWall` and `foulPole` read it, so the
    fences, ball flight, home runs, fielders, drills and minimap all follow
    the tier. `fenceNumbers.ts` paints the distance in feet (`feet`, to the
    foot) on the fence's inner face down each line (1.5 m fair of the pole point from `FIELD_SHAPE`, room for a bigger pole), in
    the power alleys (30 degrees off center), the gaps (15, left off when they
    read the same as both neighbours, as on the 250 ft arc) and in center,
    read from `fenceReach`. It is one mesh with a digit atlas painted on the
    wall's own colour (the cap colour glowing for a `capGlow` tier), each digit
    a quad whose edges sit on the wall line, built in `buildFence`, so it is
    rebuilt with the field on every tier change. It adds no collider.
    `FieldLook.infield` is `grass` for College, Minor, Major and Space
    Leagues (dirt only on the base paths, cut-outs and mound) and `dirt`
    for the rest; Space adds `edgeGlow`, a glowing line round each cut-out and
    the mound and down both edges of every base path.
  - Foul poles (`foulPoles.ts`, `FieldLook.pole`, a `FoulPoleStyle`): each
    pole stands centered on its foul line, pushed out along the line just far
    enough to clear the wall (`clearance` tests a circle round it against
    `fenceReach`), so it follows every `FieldShape`. They grow from a bare 12 m
    pole (Sandlot) to painted, screen-finned (fin on the fair side, above the
    fence, facing home), a 25 m pole with a lit lamp top (Major) and a glowing
    29 m pole with bands and a beacon (Space). Each gets a player collider;
    ball flight never reads them, so fair, foul and home runs are unchanged.
  - `Ballpark.ts`: the bat (on a rack, carried in the right hand, or set
    down wherever E is pressed). Before dugouts the rack is the field's own by
    home; with dugouts `setRacks` takes each dugout's rack (`BatRack`), one bat
    in each, and the field rack is hidden. E by any rack picks up its bat or
    puts the carried one back; picking up another rack's bat returns a bat
    left on the ground to its rack.
    `Ballpark.ts` also has the board and the batter's box. The board
    (E opens it, E closes it) has three screens, each with a heading and a note
    line (`BallparkHud.boardTitle`, `boardNote`). The main screen: 1 Purchase
    practice time ($50 for 10 more minutes on the one clock every practice
    uses; hidden once the field is owned, when practice is free), 2 batting
    practice, 3 ground ball practice, 4 fly ball practice and 5 pitching
    practice (each starts or stops that practice, stopping any other, and is
    disabled while there is no time), 6 Difficulty, 7 buy the ballpark (until
    owned; once owned, 7 is the next season game, opening the `season` screen
    with the same position keys and Play entire game toggle as the game
    screen), 8 Play a practice game (End practice game while one is on, End
    season game during one, which simulates the rest; see Practice game) and,
    once owned, 9 Ballpark Management (see below). The Difficulty
    screen keeps the board open: 1 Batting, 2 Ground balls, 3 Fly balls and 4
    Pitching pick which practice the steps change (the picked one is
    `BoardOption.selected`, drawn gold) and show each one's level of 100; 5 to
    8 change it by -10, -1, +1 and +10 (a batting step that changes the bat's
    size says so in a notice); 9 switches throwing between Manual and
    Automatic (see Fielding); 0 goes back (`Input` reads digits 0 to 9). The bat model (`bat.ts`, `reshapeBat`)
    follows the difficulty's `BatShape`, wherever it lies. Carrying the bat into the
    right-handed box locks a stance, and the stance's `view` (`CameraView`)
    puts the camera at catcher's eye (0.95 m up, 1.25 m behind the plate's tip)
    looking at the zone's center on the contact plane, so the pitcher stands
    behind the zone and the pitch comes straight in. `CameraRig.update` eases
    onto a given view and back to the orbit over 0.45 s; wheel zoom and look
    are ignored in the stance, and the batter stays visible on the left. Walking
    steps out only once movement keys held on the way in have been let go
    and the stance has been held for 0.5 s (`walkLocked`, which `Game` also
    uses to keep the player still); the box has to be left before it locks
    again. While the bat is carried an invisible wall closes the entrance.
  - Difficulty is 1 to 100 (`MIN_DIFFICULTY`, `MAX_DIFFICULTY`,
    `DEFAULT_DIFFICULTY` 25 in `packages/shared/src/snapshot.ts`), one level
    per practice, saved in the snapshot; `difficultyLevel` maps it to 0..1 for
    every practice. For batting `difficulty.ts` turns it into the fastball speed (24 to
    42 m/s), the swing's load time (`chargeTime`, 0.58 to 0.2 s from no power
    to full and the same back down), the bat's size (`batScale`: a barrel 2x
    up to difficulty 25, 1.7x to 50, 1.35x to 75 and the regular bat above)
    and `planPitch`, the
    pitcher's choice: at 1 nearly all fastballs down the middle, at 100 about
    half fastballs with curveballs and changeups, corners and chase pitches
    (about 64% strikes). Only pitch choice and location are random.
  - `pitching.ts`: `PITCHES` (fastball, sinker at 0.97, slider at 0.88,
    changeup at 0.86 and curveball at 0.78 of the fastball, each with rpm and
    a spin axis for a right-handed pitcher; batting practice throws no sinkers
    or sliders) and `throwPitch` (an optional share of the full spin, which
    `PitchPlan.spin` carries), plus `crossing`, the ball and velocity at the
    contact plane, which flies the pitch with gravity, drag and
    Magnus at 480 Hz, re-aims the release velocity until it crosses the
    contact plane (`CONTACT_Z`) at the planned spot, bounces it on the dirt
    and runs it to the backstop. It also makes the call and the marker spot.
  - `zone.ts`: `ZONE` (the plate's width, 0.48 to 1.08 m high). `callPitch`
    finds the nearest the ball's center comes to the plate's pentagon prism
    (ternary search per path segment, exact because the distance is convex)
    before any bounce; within `BALL_RADIUS` is a strike.
  - `BatShape.ts`: the bat's dimensions from the sweet spot for a scale
    (1 is the regular 0.86 m bat): the barrel's radius and the collision
    efficiency's falloff (the sweet zone) grow by the scale, the length (tip,
    hands, knob) by its square root, and the handle stays as it is.
  - `swing.ts`: `batContact`, a deterministic cylinder-on-sphere collision
    against a `BatShape`, and `contactQuality` (0 to 1, for the bat's sound).
    The aimed sweet spot against the ball on the contact plane gives the
    along-the-bat offset (regular bat: tip +0.16 m, hands -0.5 m; past either, or a
    vertical offset beyond ball plus bat radius, is a miss) and the vertical
    offset (the contact normal: undercut lifts with backspin, topped balls
    go down with topspin). Bat speed is 12 to 30 m/s from power, faster
    toward the tip; collision efficiency q falls off away from the sweet
    spot; timing (window 0.1 s) and inside contact turn the bat toward the
    pull field. Friction leaves part of the sliding speed and makes the spin.
  - `PlayerSwing.ts`: the player's swing (aim, the load that rises and falls,
    the bat coming through square) and `swingAtPitch`.
  - `PlayerAtBat.ts`: the player at the plate, the one piece batting practice
    and the practice game both bat through: a `PlayerSwing`, the
    `StrikeZoneView` overlay (aimed bat, power meter, pitch marker 0.08 s
    before the crossing via `markPitch`), `meet` (`swingAtPitch` plus the
    swing's `SwingSnapshot`) and `holdStance`, which puts a bat in the avatar's
    `grip` and returns the stance step (spot, heading, focus, the view from
    behind the catcher). `STANCE_PROMPT` is the shared prompt. Its `group` is in
    field space, so the owner's group must sit at `HOME`.
  - `BattingPractice.ts`: the swing and the live play. Mouse movement
    (or touch drags) in the stance moves the aim (right and up on screen move
    the bat right and up). Holding the click (or Swing) loads power, which
    rises to full, falls back to nothing and keeps cycling until let go; the
    swing takes that power (at least 0.15) and its aim
    when the click is let go and comes through square 0.12 s later; an early
    hit is played out when the pitch reaches the plane. A taken or missed
    pitch is called with its speed and kind. Once a pitch is done (played as a
    hit, or at the backstop) the swing resets: the aim goes back to the zone's
    center, any load is dropped and a held button has to be let go and pressed
    again to load. The next pitch comes 1.2 s after a pitch reaches the
    backstop or after the player steps back into the box from a play. Every ball in play is played out by a
    `BattingDefence` (`ballpark/BattingDefence.ts`): a fresh `GameScore`
    play from `setUpPlay` with the player as the batter and a free runner,
    all nine bot fielders drawn by a `GameView` (the catcher hidden while
    batting, the spare bot bat by the plate off), its pitcher's pose used
    for the windup. It steps until `playOver`, says the call once
    (`readOutcome`) and holds the last frame. `takeContact`, `takeEnded`,
    `endPlay` and `stepIn` let `Ballpark` drop the bat at the plate on
    contact (`batAtPlate`, which counts as holding it for stepping back in),
    turn the camera toward first (`towardFirst`), and on Use anywhere on the
    field (behind the backstop excluded, away from the racks) end the play
    and put the player back in the stance; walking into the box once the
    play is over does the same. `StrikeZoneView.ts` draws the zone outline,
    the bat icon (drawn from the `BatShape` via `setBat`, so touching it means contact,
    see-through so the pitch shows behind it), the pitch marker 0.08 s before
    the crossing, and the vertical power meter beside the zone on the -X side
    (the right as the camera sees it), filling bottom to top from green to
    gold, all on top of everything. There is no DOM power meter.
  - Swing snapshot: every swing at a pitch in flight (in the window or not)
    freezes a `SwingSnapshot` (`game/batting/SwingSnapshot.ts`) at its contact
    frame in `tryContact`, built by `plateSnapshot` from the same input
    `batContact` gets: the ball and the sweet spot on the contact plane, the bat
    outline from its `BatShape`, the power, the timing, `TIMING_WINDOW` and
    `PERFECT_TIMING` (0.02 s, swing.ts) and whether it made contact. A swing
    with no pitch in flight (between pitches, in the windup) or a second swing
    at a pitch already hit takes none. `BattingPractice.snapshot` keeps the last
    one until the next swing and drops it when the player leaves the stance;
    `BallparkHud.swing` carries it. Snapshot coordinates are what the catcher
    sees: x to the right on screen (the negative of field x), y up, metres;
    `frame` is the area the diagram shows and `zone` the strike zone or null.
    `nextSwingId` (`game/batting/swingId.ts`) numbers every swing in any mode,
    so the panel can tell a new one from the last.
  - `ui/SwingSnapshotPanel.tsx` draws one snapshot at the right edge, for any
    batting mode: an SVG of the frame (zone outline, the bat's handle and
    barrel, a gold tick at the sweet spot, the ball clamped inside the frame),
    a power bar (hidden when `power` is null), and a timing gauge from early to
    late over twice the window with the window and the perfect band marked,
    the call (Perfect within `perfect`, Early or Late within `window`, else Too
    early or Too late) and the miss in ms. It stays until the next swing and
    replays a short slide-in when the id changes. `App` shows it whenever
    `park.swing` or `training.swing` is set, below the minimap (top 236 px, 188
    on narrow screens) or at the top when the minimap is off. On screens under
    500 px tall (phones in landscape) it turns into a compact row and the
    minimap shrinks to 96 px while it shows (`game__map--beside-swing`), so both
    fit above the touch buttons. A new batting mode shows it by filling a
    `SwingSnapshot` (or reusing `plateSnapshot`) and passing it to the panel.
  - `flight.ts` works out the whole path at contact (gravity, drag with
    C_D 0.35, Magnus lift from the spin, bounces, rolling, the fence from
    `fenceReach`, the side fences and the backstop) and classifies it as a
    home run, fly ball, line drive, ground ball or foul. `airAcceleration` is
    shared with pitches. The path to the first bounce is drawn with a ring
    where it lands and the distance and exit speed are called out; a home
    run also fires `Fireworks.ts` over the fence and a banner. A ball that
    comes down at least 3 m past the wall stays where it lands, and batting
    practice cuts a drive out of the park where it first runs into a
    building or stand (`Ballpark.setObstacles`, the game's collider grid),
    keeping the full carry as its distance. A batted ball stays in view for
    5.5 s, or until 1.5 s after it lands if that is later.
- Default controls (`DEFAULT_CONTROLS`): WASD or arrows, mouse with pointer
  lock, Shift sprint (boost in the super car), Space jump (handbrake while driving), H headlights while driving, C crouch (hold), Q dive,
  E or F to use (vehicles, bat, board, next fielding attempt), M minimap, G city map, N day or night. `dive`, `map` and `headlights` have
  zod defaults so controls saved before them still parse. Fixed: digits pick on the
  board, left click swings, the mouse aims the bat while batting, wheel zooms,
  Esc pauses or closes the open screen. Touch has a move stick, drag-to-look, Run and Crouch toggles,
  Use, Jump and Dive wherever they work (`GameStatus.leaps`, see On foot), a held Brake and a Lights toggle while
  driving and, while batting, Swing (Pitch on the mound); dragging aims.
  While fielding, once the ball is in hand, Throw (held for power)
  in manual throwing; in automatic throwing there is no Throw button and a
  tap (under 10 px and 350 ms on the look layer) on a fielder throws to them
  (`Input.pressPick` with the tap in device coordinates).
  In the super car the Run button becomes a held Boost button.

## On foot (`app/src/game/onFoot/`)

Jump and dive are one on-foot mechanic, the same everywhere the player walks
(city, ballpark, buildings) and in fielding, where it gets its catching use.

- `leaps.ts` is the only implementation: the constants (`JUMP_LIFT` 5 m/s,
  1.02 s in the air and 1.27 m high; `DIVE_LIFT` 2.6 m/s, `DIVE_AIR`,
  `DIVE_SLIDE`, `GET_UP`, `DIVE_TOTAL`; `JUMP_WINDOW` 0.15 s for a buffered
  press; gravity is `flight.ts`'s 9.81) and functions on a `LeapState`
  (`diveAt`, `diveDirection`, `diveSpeed`, `jumpAt`, `jumpLift`, `readyAt`)
  and a clock: `startDive`, `startJump`, `settleLeaps`, `landJump`,
  `diveVelocity` (the ground velocity through the air and slide), `leapHeight`,
  `diving`, `gettingUp`, `jumping`, `leaping`, and the poses `diveAmount` and
  `jumpAmount`. `Player` and `FieldingPlay` both call them, so a dive in the
  street and a dive for a liner are the same leap; the player's figure takes
  the dive pose anywhere, and the glove over the head only in fielding.
- `ControlContext.ts`: what the controls mean this frame. `Game.controlContext()`
  is the one place that picks it: `shop` (a store screen is open), `menu`
  (paused or any other screen), `driving`, `delivering` (the pizza walk to the
  door), `training`, then `Ballpark.context` (`pitching` on the mound, `throwing`
  with the ball in hand, `fielding` while an attempt drives the body,
  `batting` in the stance, `baserunning` while the player runs out a ball
  in play in a game or batting practice, `board` while the board is open), else `indoors`
  (inside an enterable building downtown or the ballpark's hall of fame) or `onFoot`.
  `leapsIn` is true only for `onFoot`, `indoors`, `fielding` and `baserunning` (a dive is a slide); `Game` passes it to
  `Input.setLeaps` (presses of the jump and dive keys or buttons are dropped
  everywhere else, so those contexts keep the keys for their own meaning,
  such as Space as the handbrake) and to `GameStatus.leaps`, which shows the
  touch Jump and Dive buttons. A new mode that needs those keys adds a
  context here and returns it, instead of discarding presses itself.
- `LEAP_HINT` (`{jump} to jump, {dive} to dive`) is the wording every prompt
  uses; the page fills in the bound keys, or Jump and Dive on touch.

## City map and navigation (`app/src/game/worldmap/`, `app/src/game/navigation/`)

- The map key (`map`, G) or the Map chip opens `ui/WorldMapScreen.tsx`: App
  mode `map`, which pauses the game, releases the pointer lock and calls
  `Game.setMapOpen`, so `controlContext()` reads `menu` and the paused world
  is not drawn under it (only the 2D canvas draws while it is open). The same
  key, Esc (through `escapeRef`, like Ballpark Management) or Close goes back
  to play and relocks; a refused lock falls back to Click to resume. The key
  is handled in App's capture `keydown` listener, since `Input` is off while
  the map is open, and the Click to resume key listener skips it.
- The screen reads `Game.mapLayout()` once and `Game.mapState()`
  (`WorldMapState`: player, the driven vehicle's rects, points, destination,
  route progress, metres left) on open and after each change, and redraws on
  demand from `drawWorldMap` (vectors every frame: `paintCity`, the route,
  the vehicle, then icons, labels, the pin and the player's arrow at fixed
  pixel sizes), so it is sharp at any zoom. Drag pans, wheel or pinch zooms
  about the pointer (from the whole city fitting the screen to 16 px a
  metre), + and - zoom about the center, Recenter goes back to the player. A
  tap (under 6 px and 450 ms) on the pin clears the waypoint, on an icon sets
  it there with the place's name, elsewhere sets a plain Waypoint inside the
  wall. Legend toggles each kind on and off for this opening.
- `placePoints` gives each shown point its icon spot: points within half a
  metre of each other, such as the floors of one building (`PointOfInterest.floor`),
  stack in a column centered on the spot, top floor first, with labels to the
  right of the icons; a lone point keeps its label under the icon. Drawing and
  `pointAt` both use it, so a tap hits the icon that is drawn.
- Points of interest are data: `POI_KINDS` (`poiKinds.ts`) holds each kind's
  legend name, colour, icon (an SVG path in a 24 box, filled even-odd) and the
  zoom at which its icon and label show. `Game.mapPoints()` gathers
  `PointOfInterest`s (park, plaza, the ballpark with its price or Owned, the
  board, and `BallparkManagement.mapPoints()`: every plot not yet grown over
  at its sale sign, for sale or owned, and the weight room, batting cages,
  executive offices and bullpen once built, and `TowTrucks.mapPoints()`: a
  `towTruck` per tow truck where it was as the map opened). A new kind of place is one entry in
  `POI_KINDS` and the points that use it; `owned` adds a green badge.
- `Navigation` (on `Game.navigation`) routes to one `Destination` at a time
  (`x`, `z`, `label`, `source` such as `waypoint` or `delivery`, optional
  `radius` and `exact`): `setDestination` replaces any destination and plans
  from where the player was last seen, `clear`, `onArrive(listener)` returns
  an unsubscribe, `route` (`Route`: the start, the road points at each turn,
  the destination, with `roadStart` and `roadEnd` marking the off-road legs)
  and `progress` (`RouteProgress`: the part ahead from the player's spot on it,
  where its road part starts and ends, and the metres already behind).
  `Game` calls `update` every frame with the player or the driven vehicle: it
  arrives within 8 m on foot or 16 m driving of the destination or, unless
  `exact`, of the road point nearest it, clears itself and calls every
  listener (App shows "Arrived at ..."); more than 16 m off the route plans
  again (at most every 0.6 s). `Game.setWaypoint` and `clearWaypoint` are the
  map's own destination; nothing of it is saved.
- `roads.ts`: `buildRoadGraph(blocked)` makes a node at every crossing of the
  road grid (`ROAD_INDICES` both ways, 100) and an edge along each road
  between neighbours unless it runs through the ballpark lot or a blocked
  area; `Game.syncRoads` passes the minimap layout's lots whenever its
  `revision` changes, so the roads a tier absorbs close. `nearestOnRoad`
  projects a spot onto the nearest open road. `findRoute` runs Dijkstra over
  (intersection, heading) states with 14 m for a turn and 60 m for a U-turn,
  so of equal routes the one with fewer turns wins, then keeps only the
  corners.
- `RouteGuide` draws it in the world: flat chevrons every 6 m along the road
  part of the route for 200 m ahead (one `InstancedMesh`, fixed in the world
  and rebuilt only when `Navigation.revision` changes) and a tall see-through
  violet beam over the destination with fog off. The route is violet
  (`ROUTE_COLOUR`, `worldmap/marks.ts`, which also draws the route line and the
  pin) on every map. The HUD shows the destination and the metres left.

## Fielding (`app/src/game/ballpark/fielding/`)

Ground ball and fly ball practice, written as the first pieces of a full
baseball game. The goal is an 18-player game (nine fielders and a batting
side with its runners) where the player can take any role and bots fill the
rest, so every role is driven through a controller interface and the play
itself is plain data.

- Controllers, one interface each: `FielderController.think(play, self, dt)`
  returns a `FielderIntent` (ground move direction, sprint, dive, jump, an optional
  `ThrowIntent`, a point to face while standing, and whether they play the
  batted ball and take throws), `RunnerController` returns a `RunnerIntent`
  (a goal in metres round the bases), `PitcherController.plan(count)` a
  `PitchPlan` or null (not ready yet), and `BatterController.swing(count,
  pitch)` a `SwingDecision` (swing or take, timing, the `BattedBall` or null);
  `Count` is balls, strikes and outs. The player and the bots
  go through the same intents, so a dive, a throw and a catch work the same
  for both. Bots set `jump` false for now.
- A `ThrowIntent` is the throw exactly as made: the unit direction it leaves
  the hand in, elevation included, and power 0 to 1 (12 to 38 m/s,
  `throwSpeed`). `FieldingPlay` releases it 0.26 s in from `releasePoint`
  (0.3 m ahead, 1.8 m up) along that direction and flies it with `flyBall`,
  so it bounces and rolls. Nothing solves the arc for the player.
  `throws.ts`'s `aimThrow` (the low arc arriving at 1.3 m over a target, with
  drag) and `throwToward` exist only for bots and automatic throws.
- Bots: `CoverBot` plays any infielder or the catcher. It sets up at its
  `spotFor` spot (`positions.ts`, read live from the infield in use; the catcher crouched behind the plate) and,
  at contact, covers the base `coverFor` gives: first, third and home always;
  the second baseman takes second on balls to the left side (+X, toward
  third), the shortstop on balls to the right, read where the ball first
  passes 15 m out (on a regulation infield, scaled with the one in use). A fielder with nothing to cover holds the spot and takes
  no part. Covering fielders let the batted ball go by (`fieldBatted` false;
  practice keeps every batted ball for the player) and catch throws; they
  shift up to 1.2 m along the bag to meet one. With the ball, `chooseThrow`
  (`botThrows.ts`) throws accurately (`ACCURATE_POWER` 0.85) to whoever
  covers the bag of the lead runner the throw beats, and holds it while a
  runner is still coming to its own bag to be tagged; so double plays and
  relays happen. The first baseman's reach is 1.1 m against 0.85 m, and a
  low or bouncing throw is caught like any other, so it scoops anything in
  range. `RunnerBot` (one per runner): on a fly the batter runs to first and
  the others stray 4 m, go back on a catch, and a runner on third tags up and
  runs home on a catch in the outfield (past 40 m); on the ground everyone
  takes a base, runners already on base take one more while the ball is
  still past 40 m, and the batter stops at first. `PracticePitcherBot` throws
  a 30 m/s fastball down the middle; `PracticeBatterBot` hits the drill's
  planned ball at its difficulty.
- `PlayerFielder` is the player: move keys relative to the camera, Shift, Dive,
  Jump (the jump key or the touch Jump button, read with `Input.takeJump` and
  `JUMP_WINDOW`; the `fielding` control context leaves both moves on), and with the ball in hand, once landed, a throw by `mode`. Manual: the aim starts on the
  camera's heading and the last throw's elevation (6 degrees the first time);
  the mouse or a drag turns it (0.0025 rad per pixel) and raises or lowers it
  (0.0018, from -20 to 57 degrees), and a held click (or Throw) loads power
  that rises and falls over 0.55 s, thrown on release. Automatic: a click
  throws to the fielder under the sight (`pointed`, the nearest within 1.5 m
  or 0.07 rad of the camera's center ray), a tap to the one nearest the
  tap's ray, accurately, through `throwTo`.
- `PlayState` (with `BallState`, `FielderState`, `RunnerState`, `PlayEvent`,
  `CatchZone`) is all the play's data; only `FieldingPlay` changes it.
  `FieldingPlay.step` asks every controller, moves fielders (walk 4.5, sprint
  8), moves the ball along its precomputed path or with its holder, checks
  catches, moves runners (7.2 m/s, the batter 0.25 s after contact, others
  0.15 s, leads of 1.5 m) and umpires. `FielderState.stats` scales each
  fielder's run speed (Speed) and throw speed (Strength); `RunnerState.speed`
  is each runner's own pace.
  - Runners. Bot runners run the track (`along`, metres round the bases) and
    `position` follows it. A `free` runner (the player) is wherever the
    player's feet are: `PlayerRunner` passes them as `RunnerIntent.at`,
    `follow` moves `position` there and projects `along`, and the goal is
    read from the movement (still under 0.6 m/s, heading within acos 0.3 of
    a bag, jumps over 30 m/s ignored). `umpireFree` credits a bag when the
    path since the last frame passes within `TOUCH_REACH` (half a bag plus
    0.35 m, 0.7 m) of `touchPoint` (the drawn bag), only in order; after a
    caught fly (`mustReturn`) `touched` steps back one bag per retouch to the
    start bag. Outs: a holder within `TAG_REACH` (1 m) while off the bag; a
    force when the holder is within `BAG_REACH` of the next bag before it is
    touched (an out lifts the force on every runner ahead); doubled off when
    the holder reaches the start bag first; out of the baseline when, once a
    holder comes within `TAG_ATTEMPT` (3 m, released past 5 m), the runner
    strays `LANE_WIDTH` (0.91 m) from the line from where they were to their
    bag; passing the runner ahead by `PASS` (0.5 m). After touching first the
    batter is `overrun`-protected (and counts as on the bag) until 1.5 m into
    fair ground (`OVERRUN_LANE`). `onBag` is the runner standing on their
    last bag and owning it (a shared bag is the lead runner's). `toBag`
    (`diamond.ts`) is the distance to a bag for either kind, which
    `botThrows` and the bots use.
  - Home run trot: with a free runner in the play, `clearWall` (also when the
    path ends beyond the wall) sets `homeRun` without scoring anyone; outs
    stop, `GameFielderBot` stands down facing home, bot runners trot round
    `TROT_GAP` (3 m) behind the runner ahead, everyone scores as they touch
    home, and `settled` waits until every runner has scored. Without a free
    runner a home run scores everyone at once as before.
  - Jump and dive are the shared on-foot moves from `onFoot/leaps.ts`
    (`FielderState` extends `LeapState`, timed on the play clock;
    `leapHeight` gives the analytic height), the same the player has walking
    anywhere. Fielding adds the catching below.
  - A dive is a leap along the move direction (or facing): 2.6 m/s up, so
    0.53 s in the air at the higher of 7.5 m/s and the speed already going
    that way plus 2 (at most 10; both bounds times `diveSpeedFactor`), a 0.14 s slide at half that speed, then
    0.26 s to get up: about 4 to 5.5 m covered and ready to throw 0.93 s after
    take-off. In the air and the slide anything within catch range is caught:
    0.9 m round the ground segment from the body 1.5 m out along the dive,
    up to 1.8 m above the body. Only getting up cannot field.
  - A jump goes straight up at 5 m/s (1.02 s in the air, 1.27 m high),
    carrying the ground speed it left with and steering nothing until it
    lands; `jumpAt` and `jumpLift` are on `FielderState`, and nothing can be
    started or thrown in the air. In the air the glove reaches `JUMP_GLOVE`
    (2.75 m) above the feet instead of 2.5 m, so a timed jump peaks at 4 m.
    A jump within 1.2 m of the outfield wall (`fenceReach`, live) plants a
    foot on it: the lift is raised, if needed, so the glove clears the live
    `FENCE_HEIGHT` by 1.2 m, so a taller wall stays robbable.
    `gloveOverWall()` gives how far over the top a jump there reaches.
  - Standing catches: the ball's segment this frame within the fielder's
    reach and below 2.5 m (2.75 m above the feet in a jump). For the batted
    fly with a `CatchZone` (the fly drill's circle) the reach on the way down
    is the zone's `reach` instead (round the body, or the dive's segment), so
    standing a little in front of the landing catches it at the chest; and as
    the ball lands, a fielder whose body (0.4 m, or the dive's segment at
    0.45 m) touches the circle has caught it.
  - Off the bat: no fielder can catch the batted ball in its first `OFF_THE_BAT`
    (0.3 s), and `Defence`'s chase plan and pitching practice's imagined
    defence skip that stretch of the path too, so a foul tip or a foul straight
    back past the crouched catcher is a dead foul, never a foul out; a real
    pop-up behind the plate is still caught on its way down.
  - The umpire: a catch of the batted ball before its first bounce, whatever
    its launch (a low liner is classed `ground`), is on the fly: it outs the batter, lifts forces and makes a
    runner off their bag `mustReturn`; the ball held within 1.9 m
    (`BAG_REACH`) of that bag first doubles them off. The ball held at the
    bag a forced runner needs, before they get there, is a force out (so a
    fielder can also run it there). A runner off a bag who comes within 1 m
    of the fielder holding the ball is tagged out (margin: the time they were
    still short of the bag plus how long the fielder had waited with it).
    Touching a base clears the force; home scores. A `homeRun` batted ball
    still uncaught 1 m past the wall sets `PlayState.homeRun` and scores the
    batter and every runner at once. `settled` is true then, or once nobody
    is running and no throw or fly is still in the air.
- Nothing is random. Batted balls come from `flight.ts`'s `flyBall` (which,
  like `keepInside`, reads the live `fenceReach`, so a bigger park
  deepens the play); `battedBalls.ts` makes a topspin grounder along a line or
  solves a backspin fly's exit speed for a landing spot.
- Difficulty knobs are pure data in `tuning.ts`, each an [easiest, hardest]
  pair read with `tune` (linear) or `tuneGeometric`:
  `GROUND_BALL_TUNING` (spread across the shortstop's line 0.4 to 9 m;
  softest grounder 31 to 40 m/s, hardest 34 to 48 m/s; line drives 12 to 34%
  of attempts at 33 to 44 m/s, passing 2 to 3.4 m to the side at 1 m up to
  dive for, or 2.75 to 3.2 m over the spot to jump for) and
  `FLY_BALL_TUNING` (landing spread 4 to 16 m from the spot; launch 44 to 31
  degrees, so less hang; the circle's radius 4 m down to twice the ball's
  radius, geometric; the circle shows 0 to 1.6 s after contact; the reach
  on the way down 0.9 to 0.5 m; base hits 6 to 14 m off the line; home runs
  to rob 10 to 30% of attempts, 2 to 10 m along the wall from straight back,
  launched 38 to 30 degrees, crossing the wall from a quarter to three
  quarters of the way from just over a standing glove (the higher of the
  wall and 2.5 m, plus 0.3 m for the drop) to the peak of a jump there).
- `drills.ts`: the shortstop (`GROUND_BALL_DRILL`, bots at first, second,
  third and catcher; 9 grounders, each an offset across the line, a hardness
  between the softest and hardest speed and a launch) and center field
  (`FLY_BALL_DRILL`, bots at every infield spot and catcher; 10 balls: 7
  flies off the spot with the catch circle, two line drives landing short at
  34 to 36 m and two grounders through the infield, the base hits to throw
  in), and 8 runner setups (empty, first, first and second, second, corners,
  loaded, third, second and third). The lists have different lengths so
  pairings keep changing. Each drill's occasional special balls (the
  shortstop's line drives, center field's home runs to rob) replace attempt n
  when `special(n, rate)` says so: evenly spaced at the tuned share, so a
  difficulty always gives the same sequence, the k-th one taking the k-th
  entry of `LINE_DRIVES` (jump, dive right, jump, dive left, dive right) or
  `ROBBERIES` (where along the wall). `battedBalls.ts`'s `lineDriveThrough`
  solves a liner's launch for its height passing a point and `flyOverWall`
  the exit speed for the height crossing the live wall; the ball to rob gets
  2 degrees more launch at a time (up to 55) until it takes as long to reach
  the wall as the fielder needs to sprint there plus 1 s, so deeper walls
  still leave time. It has no circle. `diamond.ts` holds base points, `alongBases`,
  `basesRound` and the first bag and first baseman's spot (`firstBag`,
  `firstBaseman`), all read from the live `BASE_PATH`; `positions.ts` the
  set-up spots (`spotFor`: the infielders scale from their regulation spots),
  `coverSpot` and `coverFor`. The grounders' spread scales with the infield
  and their speeds do not, nor do runner speeds, so a bigger infield gives
  the fielder, the throw and the runner more time, as on a real one.
- `FieldingPractice` runs attempts: set up (the player on the spot facing
  home, the drill's bots on theirs), wind up, pitch, contact (a zoned fly's
  circle shows after its delay until the ball is caught or lands), live
  until settled or 12 s, then the call (`call` text such as "Out at first by
  0.42 s", "Runner from second tagged out at home by 0.6 s", "Leaping catch!
  Batter out", "Robbed! Home run taken away at the wall", "Home run over the
  wall" or "Base hit", and `ruling` HOME RUN for a home run, OUT when any out
  was made, else SAFE, for the banner). Only Use starts the next attempt,
  never a timer; walking during the result puts the drill on
  hold so the player can leave, and Use away from the board resumes. While an
  attempt runs it drives the player's body (`BallparkStep.body`, including
  the dive's height; Game skips the walking physics), and while the ball is
  in hand it sets `BallparkStep.view` 3.4 m behind and 2.2 m above the
  thrower looking along the aim, with the sight 18 m out along it, and
  `cameraYaw`. The player's figure and every bot raise the glove over the
  head in a jump (`Avatar.reaching`, from `jumpAmount`). `FieldingView` draws every bot (`setFielders`), the batter's
  swing and dropped bat, the ball (parented to a holder's hand) and the catch
  circle. `CatchCircle.ts` draws a play's `CatchZone` (an outline that becomes
  a solid disc as it shrinks) from its `delay` after contact until the ball is
  held or lands; `catchZoneFor` centers a `ZoneSpec` on a batted ball's first
  landing, and `drills.ts` `flyBallZone(difficulty)` is the fly drill's spec
  (radius, delay, reach from `FLY_BALL_TUNING`). `ThrowSight`
  draws the sight, a 3D power meter right of the thrower in manual, and rings
  under the fielders an automatic throw can pick, gold under the one pointed
  at; `throwCamera` is the view behind the thrower. `ThrowSight`, `throwCamera`
  and `CatchCircle` are shared with the practice game.
- Every ballpark view (batting, pitching, fielding, the practice game) draws the ball from
  `ballpark/ballMesh.ts` `createBall()`: unlit, with a dark back-face outline, scaled in
  `onBeforeRender` so it never draws under `MIN_PIXELS` of radius, and a short world-space
  streak while it moves faster than `TRAIL_SPEED`. Make a ball look change there.
- Practice time is one clock (`Economy.buyPractice`, `canPractice`); the
  snapshot keeps `drill` so a saved drill resumes.
- The practice game (below) builds the full nine on the same `FieldingPlay`.

## Pitching (`app/src/game/ballpark/pitching/`)

Pitching practice, board option 5: the player pitches to a bot batter on the
practice clock, with its own difficulty (`pitchingDifficulty`). Both sides go
through the fielding controllers, so either can later be a bot or the player.

- `PlayerPitcher` (a `PitcherController`): 1 to 5 or the touch picker choose
  4-seam fastball, sinker, curveball, slider or changeup (`PITCH_MENU`). The
  mouse (or a drag on touch) steers the aim inside the zone area. Pressing
  left click (or holding the touch Pitch button, `Input.touchSwing`) starts
  the load and knocks the aim `offset` metres off at a random angle; power
  rises over `charge` seconds (0.9 easiest to 0.28 hardest), then falls back
  at the same rate and keeps rising and falling while held, so a late release
  loses power. `hold` seconds after the first peak (0.6 to 0.12) the pitch
  goes by itself at whatever the meter shows; letting go throws sooner. The plan is the aim plus
  `scatter`, the fastball speed from `ARM` (29 to 41 m/s by power, times
  `throwSpeedFactor`) and a spin share that grows with power. `offset`,
  `charge`, `hold` and `scatter` are [easiest, hardest] knobs in `tuning.ts`.
- `BatterBot` (a `BatterController`) reads each pitch with part of its break
  hidden (`misread` times the pitch's `DECEPTION`, plus `readSpread`),
  swings by where it read the pitch against the zone (`zoneSwing`, `chase`
  falling off over `chaseFalloff`) and the count (protects with two strikes,
  takes at 3-0, more aggressive ahead), times the swing for the speed it
  expects (it learns the pitcher's speed with `adapt` and adjusts to a speed
  change by `adjust`, plus `timingSpread`) and meets the ball with the same
  `batContact` as the player (`aimSpread`, `power`, `LOFT` under the ball).
  `meet()` starts a new batter. All of it scales with the difficulty, from a
  free swinger with a slow bat to a patient hitter who squares it up.
- `defence.ts` `judgeBattedBall` flies the batted ball (`flyBall`, the live
  field shape) against an imagined nine-man defence: caught in the air (a
  foul only on a pop-up, and never in its first `OFF_THE_BAT`), thrown out at first against a 4.1 s runner, an
  infield single, or a single, double or triple by where and when an
  outfielder gets to it; over the fence is a home run. The infielders stand at
  the live `spotFor` spots and the runner's times scale with `INFIELD_SCALE`.
- `PitchingPractice` runs it: the player stands on the mound (`BallparkStep.
  body`) with the camera behind them looking in at the zone
  (`CameraView.fov` narrows the lens, more on a longer mound so the plate
  looks the same size on every infield; the live ball gets a high view from
  behind home), a crouched catcher and three bot batters taking turns in the
  box. `TargetView` draws the zone, the gold reticle, the intended spot, a
  power meter (a peak line at full, red while falling) and a time fuse on
  the contact plane, and marks the last pitch.
  It keeps the count, outs and innings, and calls balls, strikes, walks, hit
  batters, strikeouts and batted-ball results (`ruling` STRIKEOUT, OUT, WALK,
  HIT BY PITCH, HIT or HOME RUN). `PitchingHud` feeds `ui/PitchingBoard.tsx`,
  the scoreboard (balls, strikes, outs, inning, K, BB, H, HR, pitch count)
  and the pitch picker. Walking off the mound between pitches puts it on
  hold; E resumes. From release until the next pitch is ready the prompt is
  "E  Skip": Use settles the pitch or batted ball at once from its worked-out
  result (count, scoreboard, call), clears the banner and readies the next
  pitch. While on the mound the step always reports Use as used, so a press
  never reaches the board, a vehicle or anything else.

## Practice game (`app/src/game/practiceGame/`)

Board option 8: a three inning game on the practice clock. The board's game
screen picks the player's position (1 P, 2 1B, 3 2B, 4 3B, 5 SS, 6 LF, 7 CF,
8 RF; a bot always catches), 9 toggles Play entire game and 0 goes back.
Starting it stops any practice and racks a held bat; any practice stops it.
Nothing of it is saved, and it pays nothing.

- `GameScore`: inning, half, count, outs, bases (`BaseRunner`: team and
  batting slot), runs, hits and the line score. The visitors bat first; the
  player's team is home (`PLAYER_TEAM`). No extra innings: a game level after
  the bottom of the third is a tie, the bottom of the third is skipped when
  home leads, and a home run or walk that puts home ahead there ends it.
  Runs on a play that makes the third out count only if they scored before
  it, and none on a force out or the batter out before first (`outcome.ts`).
  `readOutcome` also calls sacrifice flies (a caught fly that scores a run
  with the third out not made), a batter tagged out stretching (the hit
  stands), and scores a hit when the batter reached on a ball nobody caught
  with no runner forced out.
- Both teams bat in `BATTING_ORDER` by position, so the player bats in their
  position's slot. `spots.ts` sets the nine up (the pitcher on the rubber,
  corner outfielders off center) and lifts figures on the mound.
- `simulate.ts` sets a play up from the score on `FieldingPlay` (the nine of
  the fielding team as `GameFielderBot`s, or the player's own fielder at
  their position, and `GameRunnerBot`s for the batter and runners, the
  player's runner free at their sprint speed when `running`, the
  `PlayerRunner`, is given), says when a play is over (a home run once
  `settled`, a dead foul, the third
  out, nobody left on the bases, or the ball held inside the infield edge,
  `bases.ts` `outfield`, 1.6 base paths, with nobody mid-throw and every
  runner still or on a bag, never `offBag`; 30 s at most) and
  `simulateHit` plays a batted ball out with bots at full speed, reporting
  whether a bot at the player's position chased, caught or threw.
- `Defence` is the fielding team's shared plan, all deterministic: the
  fielder who gets to a reachable point of the ball's path first chases it
  (bots at the imagined defence's pace and read time, the player at their
  sprint), the rest cover bases (`COVERS`) or back up, a cover stretches
  toward a throw, and the nearest bot chases a throw nobody caught. When the
  player chases, the best bot backs them up. On a ball more than
  `RELAY_REACH` (58 m, about how far an accurate throw carries on a line)
  from second, the free middle infielder (`cutoff`) goes halfway out as the
  relay man. `GameFielderBot` throws with `chooseThrow` (now also behind a
  runner going back), runs the ball to a forced runner's bag when it gets
  there first, and otherwise from the outfield throws in (`throwIn`) to
  whoever is at `holdBase`, the base ahead of the lead runner (from
  `aimBase`, the bag each runner is on or running to), through the cutoff
  when it is beyond `RELAY_REACH`; it runs the ball at a runner standing
  still between bases to tag them. Outfielders let a throw made within 10 m
  of them in its first 0.6 s go by. `GameRunnerBot` decides everything by
  timing with `RUN_MARGIN` (0.25 s): a base is taken only when the runner
  gets there that much before `ballTime` (the pick-up at each bot's chase
  pace and read, plus `throwTime`, which adds a relay leg past
  `RELAY_REACH`). Forced runners and everyone with two outs run; on a fly or
  liner with fewer than two outs a runner waits on the bag when a catch at
  the landing would still let them tag up and advance, else strays 4 m;
  after a catch they retouch and go only if they beat the throw, a decision
  kept open while they stand on the bag (so they also advance on a throw
  elsewhere). They never pass the runner ahead.
- `PlayerRunner` is the player on the bases: it only carries the player's
  feet in field space (`at`) into the play; every rule is in `FieldingPlay`.
  `runningPrompt.ts` words the prompt from the runner (next bag, safe, must
  retouch, overrun, the trot). There are no Advance or Back controls.
- `PracticeGame` runs it pitch by pitch. The player always takes their own
  at-bats (the stance and swing of batting practice against a bot pitcher at
  the batting difficulty; after contact `drivesBody` turns off, so `Game`
  runs the ordinary on-foot movement and camera and `update` gets the
  player's feet, which feed `PlayerRunner`; Use does nothing until the play
  is over), every pitch while they are on base and, at
  pitcher, every pitch (pitching practice's controls at the pitching
  difficulty; after contact `MoundFielder` hands over to the player's fielder). Bot batters bat at the
  pitching difficulty against the player and at 75 against bot pitchers.
  With Play entire game on every pitch is live and the player fields every
  ball (or watches freely while their team bats). Off, the rest is simulated
  a plate appearance every 0.5 s with the call shown; a ball in play
  `simulateHit` says would involve the player is replayed live from the same
  pitch, and on the mound a ball in play that would not involve them is
  settled at once from the simulation. Every ball in play, walk and
  strikeout ends in `result`, which waits for Use; other pitches go on after
  0.9 s. Walking while waiting (or between pitches on base, or off the mound)
  puts the game on hold (between pitches at bat it steps out of the box
  instead; see Walk-up at-bats): Use away from the board goes back, and End practice
  game at the board ends it. The end shows the final score (`ruling` FINAL)
  until Use or the board.
- Season games (see Team and seasons) are the same `PracticeGame` started with
  a `SeasonGameSetup`: two `GameLineup`s (a `LineupPlayer` per position:
  `stats`, `range`, `batting`, `power`, `pitching`), the `GameScore`'s
  `scheduled` innings and `lastInning` (extra innings), a title and `finish`.
  `GameScore(scheduled, lastInning)` defaults to the practice game's three and
  no extras. With lineups, `setUpPlay` gives every bot fielder its stats and
  `range` (`FielderState.range`, scaling `Defence.chasePace` and dividing
  `chaseReact`) and every bot runner its Speed; bot batters bat at their
  `batting` with `BatterBot.strength` = `power`, and bot pitchers plan at
  their `pitching`. The player still plays their position with their own
  stats. `stop()` or `end()` on a season game hands the score to `finish`,
  which simulates the rest. `SeasonGameSetup.kind` is `season`, `playoff` or
  `scouted` (`PracticeGame.kind`, `Ballpark.scheduledKind`); a scouted game's
  `finish` pays only a score that is over. These games never use practice
  time (`Ballpark.update` ticks it only for a practice game), and while one is
  on the board refuses the practices and offers End season game or Leave the
  scouted game. The HUD shows the last `SHOWN_INNINGS` (7)
  innings from `firstInning`, and `paintGameScoreboard` has a long layout for
  more than three.
- `GameSim.ts` `simulateGame(score, lineups)` is a generator that plays a whole
  game with bots only, yielding after every pitch; `simulate.ts` `playOut` is
  `simulateHit` as a generator yielding every 20 play steps, and
  `judgePitch.ts` calls a pitch not swung at or missed. `Defence` caches each
  ball's in-play test per step (`inPlayAt`), which was half the cost of a play.
- `PracticeGame.group` sits at `HOME` like every practice's group, so
  everything under it (`GameView`, the `PlayerAtBat` overlay, the mound's
  `TargetView`) is in field space. The player's at-bats run through the same
  `PlayerAtBat` as batting practice: the aimed bat icon, power meter, pitch
  marker, the 3D bat in the avatar's grip and the swing snapshot, which
  `Ballpark.hud` passes as `swing` (`game.snapshot ?? practice.snapshot`) and
  which stays until the next swing or the end of the at-bat. Whenever the
  player's team is in the field, a batted ball classed `fly` gets the fly
  drill's catch circle (`flyBallZone` at the fly ball difficulty, passed to
  `start` as `fieldLevel`), so it is caught by touch and drawn by
  `GameView.circle` exactly as in fly ball practice.
- `GameView` draws both teams (away red, home blue, by slot), the batter's
  bat, runners and the ball; the player's slot is the game's own avatar.
  `catcherHidden` (set from `PracticeGame.batting`, so only while the player
  is in the stance before contact) skips drawing the fielding catcher; the
  catcher still exists in the play, so it receives pitches and fields as before.
  `PracticeGameHud` (with `TeamLine`) feeds `ui/GameScoreboard.tsx`, the line
  score, count, bases, who is up and the last call, shown through
  `PitchingBoard`'s `board` slot with the pitch picker under it on the mound.
- The in-park scoreboards show the same `PracticeGameHud`: `stadium.ts`
  `buildStadium` returns a `ScoreboardFace` per scoreboard piece (its own
  512x256 canvas texture, which `bake` keeps as the material's map), and
  `BallparkManagement.showGame` repaints them with `paintGameScoreboard`
  (`canvases.ts`: line score with R and H, a dot by the batting team, B/S/O
  lights, TOP or BOT and the inning, FINAL at the end) only when a board value
  changes (a key of those values). `Game` calls it whenever the ballpark HUD
  changes; with no game the faces go back to `paintScoreboard`, the tier's own
  decorative look. A rebuild paints new faces with the last game shown. The
  Sandlot has no scoreboard piece, so only the HUD shows the game there.
- Scoreboard readability: the faces paint a 512x256 layout onto a canvas
  `SHARPNESS` (2) times that size, in a heavy sans-serif (`heavy`, Arial Black
  first), never monospace. Painted boards (`simple`, `proper`) are lit
  (`ParkBuilder.face`); screens (`video`, `jumbo`, `hologram`) use
  `ParkBuilder.screen`, unlit with `toneMapped: false` and `fog: false`, so
  ACES and the day fog (which reaches about 40% at the Space board's 160 m)
  never grey them out. Every screen is opaque: the Space Leagues hologram is a
  dark navy-to-violet screen with scan lines and a cyan rim on a solid backing
  box ringed by glow bars, not an additive see-through panel, which washed out
  to white against the day sky. Screen digits are amber (`AMBER`) on the
  Minor and Major boards, whose red trim stays as the stripe, and the cyan
  glow on the hologram.
- Bench: whenever the player's role changes to `watcher` (their team bats and
  they are neither up nor on base: at the side switch, and after their own
  at-bat or time on the bases ends), the next frame's `BallparkStep.teleport`
  moves them to `PracticeGame.bench`, and they then walk freely. `Game`
  applies a teleport with `Player.placeAt` (zeroing velocity and leaps),
  turns the orbit behind them (`yaw = heading + PI`) and clears any ride.
  `Ballpark` passes the game's teleport through its own step. The bench is
  `homeBench(tier, built)` in `dugouts.ts`, set by `BallparkManagement` on every
  rebuild through `Ballpark.setBench` (default: Sandlot, not built): the
  middle of the first base (HOME) dugout, on its floor (`FLOOR`), facing the
  field, halfway in depth between the front of the bench's collider
  (`BENCH_FRONT`) and the back of the front rail's (`RAIL_BACK`); before
  dugouts are built, the same spot on the ground. The dugouts are turned 45
  degrees, so `solidIn` cuts them into axis-aligned cells that stand out past
  the turned walls; a spot near the rail lands inside a rail cell, and
  `Player.moveVertical` then lifts the player onto it and from there onto the
  roof, which is why the spot keeps clear of both. Every tier shares the same
  `DUGOUT` size (only `INFIELD_SCALE` moves it), so one spot fits all.
  `dugoutPlace` is the one placement both it and `buildDugouts` use. The game
  only updates while on foot, so a teleport never happens while driving or at a
  training station.
- Walk-up at-bats: the player is never moved to the plate. When `next()` finds
  the role changing to `batter` (live or simulated alike), `callUp` says
  "You're up: walk to the batter's box" (the call toast), plays
  `crowdNoise.walkUp` (`baseball.organ.up` after any between-halves riff, and
  a cheer), and the game waits in phase `up`: no play is set up, nothing
  advances, `drivesBody` is false so they walk freely, the prompt says where to
  go and `BoxMarker` (a pulsing fill and edge over `BATTERS_BOX` and a bobbing
  arrow) lights the box. `walkUp` starts the at-bat (`stepped`, then `setUp`)
  when the feet are over the box and on the ground (`field.ts`
  `inBattersBox`, the same test batting practice steps in with;
  `Ballpark.update` passes `player.onGround`). After `ON_DECK_WAIT` (10 s) in
  `up`, or at once beyond `ON_DECK_FAR` (25 m) from `STANCE`, the prompt offers
  Use to teleport to `ON_DECK` (field.ts, a few metres toward the home dugout,
  facing the box), which restarts the wait; otherwise the game waits
  indefinitely (the practice clock still runs in a practice game). Moving in
  the stance between pitches (`ready`, `after`) is `stepOut`: back to `up` with
  `mustLeaveBox`, so walking back in counts only once they have left the box.
  After a foul (`after` with contact) `walkBack` clears `stepped`, so they walk
  back from running it out; still in the box, the next frame steps in. The
  play itself is built exactly as before, only later, so fielding is unchanged.

## Ballpark management (`app/src/game/ballpark/management/`)

- The data is in `packages/shared/src/stadium.ts`: `STADIUM_TIERS` (Sandlot,
  High School, College, Minor Leagues, Major Leagues, Space Leagues), `PLOTS`,
  `FACILITIES` (lights, dugouts, weight room, batting cages, executive
  offices, bullpen), `TIER_PLOTS` (the plots each tier needs) and `FACILITY_MIN_TIER`
  (executive offices need Minor Leagues, the bullpen High School). Prices are in `economy.ts`
  (`TIER_PRICES`, `PLOT_PRICES`, `FACILITY_PRICES`) and `ECONOMY.md`.
- Board option 9 bumps `BallparkHud.manageId`; `App` exits pointer lock, sets
  mode `managing` and shows `ui/ManagementPanel.tsx` from
  `Game.management()` (`ManagementView`). Buttons call `Game.manage(action)`
  (`ManagementAction`), which returns the note to show. Close or Esc returns to play.
  The panel has a Ballpark tab and, once owned, a Team tab (`TeamPanel.tsx`,
  `ManagementView.team`, `{ kind: 'team' }` actions routed to `Team.act`);
  `BallparkHud.manageTab` picks the tab it opens on. In Standard
  (`upgradeNeedsChampionship`) the next tier's `reason` is the current tier's
  championship until `Team.hasChampionship` (passed in as `champion`), before
  the plot and sell-first reasons.
- `BallparkManagement.ts` owns the state and rebuilds the park on every
  change: it calls `setFieldShape` with the tier's `shape` (an exported
  `let` in `field.ts`, so `flight.ts` and fielding read the new fence and
  infield),
  restyles `BallparkField` with the tier's
  `FieldLook` (swapping its colliders in the grid), clears the city blocks of
  every tier built so far (`TIER_EXPANSIONS`), builds the stadium and the owned
  facilities with a `ParkBuilder` in field space, bakes them and adds their
  colliders to the grid. Each frame `update` handles the light switch, the
  office room prompt and plot buying.
- `tiers.ts` is the look table: a `TierLook` per tier (field colours, palette,
  `StadiumPiece`s such as stands, scoreboards, buildings, grounds, arches,
  halos and the Space Leagues rocket, light tower spots, dugout style, field
  `shape` and facility `spots`). `seats` pieces run along a line (down the
  foul lines with `lineSeats`, behind the fence with `fenceSeats`, in short
  straight runs round a curved wall with `fenceBleachers`) and `deck` is a
  concourse slab with rails. Major and Space share `LINE_BOWL`, which is all
  walkable with risers of `STEP` (0.42 m, under the player's 0.45 m step):
  the lower deck steps up from the wall openings to the concourse, whose
  `stall`s (concession stands, signs from one `signAtlas` material, run as businesses; see Concessions below) face the
  field, the roofed upper deck is one step above it, and `stairs` (solid steps,
  parapets, a landing) climb from the plaza through gates A to D to each end of
  the concourse. Every `arch` stands at the foot of stairs or opens a road
  into the plaza. Roofed seats and stands (`seats` and `stand` with `roof`)
  hold their roof on posts that stand on the top row, inset 0.07 m from its
  back edge, under a header beam, so no post passes through the seating or
  shares a face with it (they used to run from the ground through the rows and
  flicker against the back face). Major adds corner seats, two food courts and outfield
  bleachers; Space adds long outfield bleachers, food courts in the deep
  corners, gates from the south road and offices in deep right field. `stadium.ts` builds the pieces, `facilities.ts` builds
  each facility in the tier's `FacilityStyle`. The weight room (third base
  side) and batting cages (first base side) stand inside the walls in foul
  ground past the dugouts, moving down the lines as the walls move out; the
  offices stand past the right-center fence. Every structure sits in foul
  territory or past the fence, clear of the board, bat rack, entrance and the
  fielding drill spots.
- Dugouts (`dugouts.ts`) are walk-in: a floor, back and end walls, a roof, a
  bench and a front rail over the middle half, so the outer quarters are open.
  `TierLook.dugout` is measured for a 90 ft base path and its center and
  stand-off scale with `INFIELD_SCALE`, read at build time. The colliders and the
  rack spot are the same at every tier; the look comes
  from `TierLook.dugoutStyle` (`DugoutStyle`): chain-link on posts with a
  sheet roof and a plank bench (Sandlot), block walls with a pipe rail and a
  painted HOME (first base side) or VISITORS sign (High School), padded rails
  over a kick wall, cushioned benches, steps with a painted edge, helmet
  cubbies and spare bats in the rack (College, Minor), a lit sign and light
  bars (Major), and a white dugout with a sloped canopy, a glass shield, pod
  seats, glow strips and a hologram sign (Space). Spare bats are decoration
  posed at the rack's lean; only the rack's own bat can be picked up.
- Lights: the scene always holds 4 spot lights (intensity 0 when off), so the
  shader's light count never changes; `applyLights` aims them from the two
  nearest and two farthest towers. `lightTowers.ts` (`buildLights`) builds the
  towers from `TierLook.lights` (`LightTowerStyle`): height, `mast`, the lamp
  bank's `columns` and `rows`, the `halo` sprite size, a `catwalk` and a night
  `beam`. Sandlot is a 14 m wooden pole with two lamps, High School and College
  steel poles (18 and 24 m, 3x2 and 4x2), Minor a 30 m monopole with a ladder
  and catwalk (5x3), Major a 40 m braced lattice (7x4) and Space a 48 m white
  hexagonal pylon with fins and glow rings (8x4, glow trim on the bank and
  catwalk). Each bank is a housing per lamp with a round emissive lens, framed
  and tilted 0.35 rad down at the field, on a brace back to the mast. Lenses
  share the one `LightRig.lamp` material and halos the one sprite material,
  so switching never rebuilds; the whole rig bakes to about 8 to 10 draw calls
  (Major's 6 lattice towers are about 58k vertices). Major and Space add an
  additive, vertex-faded cone per bank (`LightRig.beam`, a material toggled
  with `visible`), shown only while the lights are on after dark
  (`BallparkManagement.setDark` re-applies it as dusk and dawn pass). Masts
  keep at least 0.4 m clear of the seat backs at every tower spot. Space lamps
  are tinted cool white. Lamp heads read as on in daylight through the emissive
  lenses and halos. The switch box is
  just past the backstop on the first base side (`LIGHTS_SWITCH`). The Auto
  lights facility (`autoLights`, which needs `lights` by `FACILITY_NEEDS` and
  builds nothing) makes `BallparkManagement.setDark`, called every frame with
  `Daylight.night`, switch the lights on as night falls and off as day breaks,
  only on the change, so the switch box still works in between; buying it
  matches the lights to the hour at once. The management screen says when it
  is on. The
  offices' ceiling light is a fifth light that is always there (intensity 0
  without offices).
- Hall of Fame (`hallBuilder.ts`): the `hall` piece in `LINE_BOWL` (Major and
  Space, 18 by 10 m at field x 80 to 98, z -13 to -3) is a walk-in building
  with a 2.4 by 3 m doorway in the middle of its north face, onto the plaza by
  the north road. `buildHallShell` builds the outside with the park (walls,
  a filled void between the 5.6 m ceiling and the roof so the camera stops
  under it, a portico, the sign); `buildHallInterior` builds the inside the
  way the city's interiors are built, with `InteriorBuilder`,
  `interiorPaint`/`interiorGlow` self-lit finishes, no shadows and no extra
  lights, and bakes to 11 draw calls. Inside: a red carpet, legends' bronze
  plaques down the left wall (one `SignAtlas`), a lit trophy case down the
  right, four retired jerseys on pedestals either side of the carpet, a 4.4 m
  giant bat and a giant ball with a real seam curve behind a rope, pennants,
  a welcome banner and a bench facing the `CareerBoard` on the back wall.
  `BallparkManagement` keeps it as `HallOfFame` (frame, builder, `HallExhibit`
  captions, board, atlases) beside the park and clears it on rebuild,
  disposing only geometry and its own textures, since interior paints are
  shared with the city. Inside, `update` shows the caption of the exhibit the
  player stands by (no interaction) and redraws the board from the `career`
  callback `Game` passes in (`careerRows`: home runs, longest home run and
  each stat) only when a row changes. `indoors` makes `Game.controlContext`
  read `indoors` there; walking back out of the doorway is the exit. The map
  shows it as a `hallOfFame` point at the door.
- Plots (`game/plots/`): `PLOT_SPECS` puts a sign at the edge of each
  neighbouring block; `PlotMarkers` draws the sign and an outline, gold when a
  plot is needed for the next tier, green once owned. Minor Leagues needs the
  two center field plots south of the lot (signs on their north side) and
  grows the field toward center; Major Leagues needs the four west and east
  plots, since 330 ft lines need the blocks either side; Space Leagues needs
  the far east plots for the launch pad and, for 400 ft lines and 500 ft to
  center, the outfield corner plots either side of the center field plots and
  the two deep center plots south of them and the two deep corner plots beside
  those (the offices and food courts stand there) in the outer ring, taking road 6 and
  leaving road 7 at the city's edge. A `TierExpansion` lists one or more
  areas. New plots go on the end of `PLOTS`. Walk up and press E to
  buy one. Buying the tier clears that block's buildings, trees, lamps, paint,
  parked vehicles and colliders, and the stadium grows into it; `onGrow` then
  tears down the stores and homes a seeded city put there. A plot, and the tier
  that grows into it, cannot be bought while the player owns a store or home on
  it (`occupants`; see Random city). The roads absorbed carry no traffic routes.
- The weight room is walk-in (a door on its home plate side, walls, roof) and
  holds the bench press and treadmill; each cage lane has a door in its home
  end net and a batting station. `buildWeightRoom` and `buildBattingCages`
  return their `TrainingSpot`s, which `BallparkManagement.training` collects
  on every rebuild.
- The executive offices hold one room you can walk into (a door gap,
  walls, floor, ceiling and a light; `OfficeRoom`). Standing in
  `officeRoom.floor` prompts E to run the team, which calls
  `Ballpark.openManagement('team')` (the Team tab; `team.open(true)` marks the
  visit as from the office). Future office mechanics go there too.
- The bullpen (`bullpen.ts`, `buildBullpen`) is a 3.6 m wide walled lane past
  the outfield fence, out of the field of play: a regulation 60.5 ft mound and
  plate whatever the infield scale (`training/bullpenLayout.ts`), a backstop
  behind the plate, a bench and the end past the mound left open to walk in.
  It sits at `TierLook.spots.bullpen` (`BullpenSpot`: the plate and a turn,
  the rubber up local +Z): behind the right field fence along the lot's north
  edge for Sandlot to College, behind deep center for Minor and Major and
  behind the hologram board in Space. `TierLook.bullpenStyle` (`BullpenStyle`)
  dresses it: chain-link and a plank bench (High School, with a painted sign),
  padded walls, a net backstop and turf (College), a bench roof (Minor), a lit
  sign (Major) and glass with glow rings and a hologram sign (Space).

## Team and seasons (`app/src/game/team/`, `packages/shared/src/team.ts`)

Buying the ballpark buys the team. `Team` (one per `Game`, built before the
stadium) holds the roster, the season, championships won and the seasons
count, saved as `Snapshot.team` (`teamStateSchema`). `Team.ensure` gives an
owned ballpark with no team (an old save, or the purchase) `starterRoster()`.

- Players (`TeamPlayer`): name, position (`ROSTER_POSITIONS`, the practice
  game's fielder ids), level 1 to 10 and five ratings 1 to 100
  (`TEAM_RATINGS`: batting, fielding, arm, speed, pitching). `makePlayer`
  rolls each rating within `RATING_SPREAD` (8) of `levelRating(level)` (5,
  15, ... 95); `trained` adds a level and the gap between averages (10) to
  every rating. Recruit replaces the player at a position at that level or
  higher (`RECRUIT_PRICES`), Train is one level (`TRAINING_PRICES`).
- `lineup.ts` `lineupPlayer` is the one map from ratings to engine knobs,
  straight lines over 1 to 100: Strength 8 + 0.5 arm, Speed 12 + 0.3 speed,
  `range` 0.55 + 0.006 fielding, batting difficulty 30 + 0.7 batting, power
  20 + 0.3 batting, pitching level 1 + 0.9 pitching. It was tuned with whole
  simulated seasons in node: equal teams score about 1.5 to 5 runs a game
  from level 1 to 10, and a team a level better wins about two in three.
- `season.ts`: `newSeason(tier, mine)` makes three `botRoster`s at
  `OPPONENT_LEVELS[tier]` (each player within a level, names from `names.ts`
  per tier) and a double round robin, `ROUNDS` twice: six games each, your
  team (index `MY_TEAM`, 0) always home since every game is at your park, bot
  pairs swapping home the second time. The user asked for "each team twice
  (8 games total)"; with four teams that is six per team, so six it is.
  `standings` sorts by win share, then run differential, then `coin` (a
  shuffle made at the start). `seedPlayoff` pairs the top two after the last
  regular game, your team home when in it. Games are `SEASON_INNINGS` (7)
  with extras to `SEASON_LAST_INNING` (10, a tie after); the playoff runs to
  20 and then the coin decides.
- `Team.update(budget)` runs every frame (also while paused): it queues the
  bots' games up to your next one, seeds the playoff, and steps
  `SimRunner`, which drains `simulateGame` generators for at most the
  budget (`PLAYING_SIM_MS` 2.5 ms on foot, `PAUSED_SIM_MS` 10 ms behind a
  menu). A simulated game takes about half a second of compute in all.
- Fans and concessions: `Game` calls `setGameOn('season', kind)` with
  `Ballpark.scheduledKind` (`season`, `playoff` or `scouted`, from
  `SeasonGameSetup.kind`) while the ballpark HUD shows such a game, and
  `setGameOn('practice', ...)` only for a practice game.
- Momentum (`packages/shared/src/momentum.ts`): `TeamState.momentum` is
  `{ form, glow }` (`teamMomentumSchema`, prefaulted so old saves are 0);
  `momentumValue` clamps their sum to -100..100. `Team.record` moves form
  for each of your games, played or simulated (`form x keep + swing x
  result`), `scheduleBots` adds `playoffBoost` when your team is seeded, a
  title adds `championshipBoost` to form and `championshipGlow` to glow,
  `startSeason` scales both by `seasonForm` and `seasonGlow`, and
  `setMomentum` (Sandbox) sets form and clears glow. `Game` copies
  `team.momentum` to the crowd and the stands every frame. `momentumCurve`
  maps momentum through a `[cold, steady, hot]` triple along two straight
  lines; `MOMENTUM_EFFECTS` (appetite, price) and `GAME_ATTENDANCE` are such
  triples. `TeamView.momentum` and `glow` feed the Team tab's Momentum
  section (`ui/MomentumMeter.tsx` and `ui/momentumEffects.ts`, shared with the
  stand screen and Sandbox). The championship is called the championship in
  the UI.
- Booking: `Team.update` also runs `book()`, which drops season bookings of
  an old season or of a played game and books your next game
  (`schedule.seasonStart(seasons, key, first)`, `first` while none of your
  games this season has a result) when none is; so old saves mid-season get
  booked on load, and a booking an old save made under the old two-a-day rule
  stays as it is. `record` calls `schedule.seasonPlayed(booking)` before
  removing it, and `missed(slot)` calls it too since `takeMissed` has already
  dropped the booking. `NextGameView.when` and `due` (open from its
  start), `Team.bookedSlot`. Play, Simulate, `begin` and board option 7 all
  refuse a game that is not due, and the Team tab disables its buttons with
  the start time. `Team.missed(slot)` simulates a game the schedule says was
  missed, and `record` removes your game's booking and calls
  `schedule.settle()`. `Team.label(slot)` names a booking for the Schedule tab.
- Your game: Play on the Team tab queues it (`Team.queued`) and
  `Game.startScheduledGame` starts it once the player is on foot inside the
  park (`Ballpark.inPark`: past the backstop, on the ground, inside the
  fence); board option 7 starts it at once. Walking onto the field while it is
  due and not queued opens the Team tab once a visit
  (`Ballpark.openManagement('team', false)`, `Game.promptedSlot`), so Play
  starts it as the screen closes. `Team.begin` builds the
  `SeasonGameSetup`; its `finish` records the result or simulates the rest
  first. Simulate on the Team tab runs it without you. `record(key, score,
  played)` pays `SEASON_WIN_PRIZES[tier]` per win and
  `CHAMPIONSHIP_PRIZES[tier]` for the title through `seasonPrize`, in full
  only when `played` (a live game whose `finish` came with `score.over`);
  simulated, missed and left-early games pay `SIMULATED_PRIZE_SHARE` (20%).
  It announces each result. `Team.stakes` words both for the Schedule tab
  label and `NextGameView.stakes` on the Team tab. A played win is pegged to
  `scoutPay` at the tier's middle `OPPONENT_LEVELS` (see ECONOMY.md); retune
  the two together. A game in progress is not saved: after a
  load it is played again.
- `Team.view()` (`TeamView`: roster rows, standings, schedule, the next game,
  status and the Standard upgrade note) feeds `TeamPanel.tsx`; `App` polls
  `game.management()` every `TEAM_REFRESH_MS` (300 ms) while the team is
  busy so standings and the sim status update live.

## Scouts and the schedule (`app/src/game/schedule/`, shared `schedule.ts`)

Scouts watch practice and training and offer a paid game for their team, with
or without the ballpark; every booked game, scouted or season, lives on one
schedule on the game clock. Numbers are in ECONOMY.md and the Scouts and your
schedule wiki article.

- Save: `Snapshot.schedule` (`scheduleStateSchema`, prefaulted): `games`
  (`scheduledGameSchema`, a union of `scoutedGameSchema` with both rosters,
  pay and position, and `seasonSlotSchema` with the season `key` and the
  team's season count), `nextId`, `nextScoutAt` and `lastSeasonDay` (the
  game day of the last season game's booking, null in older saves). Starts
  are clock `elapsed` game seconds. `Game.restore` restores it after the clock.
- `Schedule` (one per `Game`, built before `Team`): `slotFrom(lead, choices)`
  gives the first free start (`GAME_SLOTS.day`, plus `night` when
  `BallparkManagement.lit`) at least `lead` game hours away and `SCHEDULE.gap`
  from every booking, or a random one of the first `choices` (scouted games);
  `seasonStart(season, key, first)` books season games one a day at most:
  from the day after `lastSeasonDay` (unknown: today for a season's first
  game, else tomorrow), plus a rest day when the seeded roll
  (`createRandom(hashString('season-<season>-<key>'))`) is under
  `SCHEDULE.restChance` and it is not the season's first game, no earlier than
  `seasonLead` hours from now, at `SEASON_HOURS.day` (16) unlit, else `night`
  (19) or, on a `dayGameChance` roll, `dayGame` (13), falling back to the
  nearest free hour that day (`gap` from every booking) and then the next
  day; `book`,
  `remove`, `removeWhere`, `isOpen` (from its start), `settle` (a game just
  ended) and `takeMissed(gameOn)`: nothing while a game is on, else every game
  past `max(start, settledAt) + SCHEDULE.window`, where `settledAt` is the
  last game's end or the load. `reminder(playing)` is the HUD line
  (`GameStatus.gameReminder`, a `game__money` chip) within `SCHEDULE.remind`
  hours or once open; `view()` feeds the Schedule tab, naming season bookings
  through `seasonLabel` (`Team.label`).
- Reps: `Ballpark.watchReps` (start of `update`) reads each new
  `BattingPractice.hitId`/`hitKind` and the fielding and pitching
  `rulingId`/`ruling` once and calls `Ballpark.onRep` with a `PracticeRep`
  scored by `repQuality.ts`; `Training.onSet(station, score)` fires on every
  finished set, which `Game` sends as a rep of `SCOUTING.setWeight`.
- `Scouting.rep` moves `form` (EMA, `SCOUTING.formWeight`) and, for a rep of
  `goodRep` or more with no offer out, no scouted game booked and
  `nextScoutAt` passed, rolls `chance` (by `scoutLevel(stats)`) times the
  form's `formChance`. `makeOffer` builds two `botRoster`s in the league whose
  weakest `OPPONENT_LEVELS` fits the level, the pay (`scoutPay(level, form)`
  times the spread, rounded to `SCOUT_ROUNDING`), the start
  (`slotFrom(SCHEDULE.scoutLead, 2)`) and a suggested position per drill.
  `ScoutNpc` (an `Avatar`, `SCOUT_LOOK`) starts at the farthest of 8, 6, 4 or
  2.5 m round the player on one of 16 headings with `clearLine` to them and
  walks up at 1.6 m/s; on arrival, after 15 s, or at once indoors in town or
  with no clear spot, `onOffer` opens `ui/ScoutPanel.tsx` (App mode `scout`,
  `Game.onScout`, `scoutOffer`, `answerScout`). Driving off, jail or a game
  calls the offer off. `answer` books it or not, sets `nextScoutAt` to
  `cooldownHours` on, and the scout walks off. Scout chance and pay are
  random; fielding is not touched.
- `Game.stepSchedule` (every playing frame) walks the scout, takes missed
  games (a scouted one is announced and pays nothing, a season one goes to
  `Team.missed`) and calls `startScheduledGame`: on foot inside the park with
  no game on, a due scouted game starts (`playScouted`: `scoutedSetup`, the
  scout's team home on your side, `SEASON_INNINGS` with extras to
  `SEASON_LAST_INNING`, `Ballpark.practiceEntire`); its `finish` removes the
  booking, settles and pays `pay` only for a score that is over. It never
  touches the team, so momentum and the season are left alone. A game in
  progress is not saved; after a load its booking is still due.

## Concessions and the crowd (`app/src/game/ballpark/concessions/`, `ballpark/crowd/`)

- Data in `packages/shared/src/concessions.ts`: `CONCESSION_ITEMS` and
  `CONCESSION_MENU` (`ConcessionItem`: base price, appeal, stand level and
  tier needed, kit cost, signature), `CONCESSION_SIGNS` (every stall sign;
  `StadiumPiece` `stall.text` is typed as one, so a new sign is a type error
  until `CONCESSION_SIGNATURES` names its dish), `CONCESSION_LEVELS`,
  `CONCESSIONS` (food cost, fan appetite, game markup, elasticity),
  `CONCESSION_TIER_MARKUP`, `GAME_ATTENDANCE` (`GameKind` practice, season,
  playoff and scouted, each a momentum triple, scouted flat since its fans
  come for the scout's team; `gameAttendance`), `SELLING_GAMES` (season,
  playoff and scouted) and the price helpers (`concessionFairPrice`, always
  the game day price at a momentum, and `concessionDemand`). The save is
  `snapshot.concessions` (`concessionsState.ts`: a `ConcessionStand` per stall
  spot with level, menu, prices, cash and books), defaulted so old saves
  start every stand at the base level; an old save's `savedAt` is dropped.
  Numbers are in ECONOMY.md.
- Every `stall` piece in `tiers.ts` carries a `spot` id (`first-concourse-1`,
  `right-court-2` and so on), so a stand keeps its state when the park grows;
  Space's food courts reuse Major's spots with new signs, and `settle` swaps
  the old signature on the menu for the new one and drops items the tier
  cannot sell.
- `ConcessionStands` (owned by `Game`) reads the stalls from
  `TIER_LOOKS[tier]` on `setTier`, which `BallparkManagement.onRebuild` calls
  after every rebuild (and `Game` calls with sandlot at start). `trade` runs on
  the store clock beside `Downtown.trade`: each item wants
  `footfall x appeal x concessionDemand(price, fair)`, where footfall is the
  crowd's attendance times appetite times the momentum's appetite over the
  number of stands, and only while `selling` (`Crowd.selling`: a season,
  playoff or scouted game on); otherwise `trade` returns at once. A stand sells `min(wanted, service)` a minute,
  fractional sales carried in `progress`. Each sale pays its food cost and
  fires a `StoreSale` with storeId `concessions`, so the sale feed shows the
  whole park as one line. `walk` gives the prompt in front of a counter
  (within 2.2 m across, 0.9 to 3.2 m out, 1.3 m in height) and opens
  `ui/ConcessionPanel.tsx` (App mode `concession`, through
  `Game.onConcession`, `concessionView`, `concessionAct` and
  `closeConcession`), which shows the team's momentum. Nothing trades while
  the game is closed. Stands are on the city map as `concession` points.
- `standDressing.ts`: `dressStand` adds each level's look over the baked stall
  (menu board and till, then lit trim, pendant lamps and a drinks cooler, then
  a lit sign frame and a warmer cabinet), no colliders or shadows, all stands
  baked together (about 7 draw calls); `standVendors` puts 1, 2, 2 or 3
  vendors behind the counter by level.
- `crowd/Crowd.ts`: two `InstancedMesh`es sharing one `MeshLambertMaterial`
  (`fanMaterial.ts`, colours from per-instance `fanShirt`, `fanSkin` and
  `fanMood` attributes and a per-vertex `fanPart`, bob and sway in the vertex
  shader, arms lifted and a bounce on `fanCheer`), no shadows: seated fans
  (`MAX_FANS` 7,500 drawn, enough for every Space seat, 46 triangles each, up
  to about 345k triangles in one draw call when packed) and standing figures (vendors in the tier's trim colour, then fans at
  the backstop rail in a park with no seats). `crowdSpots.ts` puts one seat
  every `SEAT_SPACING` along every `seats` and `stand` row (Major 7,048 seats,
  Space 7,488, Minor 1,762, leaving out seats under a press box), shuffled per tier so any share spreads over the
  park. `Game.setGameOn(source, kind)` stacks sources (the practice game sets
  `practice` from the HUD; season games `season` or `playoff`, and null when
  over); the fullest kind at `Crowd.momentum` sets the share and
  `attendance` counts everyone even past what is drawn. `Crowd.follow` cheers
  when the practice game's runs or hits go up; `Game.cheer(strength)` is
  there for other games. The crowd's sound is `CrowdNoise` (see Ballpark sounds
  under Sound), fed from `Crowd.update` and `Crowd.follow`.

## Game modes (`packages/shared/src/gameModes.ts`)

Every game is Sandbox or Standard, picked on Home when a fresh game starts
(Play before any game, or New game) and fixed for that game and its save.
Features read the mode's rules, never the mode string: `gameModeRules(mode)`
returns a `GameModeRules` (`name`, `blurb` for the picker, `startingMoney`,
`canEditStats`, `specialCarsUnlocked`, `sandboxSettings` for the pause menu's
Sandbox tab, `canStopClock` for switching off automatic day and night,
`upgradeNeedsChampionship` for gating ballpark tiers on the team's
championship, Standard only). A new rule goes on that interface.

- Sandbox: `SANDBOX_STARTING_MONEY` ($10,000,000), the Sandbox tab (stats set
  from sliders there, automatic day and night on or off, time speed, buy all plots), special
  cars drivable from the start. Standard: `STANDARD_STARTING_MONEY` ($15,000),
  stats only from training, the day and night cycle always running, special cars
  bought first.
- `Snapshot.mode` defaults to `DEFAULT_GAME_MODE` (`sandbox`), so saves from
  before modes load as Sandbox, and `ProfileSummary.mode` defaults the same
  way for profile items without the attribute. `Session.mode` is the mode
  picked for a fresh game (`GameOptions.mode`); `Game` calls
  `Economy.begin(snapshot?.mode ?? mode)` before restoring, so a save keeps
  its own mode and new games get the mode's starting money.
- Special cars (`SPECIAL_CARS` and `SPECIAL_CAR_PRICES` in `economy.ts`, each
  a fleet `VehicleKind`; today only `superCar` at $400,000) are drivable when
  `Economy.hasCar` (the mode unlocks them, or `Economy.cars` holds it, saved as
  `Snapshot.specialCars`). They are sold only at the car dealership: the first
  special car spins on the showroom's main display (`BuildingPlan.display`,
  `showroomDisplay` in `stores/showroom.ts`, a plinth, a turntable with the car
  merged per layer and an additive beam, 8 meshes), shown in Sandbox always and
  in Standard until bought. Its screen buys it with `Economy.buyCar` (free when
  `hasCar`, so in Sandbox), then `Fleet.summon` moves the one fleet super car,
  repaired, into the dealership's bay and seats the player. Sandbox also keeps
  it parked by the spawn. `Game.lockedCar` only blocks entering an unbought one.
- New game never overwrites a profile: it detaches from the one in use. Save
  over is offered only on profiles of the same mode (the Profiles tab says
  which mode each holds), and the API refuses a save whose mode differs
  (`409 mode_locked`): `saveProfile` conditions on `mode`, and a profile with
  no `mode` attribute takes only Sandbox saves, writing the attribute. Saves
  are otherwise client-trusted (money and stats come from the client), so the
  lock guards against flipping a save by accident, not against a modified
  client.

## Player stats and training (`app/src/game/stats/`, `app/src/game/training/`)

- `packages/shared/src/playerStats.ts` holds `STATS` (strength, contact,
  speed, control), 1 to 100 with every player starting at `DEFAULT_STAT` (20), their
  names and blurbs, and `playerStatsSchema`. Bots read stats the same way.
- `stats/effects.ts` turns a stat into a multiplier: exactly 1 at 20, so the
  base tuning is the default player, a straight line down to 1 and a power
  curve (exponent 1.8) up to 100, so the top end gets a bit ridiculous.
  Strength: `batSpeedFactor` (0.93 to 1.88: a perfect full swing at a default
  fastball carries about 375 ft at 20 and 700 at 100) and `throwSpeedFactor`
  (0.92 to 1.635: the player's full-effort four-seamer is 92 mph at 20 and 150
  at 100); fielders' throws use `fieldThrowFactor`, the same capped at 1.4
  (119 mph) so throws to the bases stay controllable. Contact:
  `batSizeFactor` (0.9 to 2, on top of the difficulty's bat scale). Speed:
  `runSpeedFactor` (0.9 to 2.5: a sprint is 8 m/s at 20 and 20 at 100, on
  foot, fielders, runners; `Player` already splits moves into 0.25 m steps,
  so nothing tunnels through walls) and `diveSpeedFactor` (0.95 to 2.2, so a
  dive still outruns the sprint it comes out of). Control:
  `pitchSpreadFactor` (1.15 to 0.2) scales `PlayerPitcher`'s aim knock on
  pressing and its release scatter; Strength stays the pitch speed.
- `stats/notes.ts` `statNote` says what a value means for the Stats tab: the
  max carry (worked out with `batContact` and `flyBall`, cached per value),
  pitch and throw speeds, bat size and sprint speed.
- `Game.editStat` is the Sandbox tab's way in and refuses unless the mode's
  `canEditStats`; training and restore call `setStat` directly.
- `Game.setStat` clamps, rounds to 0.1 and pushes the stats to the player
  (`speed`) and `Ballpark.setPlayerStats` (bat size and strength in
  batting practice, the player's fielder in fielding practice).
- `Training` offers the station whose exit is within 1.2 m (E), holds the
  camera on the spot's `view` and runs a `MiniGame` driven by Swing presses:
  `BenchPress` (Strength, 8 reps stopping a needle in a narrowing band),
  `Treadmill` (Speed, 15 s matching a rising belt pace by tapping),
  `CageSwing` (Contact, 8 pitches: the bat starts off to one side of where
  the ball will arrive, and the player moves it onto the ball and clicks as
  the closing ring meets it; the bat is locked in the 0.9 s between pitches),
  `BullpenSet` (Control, 8 pitches on the bullpen mound to a glove spot the
  bot catcher calls, with `PlayerPitcher`'s controls; `MiniGame.update` gets
  the held state for it).
  Each cage swing also takes a `SwingSnapshot` in the cage's own -1..1 units
  (no zone, a round bat, no power, the set's timing window and 0.03 s
  perfect), which `Training` keeps between sets until the next swing or
  stepping off and passes as `TrainingHud.swing` to the same snapshot panel.
  E, or moving after 0.5 s, steps off at the exit. After a set ends, Swing
  waits 1.5 s (`REST`) before starting the next, so fast clicking can't run
  straight into another set.
- Each game takes the current value of the stat it trains, and
  `training/difficulty.ts` sets how hard the set is from it, on one curve
  every game reads (so any station that builds these games inherits it).
  `trainingDifficulty` is 0 at 1, 1 at 30 and 2 at 100, rising as a 1.6
  power past 30 (`STEEPNESS`), so the middle levels already feel it and the
  last levels climb hardest. Each knob is a `TrainingKnob` [easiest, normal,
  hardest] read with `trainingKnob`. Bench: needle sweep 1.1 to 0.75 to
  0.5 s, band 0.24 to 0.16 to 0.1 wide, the score of a press at the band's
  edge (`EDGE`, dead center is always 1) 0.8 to 0.65 to 0.45, slack past it
  0.2 to 0.13 to 0.06 (a press just outside scores half the edge score).
  Treadmill: band half width 0.1 to 0.055 to 0.03, slack 0.13 to 0.07 to
  0.03, the belt's start pace 0.25 to 0.35 to 0.5 and top pace 0.6 to 0.85 to
  0.97, and a surge of 0 to 0.05 to 0.1 above and below that climb on a 4 s
  sine once the warm-up ends (the belt never passes 0.97). Cage: the ball is
  always 0.11 of the zone's half width (`BALL`); the bat starts 0.35 to 0.7
  to 1.5 half widths from the ball (`START_OFF`, never less than clear of
  it, and shortened only when the zone has no room in any direction), pitch
  travel 1.5 to 1.2 to 0.75 s (first) and 1.1 to 0.9 to 0.5 s (last), and
  the timing window only narrows a little, 0.24 to 0.2 to 0.15 s. The only
  random parts are the bench band's spot, the ball's spot and the side the
  bat starts on. Labels: easy to 0.6, normal to 1.05 (about level 40), hard
  to 1.25 (59), very hard to 1.5 (75), brutal to 1.8 (90), then elite.
  Bullpen: the glove's radius 0.15 to 0.1 to 0.05 m, the miss that still
  scores 0.55 to 0.45 to 0.3 m and the delivery at pitching difficulty 8 to
  25 to 75.
  The HUD shows `difficultyLabel`, as "Level 98: elite". The gain per set is
  not tapered further: at 98, `gains.ts` gives little more than its 0.1
  floor, and the floor only for a set scoring 0.5 or more, which the harder
  set makes rare.
- `gains.ts`: a set gains `4 x score x room left x 0.65^recent sets` (at least
  0.1 for a score of 0.5 or more), so the top takes many sets; tiredness
  (`recent`) wears off over 90 s per set. A gain raises a HUD toast.
- The connector's `get_profile` returns `playerStats`, and `thieving` (`level`, `xp`).
- Thieving is not a `STATS` entry: it lives in `Crime` (see Thieving under
  Crime). `StatsPanel` draws it after the four stats from `thievingXp`, a
  1 to 10 slider in the Sandbox (`Game.editThieving`, also gated on
  `canEditStats`, which sets the level's starting XP).

## Random city (`game/citySeed.ts`, `CityDesign.ts`, `CityHost.ts`)

Every new game gets its own city from a 32-bit seed, saved as
`Snapshot.citySeed` (shared `snapshot.ts`, nullable, defaulting to null). Null
is the classic city: every save from before seeds parses to it and keeps every
building, store id, home, tree, lamp and parked car exactly where it was.
- `cityDesign(seed)` returns a `CityDesign`: City's three stream seeds (core
  blocks, outer rings, big lots), the fleet seed, the `buildingSalt` behind
  every `BuildingRecord.seed`, and the dealership and mechanic blocks with the
  `bigLots` they are built as. `cityDesign(null)` is the classic constants
  (`CLASSIC`); a seed draws them, picking the two blocks from `freeCoreBlocks()`
  (core blocks that are not the park, plaza, ballpark or a plot).
  `newCitySeed()` uses `crypto.getRandomValues`.
- `Game extends CityHost`, whose constructor builds `this.city` from the
  options' snapshot (`citySeed`, null if absent) or a new seed, so every field
  initializer of `Game` can use `this.city`; `Fleet` takes
  `city.design.fleetSeed`; `Game.snapshot` writes `city.design.seed`.
  `City`, `BuildingRegistry` and `Fleet` all take the design (or its seed)
  explicitly; the overview builders pass `cityDesign(null)`, so Home and the
  capture show the classic city.
- In `City`, a seeded city also draws, per block (not the park), whether the
  edge lamps stand at the 8 m spots instead of the 0 and 16 m ones and how
  likely each tree spot is filled. The classic path draws nothing extra.
- Keeping the classic city exact: never add or reorder a draw on City's shared
  `this.random` (or the registry's, planning's or the fleet's streams) on the
  classic path. Randomness for looks, such as a building's style, comes from
  its own stream, for example `createRandom(hashString(`${design.buildingSalt}:${building.id}:look`))`.
- Rules in seeded cities: `BuildingRecord.usable` includes buildings on a
  ballpark plot (`BuildingRecord.plot`); the ballpark lot and expansion ground
  that is not a plot stay unusable. The dealership, Misters Pizza, the
  mechanic and every `LANDMARKS` building are picked off the plots only
  (seeded: at random from the `SPREAD` nearest that fit). Stores and homes may
  stand on plots. `keepFreeFronts` tops up store floors off the plots to
  `FREE_FRONTS`, and `planCity` gives every `SHOP_KINDS` kind a front off the
  plots, taking only from a kind with one to spare and never a barbershop.
- Placing a new kind of building with the seeded planner:
  - A one-off building (a police station, say): add its role to
    `BuildingRole`, a colour to `ROLE_PINS` in `Downtown.ts`, and a
    `LandmarkSpec` (`role`, ground floor `width` and `depth`) to the end of
    `LANDMARKS` in `buildings/landmarks.ts`. The registry gives it a free plain
    building and 1 to `maxFloors` floors; `planFloor` makes its floors ordinary
    shops unless it is given a hall like the gym's (`planHall`, `FloorPlan.hall`).
    In a classic save the new landmark takes a building that was plain (and
    possibly a home), which `Homes.restore` refunds.
  - A new kind of shop: add it to shared `SHOP_KINDS` (and its `STORE_*`
    tables); `planCity` then guarantees one front off the plots in every city.
- Checking a rule: the city, registry, `planCity`, `Fleet`, `Downtown` and
  `BallparkManagement` build in Node with tsx and a stub `document` (2D canvas
  calls as no-ops), which is how to assert a rule over many seeds.
- Plots: `BallparkManagement.occupants(plot)` (set by `Game` to
  `Downtown.ownedOn`) names the stores and homes the player owns there; a plot
  sign will not sell, the next tier's `reason` and each `PlotRow.sellFirst`
  say what to sell, and `plotSale` (Sandbox Buy all plots) refuses while any
  are owned. `BallparkManagement.onGrow(plots)` runs as each tier grows (also
  on restore) and `Game` points it at `Downtown.clearPlots` plus a minimap pin
  refresh: the plans on those plots leave `plans`, `fronts` and the ledger
  (`StoreLedger.remove`, which refunds anything still owned and fires a
  `StoreSale` with `removed`, which drops the store's sale feed lines), their
  part of the baked shells collapses (`shellRanges`, tags `shell:<id>`) and
  their shell colliders leave the grid; homes there leave `Homes.candidates`;
  a loaded floor or open screen of a gone building is dropped (`dropGone`).
  `StoreView.plotNote` tells a store or home on a plot when it goes.
- `Downtown.clearDriveways` (after `placeSpecialCars`, so after saved poses)
  takes the parked cars out of the 9 m in front of drive-in doors; the classic
  city has none there.

## Parking garages (`app/src/game/garages/`)

Each city has 2 to 4 (`GARAGE_COUNT`) open-sided concrete garages, 3 to 5
parking decks (`GARAGE_DECKS`, `LEVEL` 3 m apart) plus an open roof.
- Sites: `garageSites(random)` (`sites.ts`) picks `GarageSite`s (`i`, `j`,
  `side`, `decks`) from outer-ring blocks that touch neither the ballpark lot,
  a plot nor a tier expansion, at least 2 blocks apart (3 when there is room).
  `bestSide` picks the entrance face whose driveway road point is not blocked
  and whose roof jump points into the city. `CityDesign.garages` holds them:
  seeded cities draw them with the design's last draw; the classic city uses
  `CLASSIC_GARAGE_SEED`, so classic saves gain the same garages too. Core
  blocks are never used, because the registry's roles (dealership, mechanic,
  pizza, landmarks) come from core buildings; outer blocks only lose plain
  buildings, homes for sale and the odd unowned store. `withoutOwned(design,
  ids)` (applied by `CityHost` with the snapshot's owned home and store ids)
  drops any garage on a block holding a building the save owns.
- `City.buildBlock` runs `buildBuildings` for a garage block inside
  `discard()`, which keeps its draws on the shared stream and throws away what
  it built, so every later block is unchanged, then `buildGarage` adds
  `dressGarage`'s `Decor` meshes (solid, detail, glow on `lampMaterial`) and
  the two "P" signs (`sign.ts`, `setGarageDarkness` from `City.setDarkness`).
  Everything is baked with the rest of the city.
- `Garage` (`Garage.ts`) works in its `BuildingFrame` (s along the street face,
  -17 to 17; v into the block, 0 to 34; `layout.ts` has every measurement):
  `parts`/`colliders` (deck slabs, parapets, strip walls, the core, pillars,
  roof lamp posts), `slopes` (one ramp per deck in the right-hand lane
  `RAMP`, plus the roof `KICKER`), `bays` (18 per deck, roof excluded),
  `outline` for the maps and `path`, the police way up. `surface(x, z, limit)`
  is the highest ramp under a point no higher than `limit` (slabs are box
  colliders, ramps are not). `Garages` (`City.garages`) wraps the list:
  `colliders` go into `Game`'s grid next to the city's, `surface` feeds
  `Game.groundAt` and `Player.surface`, `bays` feeds `Fleet`, `outlines` feeds
  the minimap, city map and overview.
- Ramps and air: `Vehicle.settle` follows `groundAt` (boxes plus ramps), with
  `lift` for height above the street, pitch from the grade and `airborne` once
  the ground drops more than `STICK` below; in the air the car keeps its speed
  and falls with `AIR_GRAVITY`. A landing faster than `LAND_SOFT` sets
  `touchdown`, which `Crashes` turns into an impact through
  `Collisions.land`. Collisions skip vehicle pairs that do not overlap
  vertically, explosions skip vehicles 2.5 m apart in height, and the walking
  `Player` steps onto ramps through `onSlope`.
- Cars: `Fleet` gets each garage's bays and `fillGarages` stands up to
  `MAX_GARAGE_CARS` (8) sedans, SUVs and pickups per garage from its own
  stream (`seed + 7919`). They are `staged`: parked and present, never in
  `ordered`, so no id and never saved; a stolen one is back in its bay after a
  load unless the player claimed it in their garage (`keep`). Stealing goes
  through the usual parked-car path (`Game.nearest` with height, value heat).
  Carjacking traffic needs the player below `STREET_LEVEL` (1.6 m).
- Police: `PoliceWorld.garageStep` is `Garages.step(x, y, z, tx, ty, tz)`:
  out of a garage the target is not in, through `Garage.step` back down the
  path to the entrance; into the target's garage from its entrance (outside,
  `inside: false`, so the driver routes over the road graph to it); then
  along `path` toward the target's `progress` (ramps count height
  `CLIMB_WEIGHT` times). The ground deck is a dead end, so its loop is a side
  chain (`ground`) leading back to the first ramp's foot. A chaser more than
  `OFF_PATH` from the path first heads straight for it, out of the bay. Null
  means the two are on one deck of one garage with nothing between them.
  `Officer` drives the steps direct at `GARAGE_PACE` (8 m/s), walks them on
  foot with `body.surface` set, and only tases on the same level.
- Maps: a `parkingGarage` POI kind (`garage:i,j`, at the entrance) on the city
  map and as minimap pins; `paintCity` paints the outlines (deck, darker ramp,
  bay lines). `Game` clears curb cars from the driveway (`fleet.clearArea`)
  and tow trucks leave anything within 2 m of a garage alone.

## Downtown buildings and stores (`app/src/game/buildings/`, `streets/`, `stores/`)

- `buildings/registry.ts` is the one building registry: a `BuildingRecord`
  per city building (stable `id` from `City`, the `CityBuilding` footprint and
  height, `role`, `floors`, `usable`, `plot`, `seed`). `usable` is false for any
  building overlapping a buyable area, worked out at runtime from
  `PLOT_SPECS` and every `TIER_EXPANSIONS` area, so new plots are excluded
  without edits; a seeded city counts buildings on a plot as usable (see
  Random city above). From the usable core blocks off the plots it picks the dealership (the
  biggest building in the design's dealership block, else the largest at least 14 m
  square; `carStore`, one tall floor), Misters Pizza (nearest the park), the
  mechanic (the biggest plain building in the mechanic block, else the nearest
  11 by 13 m one) and each of `LANDMARKS` (the gym, 9 by 14 m, batting cages, 8 by 16 m, the police station, 10 by 10 m, and the Sketchy Shop, 6 by 6 m), then marks plain buildings as `store` by chance (18% next to the
  park, 10% elsewhere in the core, 5% outside). Floors are random from 1 to
  `maxFloors` (height over `INTERIOR_FLOOR`, 4 m). Every usable `plain`
  building is a home for sale (see Homes below); it keeps the `plain` role.
- `buildings/frame.ts`: a `BuildingFrame` puts the door face on `s`, depth on
  `v`, the door at the origin and a heading that is a multiple of a quarter
  turn. `planning.ts` (`planBuilding`) makes every floor one store filling the
  whole room, the elevator at the back and wall `SlotPlan`s along both sides
  and the back (two rows, up to 40; `roomSlots`). `legacyStore` replays the old
  shop-per-cell picks so each floor keeps the id, kind and name of the store
  the old layout put first, and `StoreLedger.restore` moves a saved store
  whose front is gone to the one front of its kind (the singletons) or refunds
  what was spent on it. The mechanic's garage and the dealership's showroom bays
  (28 in the whole-block building) are planned here too.
  The mechanic's, gym's and cages' ground floors are one `hall` room
  (`planHall`). `cityPlan.ts` plans every enterable building and then makes sure each
  `SHOP_KINDS` kind has a front off the plots, swapping one in if the seed
  missed it, so every kind is reachable however far the park grows.
- `City.openBuilding(id)` collapses the building's box and door (its bake tag
  ranges) and returns its collider; `Downtown` drops it from the grid (it stays
  in `city.colliders` for the minimap). `shell.ts` builds walls with a
  doorway and a roof for each opened building; all shells bake together (12
  draw calls).
- Interiors stream: only one floor is built at a time, for the building the
  player is in or the nearest door within 26 m. `InteriorBuilder` places
  boxes and panels in the frame, collects colliders and `bake`s, converting
  `interiorPaint`/`interiorGlow` materials into shared vertex-coloured finishes
  (`paintedFinish`, quantised roughness, metalness and glow), so a loaded floor
  is 6 to 10 draw calls and builds in about 25 ms. `floorStructure.ts`
  (floor, ceiling and its collider, slabs, the elevator) is shared by every
  floor; `decor.ts`, `SignAtlas.ts`
  and `stores/dressStore.ts`, `garage.ts`, `showroom.ts` dress them by tier.
  Interior meshes cast no shadows.
- `packages/shared/src/stores.ts` holds the kinds, names, `STORE_ITEMS` and
  `CAR_STATS`; `storeEconomics.ts` the prices and formulas (see ECONOMY.md);
  `storesState.ts` the saved state (`snapshot.stores`: owned stores with
  tier, spent, stock and items per slot, restocks, marketing, and the books:
  `cash`, `revenue`, `restockSpent`, `sold`, and `day`, `dayRevenue` and
  `daySold` for the game day they count, and `manager` (`storeManagerSchema`:
  `hired`, `name`, `paid`, prefaulted), all defaulted so older saves load;
  the pizza job and `savedAt`).
- `stores/StoreLedger.ts` keeps every front's stock and money. Unowned
  stores are always full and rotate each slot every 600 s on its own clock
  (a car or jewel bought there stays gone until it rotates). Owned stores
  sell one unit every `saleInterval` store seconds (`tick(seconds, day)` from
  `Downtown.trade`; `saleSeconds` is the 1x pace), into the store's `cash`
  rather than the player's money, and fire `onSale` (a `StoreSale`) for each.
  `takeProfits` moves the cash to the player; `orderRestock` pays from the
  cash first, then the player; `sellStore` and a restore refund add the cash.
  Restock tops every slot up to full (paid per missing unit at wholesale).
  `catchUp` trades real seconds away (`OFFLINE_CAP_SECONDS`, 8 h, at the 1x
  pace, since the clock does not run while the game is closed) with no feed.
  `today(owned)` gives the current game day's takings; while the ledger has
  no day yet (a restore runs before the clock ticks) sales keep the store's
  saved day. Stock is 1:1 with the shelves: `slotUnits` units per slot, and
  `stores/shelfLayout.ts` (`shelfSpots`) gives one `ShelfSpot` (offset across
  or up the slot and a scale) per unit, so `ItemShelves` draws one model per
  unit in stock and a sale removes one. `restore` clamps saved stock to
  `slotUnits`. `ItemShelves` merges the wall items into one mesh per
  material, rebuilt when the ledger's version moves (every sale), at most
  every `SHELF_REFRESH` (0.25 s) so sped-up time cannot rebuild every frame;
  `items.ts` draws each item from its Sculta model (see Prop and item models).
- Store managers (`STORE_MANAGER`, `managerFee`, `managerCut` in shared
  `storeEconomics.ts`; see ECONOMY.md). `StoreLedger.hireManager` takes the
  fee from the store's cash first, then the player, and picks a name from
  `MANAGER_NAMES` (shared `stores.ts`); `fireManager` refunds nothing.
  `sellOne` keeps revenue gross and moves the manager's cut (a share of the
  sale less the item's wholesale cost, so no kind sells at a loss) from the
  cash into `manager.paid`; the sale feed gets the net amount. `manage` runs
  before every sale in `tick` and `catchUp`: once a managed store is down to
  `restockBelow` of its capacity and no truck is due, `managerOrder` buys as
  many units as the cash covers if that is at least `batch` of the wall (or
  the whole gap), with no truck, through `refill` (emptiest slots first, an
  empty slot takes new stock; `fill` is a full `refill`), and fires `onSale`
  with `restocked` set. It never spends the player's money: `managerShort`
  is what it waits for, shown on the screen. `takeProfits` leaves
  `managerFloat` (the restock price of what has sold, capped at the cash) in
  a managed store, so its manager never stalls on an empty wall. The books
  add `managerPaid` and profit is takings less restocks and manager pay.
- `stores/ManagerBot.ts`: one `Avatar` (white shirt, dark trousers) built once
  in `Downtown` with a uniform worn on the torso (`Avatar.wear`: a vest
  shaped from the torso's own profile (`torsoGeometry`)
  recoloured to the store's `KIND_ACCENTS`, collar, placket, tie and a name
  badge) and a clipboard on `Avatar.hand`, each baked to one mesh per
  material, casting no shadows. `Downtown.staff` shows it while the loaded
  floor's store has a manager and hides it otherwise. It walks
  `stores/managerRoute.ts`'s `RouteNode` graph in the building's frame at
  1.15 m/s: in a shop a front lane behind the counter, a back lane in front of
  the elevator and columns down the middle and the side aisles (between
  `islandSpots`, shared with `dressStore`, and the wall shelves, or near the
  walls without islands); in the mechanic's garage the two side walls and the
  back, clear of the bay; in the dealership the center lane from behind the
  counter. At a node it picks a link other than the one it came by, and may
  stop to face the shelf or counter. The player within 1 m ahead stops it; held
  up 1.4 s it turns back.
- Sale feed: `Game.listenSales` (a stable bound function) relays the
  ledger's sales to `ui/SaleFeed.tsx`, mounted while playing. It buffers
  sales and flushes every 400 ms, merging a store's new sales into its line
  while that line is under 1.5 s old (an item name, `x3`, or `N items` when
  they differ), keeps at most four lines (three under 600 px wide) and drops
  each after 4 s; a `removed` sale (a store torn down) drops that store's lines. A manager's restock (`StoreSale.restocked`) is its own line,
  `Manager restocked N items` and the cost, merging only with restocks. It
  sits bottom left (`.sale-feed`), raised to 160 px on
  coarse pointers to clear the touch stick, and draws under notices. The
  store panel's Manage section shows the books (cash, today, all-time
  takings, restock spend, manager pay, profit, items sold), Take profits and
  the manager's hire or let-go button with any cash it is waiting for.
- `streets/RoadGraph.ts`: road nodes and edges (skipping `BALLPARK_LOT` and
  the expansions), BFS `route`, `curb` stops for north or south doors and
  right-hand `lane` paths. `RestockTrucks` drives a scripted semi (a
  kinematic `Vehicle` moved with `moveTo`) in from 45 m outside the map to the
  curb, unloads crates for 7 s, fills the store and drives off the map; a
  knocked, wrecked or burning truck still counts as delivered. It stops for
  any obstacle point within 7 m ahead in its lane, for 5 s (`WAIT_LIMIT`),
  or 15 s when one of them is a traffic car (`TRAFFIC_WAIT_LIMIT`), then
  drives on and shoves whatever is in the way.
- `stores/PizzaJob.ts`: hire, quit, start and cancel; a run picks a customer
  160 to 700 m away by road and pays from `PIZZA_JOB` (priced on the streets
  graph's lane route), ticking down to 0. `Downtown` sets the customer's door
  as `Game.navigation`'s destination (`source: 'delivery'`, `exact`, 12 m
  radius, replacing any waypoint) and its `onArrive` marks the delivery
  arrived; ending a delivery clears the destination only while it is still
  the delivery's. Once there (under 7 m/s) the player gets out and walks to the
  door (`delivering`), then is paid.
- Barbershops are `barber` fronts (in `SHOP_KINDS`, weight 0.8, no wall
  slots, `stores/barber.ts` dresses chairs, mirrors and a pole) and not
  ownable (`ownable()` in shared `stores.ts`). E at the desk opens the
  `barber` screen: `Game.barberCamera` turns the player to the mirrors and
  frames their face, `ui/BarberPanel.tsx` edits an `Appearance`
  (`packages/shared/src/appearance.ts`: skin, hair colour and style, facial
  hair, shirt, trousers, shoes, cap and its colour) with `Game.previewLook`
  on the live figure, and `Game.buyLook` charges `barberPrice` (a fee per
  changed field, `BARBER_FEES`). The look saves as `snapshot.appearance` and
  `Avatar.setAppearance` applies it to the one player figure used everywhere.
- The city gym and batting cages (`gym`, `cages`, not ownable) build the
  ballpark's own `buildBench`, `buildTreadmill` and a cage lane with a
  `ParkBuilder` in `stores/trainingHall.ts`, and give `Training` field-space
  `TrainingSpot`s with a `fee` from `trainingFee` (shared
  `storeEconomics.ts`, the one place a game mode could waive it). `Training`
  charges it through its `pay` hook when a session starts; the ballpark's
  stations have no fee.
- `stores/Downtown.ts` owns all of it for `Game`: `update` (sales, trucks,
  streaming), `walk` and `drive` (prompts, E to open a store screen, the
  elevator, the delivery), `view`/`act` (the `StoreView` and `StoreAction`s the
  `StorePanel` shows and sends), `state`/`restore`, and `places()`, the
  `PlaceOfInterest` list (id, kind, name, building, floor, position, owned)
  that `Game.mapPoints()` adds to the city map, one POI kind per store kind
  (`stores/storePoiKinds.ts`, styles in `worldmap/poiKinds.ts`). Buying a car calls `OwnedCars.buy`
  (`Fleet.adopt`, after the seeded vehicles, so their ids stay put) in its bay facing the
  door and seats the player; the mechanic calls `Vehicle.repair()` for the
  vehicle in its bay (it also clears a wreck). Wrecks are written off unless
  they are the player's (`writtenOff`). The repair price of an owned car is
  `ownedRepairPrice`, never above its rebuy price.
- Owned cars (`stores/OwnedCars.ts`, `Downtown.owned`): `records`
  (`OwnedCar`: `model` from `OWNED_CAR_MODELS`, which is the dealership
  models, `CLAIMABLE_VEHICLES` and `starter`; `color`; `look`; `fleet`, the
  seeded id of a claimed city car or null; `lost`, towed away) with their
  vehicles in the same order. `buy`, `claim` (a seeded vehicle keeps its id
  and stores it in `fleet`; an extra or a loose stolen car gets one through
  `Fleet.keep`), `lose`, `waiting()` (`WaitingCar`: wrecked or lost) and
  `bringBack` (`Fleet.summon` to the bay, `repair`, `lost` off). Every record
  with `fleet: null` made a vehicle appended after the seeded ones at the same
  moment, so `restore` adopts them in record order (`ownedSpec`) and their
  ids match the saved poses; it retires lost ones. Saves from before keep
  working: their dealership records default to `fleet: null`, `lost: false`.
  `ownedModel(vehicle)` maps a vehicle back to its model (a dealership spec
  by identity, else its kind).
- The starter car (`starter`, the `STARTER_CAR` Rustbucket, a 3.7 m faded
  hatchback, 25 m/s, $1,600 value): `Downtown.giveStarter()` adds one after
  the restore when no record is a starter, on the curb across from the spawn
  at `blockCenter(2) + 7`, `roadCenter(3) + 5.6`, facing east, with an
  announcement. Every game gets one, Sandbox too, and so does an older save
  (it is appended after its cars, so no id moves).
- Rebuilding: the mechanic's screen lists `wrecks(id)`: the owned super car
  when wrecked (`special:superCar`, `rebuildPrice`, a full repair plus
  `REPAIR.tow`) and every waiting owned car (`car:<index>`, `rebuyPrice`:
  `REBUY.share` (50%) of `ownedCarValue`, half for the mechanic's owner; the
  starter is $800), as `StoreView.rebuild` rows `{ id, name, price, towed }`.
  `act({ kind: 'rebuild', car })` pays and puts the car in the bay as good as
  new (the super car through `Fleet.summon`, which also covers one that was
  retired).
- Car customization: an owned car in the bay with nothing to fix gets
  `E  Customize` (or the repair screen's Customize button), opening the
  `customize` screen and `ui/CarPanel.tsx` while `Game.garageCamera` circles
  the car. `packages/shared/src/carLook.ts` holds `carLookSchema` (paint,
  finish, accent, spoiler, front, skirts, hood, wheels, rim, tint, ride,
  underglow; every field defaulted), the option lists and `carLookPrice` (a
  fee per changed field, half for the mechanic's owner). Each `OwnedCar` saves
  its `look`, and `StoresState.specialLooks` the super car's. Picks preview
  live through `Vehicle.restyle(look)` (rebuilds the model, keeping dents and
  scorch); closing without paying puts the saved look back.
  `vehicles/carStyle.ts` holds the look's pieces: `addOnParts` (kit boxes
  sized to the box envelope and raised by the ride height, and a glow-layer
  underglow), `rideLift`, `glassTint` and sport or classic wheels with the rim
  color (`wheelGeometry`); `model.ts` puts the accent color on the model's
  dark pieces, darkens its glass and raises it by the ride height. The finishes are shared body
  materials (`bodyMaterials`, one per finish), so a done-up car is still one
  mesh per layer; fleet vehicles, the dealership turntable and parked owned
  cars all build from the same look.
- The connector's `get_profile` returns `citySeed` and `city` (classic or random), `stores` (each with its `manager`'s name or null), `cars`, `homes`, `pizzaJob`, `concessionStands` (spot, level, menu, cash, takings), `team` (name, each player's position and level, seasons started, championships, whether a season is on, `momentum` rounded and `momentumName`; null before the ballpark) and `appearance`.

## Homes (`app/src/game/homes/`)

- Every usable building with the `plain` role (not a store, not on a plot) can
  be bought as a home. It stays the city's solid box until bought, so homes cost
  nothing until then. `Homes` (on `Downtown.homes`) owns them: `offer` finds the
  front door of one for sale (or the keypad of one owned) within 1.6 m on foot,
  and `walk` shows `E  Buy this home for $X` or `E  Your home ...`, opening the
  store screen with `StoreView.home` (`HomeView`) and the `buyHome` and
  `upgradeHome` actions (`HomeSection` in `ui/StorePanel.tsx`).
- `planHome` makes a `HomePlan` around a `BuildingPlan` (so streaming, the
  elevator and `buildFloorStructure` work unchanged): floor 0 the garage, floor 1
  the living room, always two floors. In a building under two storeys tall the
  living room sits at `height - 3` above the curb (at most 4 m), so the garage is
  short and `ceilings` carries each floor's own ceiling (`buildFloorStructure`
  takes it as an optional last argument). The door is the garage door, as wide
  as three 2.5 m spots (`SPOT_WIDTH`) or the front less 0.6 m, and 3 m high or
  less under a low ceiling. `spots` are every 2.5 by 5.4 m spot the garage
  holds, nose in, front row first and centered first, clear of a 1.6 m walkway
  in front of the elevator. `panel` is the keypad outside beside the door.
- Buying calls `City.openBuilding`, `City.clearDoorway` (lamps and trees out to
  9 m in front of the door) and `Fleet.clearArea` (parked cars in the same
  stretch), adds a `GarageDoor` (slatted panel that slides up into the wall over
  the opening while the player is within 14 m; no collider, cached geometry and
  material per size and colour) and rebuilds `homeShell.ts` shells for every
  owned home, baked together. Owned homes join `Downtown`'s streaming and
  `locate` through `Homes.buildings`; `Homes.dress` builds the loaded floor.
- Tiers are data: `HOME_TIERS` and `HOME_TIER_SPECS` (name, price share, marked
  spots, blurb) in `packages/shared/src/homes.ts`, and `HOME_LOOKS`
  (`HomeLook`: garage floor, lines, wheel stops, glow strips, storage, living
  floor and walls, rug, bed, kitchen, sofa, TV size, light panels, cove light,
  dining table, plants, art, door colours) in `homes/homeLooks.ts`. A feature
  for a tier is one more field there. `dressHome.ts` builds both floors with
  `InteriorBuilder` (baked like any interior, no lights, no shadows);
  `planLiving` (`LivingLayout`) places the kitchen in the front left corner, the
  bed on the front wall at the right, the TV on the left wall and the sofa
  across from it, plus a dining table, armchair, island and plants where they
  fit. Upgrading changes `Homes.look`, so the loaded floor rebuilds, and
  restyles the garage door.
- The bed (`Homes.atBed`) offers `E  Sleep until morning` while
  `GameClock.automatic` is on (`Downtown.canSleep`, `Downtown.sleep`, which
  `Game` points at `setNight(false)`, a jump to `DAYBREAK`); with the clock
  stopped (Sandbox only) it says so instead.
- Selling (`sellHome`, `Homes.sell`, a button on the home screen) refunds
  `spent` in full, refuses while a vehicle is in the garage, removes the garage
  door, shell and streaming and calls `City.closeBuilding`, which writes the
  box's baked vertices back (saved by `openBuilding`) unless its block was
  cleared; its collider goes back in the grid. Lamps and trees cleared from
  the driveway stay gone. `Homes.ownedOn` and `clearPlots` serve the plot rules.
- Saved as `Snapshot.homes` (`homesStateSchema`: owned `{ id, tier, spent }`,
  defaulting to none, so older saves load). `Game.restore` calls
  `Downtown.restoreHomes` after the vehicle poses, since `Fleet.clearArea` only
  takes cars still parked where the city put them; a saved home whose building
  is gone is refunded. Cars in a garage need nothing of their own: every live
  fleet vehicle's pose is saved.
- Claiming: every 0.5 s `Game.claimGarageCars` looks at `Fleet.all` and the
  idle stolen loose cars; one standing still in an owned home's garage
  (`Homes.garaged`, the garage rect of any opened owned home), not driven,
  not a wreck or burning and not already the player's becomes theirs
  (`Crime.clear`, then `OwnedCars.claim`) with an announcement. Anything with
  an `OwnedCarModel` can be claimed: a dealership car, a street kind in
  `CLAIMABLE_VEHICLES` (sedan to tow truck) or the starter; the super car is
  only bought. Heat already earned stays: the theft happened, so the police
  keep coming until it cools.
- Owned homes are minimap pins (`Homes.pins`, refreshed after a buy and a load)
  and `home` points on the city map (`Downtown.homePoints`).

## Crashes and damage (`app/src/game/crash/`)

`Game` owns one `Crashes`. Each frame `simulate()` collects the movers (the
driven vehicle, every cruising traffic car and anything still rolling,
sliding or spinning), splits the frame into up to 8 substeps so nothing moves
more than 0.3 m per step, drives or coasts each mover, and calls
`Collisions.resolve()`. A vehicle hit in a substep joins the movers for the
rest of the frame. `update()` then runs damage states and effects.

- `rectContact.ts`: separating-axis test between two oriented rects that
  returns a `Contact` (normal from the first to the second, depth, and a
  contact point: the deepest corner, or the middle of the overlap when two
  edges lie flush).
- `Collisions.ts`: mover against static boxes from the `ColliderGrid` (same
  height filter as before: taller than 0.35 m above the vehicle and not
  overhead) and mover against every other vehicle within reach, found through
  the `VehicleGrid` (`vehicles/VehicleGrid.ts`, 16 m cells) that `Crashes`
  refills each frame. Each contact
  is pushed apart by inverse mass, then gets a normal impulse with
  restitution (0.12 between vehicles, 0.1 off walls) and a friction impulse
  (0.45, 0.35) at the contact point, using each vehicle's mass and yaw
  inertia, so a heavy vehicle shoves a light one and off-center hits spin.
  Cruising vehicles collide with each other like any others but ignore walls.
  Every contact records an `Impact` per vehicle (the change in speed it
  caused, the direction into the vehicle, how fast the surfaces slid) into a
  fixed pool, raises `Vehicle.jolt` and sets `Vehicle.bumped` on both
  vehicles, which knocks a traffic car off its route.
- Damage (`vehicles/damage.ts`): 0 to 100. An impact over 2 m/s of change
  adds `0.2 * (dv - 2)^2` scaled down for heavier vehicles and divided by the
  spec's `toughness`, and over 1.8 m/s
  it dents (depth and radius grow with dv, lighter vehicles crumple more).
  Smoke from 35 (grey) and 65 (dark), fire at 100. Rough guide for a sedan:
  a 15 m/s rear-end adds about 7, a 25 m/s wall hit sets it on fire.
- A burning vehicle's fuse is 7 to 11 s (shortened by further hits); the
  flames start over the engine (the rear for a bus or the super car) and spread along the body
  while the paint scorches. Then it explodes: flash, fireball, black smoke,
  ground dust, sparks, flying debris, a shockwave ring, a scorch decal and a
  light flash. Every vehicle within 11 m (more for heavy ones) is shoved away,
  dented on the side facing the blast and takes up to 70 damage, so close
  neighbours can chain. `onExplosion` lets `Game` throw the player out of the
  vehicle that blew, knock a nearby player off their feet and shake the
  camera. The hulk burns for 16 s and smokes for 55 s.
- `crumple.ts`: moves vertices within a radius of the hit along the hit
  direction with a smooth falloff, a little positional-hash jitter so panels
  buckle (shared corners hash the same, so faces stay joined), a slight sag,
  and a limit 35% past the center so dents cannot pass through the body. It
  runs only on impacts, over one vehicle's geometry.
- `Effects.ts`: `Particles.ts` pools (1400 glowing, 1800 smoke) of soft round
  point sprites updated on the CPU into preallocated buffers, with fog handled
  in the shader; `LOOKS` are the particle presets. `Debris.ts` is an instanced
  pool of 160 chunks with gravity and bounces. Also three shockwave rings, 40
  scorch decals in a ring buffer, and two point lights that follow the
  brightest fires near the camera (the first one is borrowed for an
  explosion flash). The light count never changes, so shaders never recompile.
- Camera shake (`Crashes.shake`) comes from hard hits on the driven vehicle
  and explosions; `Game.shakeCamera` offsets the camera after the rig.

## Crime (`app/src/game/crime/`, shared `crime.ts`)

`Game` owns one `Crime`, built with the registry, economy, collider grid and
traffic. It finds the `police` and `sketchy` records (`LANDMARKS`, kept in
`SOLID_ROLES` in `registry.ts` so they get no floors: a solid box with a sign
and a door, dressed by `Crime.dress`). The station's `StationSpot` is its door,
heading and a curb spot from `RoadGraph.curb` (or the nearest road's right lane).

- Heat (`Crime.heat`) is dollars: a shoplifted item's shelf price, a stolen
  car's value (`STOLEN_VEHICLE_VALUES` for traffic and parked cars, the
  sticker price for a showroom car) and `SHOT_HEAT` per hit on the police. `wantedLevel` maps it
  through `WANTED_THRESHOLDS` to 0 to 5 stars and `officersFor` to the force
  size (`OFFICERS_BY_LEVEL`). Crimes stack. Every crime starts a witness tip
  (`POLICE.tipSeconds`).
- Jewelry alarm: `Crime.shoplift` spots jewelry by item id (`STORE_ITEMS.jewelry`)
  and calls `raiseAlarm`: heat is the value times `JEWELRY_ALARM.heatMultiplier`,
  at least up to the `minimumLevel` threshold, the tip is at least
  `POLICE.alarm.tipSeconds`, and the first piece while the bell is quiet calls
  the force at once and `Police.rush`es `POLICE.alarm.units` of it out as
  patrols. The bell (`pursuit.alarm` loop at the store) rings
  `POLICE.alarm.rings` from the last piece; clearing heat silences it. Raised
  during a response delay, the call and rush wait (`alarmCall`) and run in
  `Crime.respond`, and the alarm's tip waits like any other.
- Thieving (shared `thieving.ts`, `crime/Thieving.ts`, `Crime.thieving`):
  levels `MIN_THIEVING_LEVEL` 1 to `MAX_THIEVING_LEVEL` 10, starting at
  `THIEVING_XP` [0, 150, 450, 1000, 1800, 3000, 4500, 6500, 9000, 12000].
  XP: `fenceXp(value)` (rounded square root) for each item sold at the Sketchy
  Shop (`sellLoot`, `sellAllLoot`, on the shelf value) and each stolen car sold
  or handed to the getaway contact (`sellCar`); and `ESCAPE_XP_PER_STAR` (40)
  per star the first time the police lose the player in a chase, plus the
  extra stars if they later lose them at a higher level (`escapedAt`, reset
  when heat clears). `policeResponseSeconds` is 0 at level 1 to
  `MAX_POLICE_RESPONSE_SECONDS` (20) at 10 and `loseAfterSeconds` 120 to 30,
  both straight lines rounded to whole seconds. A level up sets
  `Thieving.toast`/`toastId`, which `GameStatus.thievingToast(Id)` carries to
  App's `game__stat-toast`, held in a ref until the mode is `playing` again
  (a level up from selling usually lands while the shop screen is open). Saved as `snapshot.thieving` (`thievingStateSchema`,
  prefault, so older saves are level 1 with 0 XP).
- Response delay: `commit` from no stars (with a station) sets
  `Crime.response` to `policeResponseSeconds`. While it runs the stars show
  (`WantedStatus.state` `responding`, `respondIn`; the HUD reads "Police on the
  way, N s"), but `police.call` is skipped, sightings are ignored, the tip does
  not count down (so it starts when the police respond, reporting where the
  player is then), `sinceKnown` stays 0, entering a home is not watched, there
  is no search area and the phone refuses. A crime during a chase or during
  the delay adds no new delay. `Crime.respond` plays `pursuit.radio` and
  announces. Not saved: a load calls the police at once.
- Cooling off: once lost (`Crime.lost`), `Crime.coolOff` counts `cooling` up to
  `POLICE.coolOff[level - 1]` and then sets heat to `cooledHeat` (the start of
  the level below, or 0); the last star clears heat and stands the police down.
  Being seen, a tip or a new crime (`commit`) resets `cooling`, never the
  stars already gone. `Police.call(count, x, z, level)` also sends the farthest
  surplus officers home when the level drops. Cooling is not saved: a load
  starts a tip, so the police have to lose the player again.
- Theft: `Downtown.walk(..., steal)` adds `{steal}  Steal it` to wall item and
  showroom prompts in stores the player does not own; `StoreLedger.stealItem`
  refuses owned stores and marks car and jewelry slots taken. Showroom thefts
  build a `Vehicle` at the exit bay (`onCarTheft`). Carjacking is
  `Traffic.nearest` plus `Traffic.hijack` (the car must have stopped for the
  player, under 3 m/s, the player within 1.6 m of its cab); the car leaves the traffic
  list without being disposed. `TowTrucks.nearest`/`hijack` do the same for a
  tow truck with an empty bed.
- Parked cars are theft too: in `stepWalking`, getting into a fleet vehicle
  that is not the player's (`Game.ownCar`: an `OwnedCars` record or an owned
  special car) and not already stolen calls `Crime.takeParked(vehicle,
  streetValue)`, which records it in `taken`, announces `Stole the ...` and
  commits the heat. The prompt reads `E  Drive your ...`, `E  Drive the stolen
  ...` or `E  Steal the ...`. A taken car stays a fleet vehicle; its pose
  carries `stolen: true` (`vehiclePoseSchema`, default false) and
  `Crime.markTaken` restores it after `Crime.restore`, without heat. It sells
  like a loose car (`valueOf` reads both maps), after which `onSoldParked`
  retires it from the fleet. `Crime.forget` (the fleet's `onGone`) and
  `Crime.clear` (a garage claim) drop it.
- Stolen cars from traffic, showrooms and tow trucks are `Crime.loose`: in
  `crime.vehicles()` for crashes, obstacles and colliders, never in the fleet
  and never saved (a save in one writes `driving: null`). One left more than
  140 m away is towed (disposed). `Crime.idle(driving)` lists the ones nobody
  drives, for tow trucks and garage claims. They are not in `Fleet.all`, so
  `stepWalking` falls back from `Fleet.nearest` to `Crime.nearestLoose` (the
  same `ENTER_REACH` cab test) to get back into one, skipping the special car
  lock for a stolen car; without it a car stolen from a showroom, traffic or a
  tow truck could never be re-entered once the player got out.
- `Police.ts`: the force. `call(count)` queues officers; one leaves the door
  every `POLICE.dispatchGap` and walks to a car parked back along the curb.
  Every 0.25 s each officer `sees` the player within `POLICE.sight` when
  `lineOfSight.clearLine` (2D slab test at eye height over the collider grid)
  is clear (`PoliceWorld.sight`: `POLICE.sight`, or `POLICE.nightSight` while
  `Crime.night`, which `Game` sets from `Daylight.night`). While `live` (seen
  or tip running) they go at the player; once not, they sweep crossings round
  the search area (`SearchArea`), whose radius grows from `POLICE.search.start`
  by `growth` a second to `max` with `Crime.sinceKnown`. Its center starts at
  the last known spot and `Crime.creep` moves it toward the player's real
  position at `search.drift[level - 1]` m/s, stopping `search.closest` m short.
  `Police.sweepFrom` picks each searcher's next road graph node on arrival
  (within `ARRIVED` m) by score: distance from a ring drawn per pick (0.2 to
  1.05 of the radius, or with chance `range` 1 to `reach` times it, so sweeps
  reach past the circle and the city edge), drive distance x0.2, +120 within
  `spread` m of another officer or their goal, +90 for a node handed out in the
  last `revisit` s (`swept`, keyed by node index, on `Police.clock`), minus
  `hunch[level - 1] * radius * cos` of the angle between the node and the
  player as seen from the center, plus up to 15 of `Police.random` jitter. It
  scans every node (about 100) only on arrival, so it is cheap.
  `Crime.searchArea()` gives the circle to `Minimap.search`,
  drawn as a dashed red circle under the pins.
  `standDown` sends them off (far ones vanish), `clear` removes all.
- Patrols: from `POLICE.patrolStars`, once `fromStation` officers are on duty,
  the rest come one every `patrolGap` as an `Officer` built already at the
  wheel (`patrol` true) just past a crossing `patrolNear` to `patrolFar` from
  the player, never within 40 m or in their line of sight, facing them, at a
  spot with no vehicle within 7 m (seeded choice, `Police.random`). If none
  fits, the station sends one instead.
- Roles (`Police.assign`, every 0.5 s, nearest first): while live, the
  `POLICE.chasers` nearest are `chase` with a `side` of 0, 1, -1 (the driver
  aims `side * 3.5` m beside the player's path and `makeRoom` pushes its aim
  away from police cars within 8 m, so chasers fan out instead of rear-ending
  each other); a chaser out of sight routes to where the player will be in up
  to 2 s. The rest are `cutoff`: `predict.ts` `roadsAhead` walks the road graph
  from the player's edge in their direction of travel, straight on for 4
  crossings, listing each side road too (`RoadAhead`), and each car takes the
  soonest crossing it can reach before the player (straight-line distance x1.3
  at 26 m/s, side roads 3 s worse), at least 15 m ahead and 30 m from any
  crossing already taken. A cutoff or hold car within 10 m of its goal brakes
  and waits (`PoliceDriver.hold`). Any car in sight within 22 m drives straight
  at the player. While not live, `search.holdShare` (a third) of the force (with more than two) are
  `hold` at `exits`: crossings near the search circle's edge, the way the
  player was last heading first, 45 m apart, kept by the same officer between
  passes; the rest `search` (see `sweepFrom` above).
- Roadblocks (`Roadblock.ts`, `SpikeStrip.ts`): from `POLICE.roadblock.stars`,
  up to `byLevel[level]` at once, one every `gap` s (retried sooner on a miss).
  Live and driving: on the straight-on path `near` to `far` m ahead; lost: on
  the road into an exit from the search area's side. Never where the player
  could see it go up, 60 m from another, and only on clear road.
  `roadblockLayout` puts two police cars 12 m before the crossing, 2.6 m
  either side of the middle and angled 20 degrees off square, their officers
  (`post`, standing on foot 3 m behind) and a 13 m spike strip 7 m in front.
  Plays `pursuit.radio`. The cars are ordinary police cars, so ramming one uses
  the crash physics. Posted officers do not board; the block is released (posts
  cleared, strip removed, officers join the duty force) when the player is on
  foot within 30 m while live, or got within 20 m and then 35 m away; taken
  down (officers vanish if out of sight, else drive home) when the level is
  under its stars, the player is 320 m off, or after `life` s and 120 m off.
- Spikes: `Crime.tyres` asks `Police.spikes` each frame for the driven
  vehicle; a strip hits each vehicle once (`SpikeStrip.runOver`, the car's
  length over a 0.45 m strip). A hit adds `spikeDamage` (capped at 95),
  drops traction to 0.35 and records the car in `Crime.flats`; a flat car is
  held to `flatSpeed` of its spec's top speed (easing off 14 m/s a second)
  until its damage drops below the recorded value, as a repair does. Flats are
  not saved. Plays `pursuit.spikes` at the strip.
- Helicopter (`Helicopter.ts`): from `POLICE.helicopter.stars`, built up to
  160 m from the player towards the station. It flies at `speed` (9 m/s per s
  of acceleration) over the player while live and to seeded points in the
  search area while not, at `height`; its Sculta model with a spinning main and tail rotor, an additive
  spotlight cone and ground pool (brighter at night; no real light, so light
  counts never change) and the `pursuit.helicopter` loop. It `sees` the player
  within `beam` m of the point under it unless `PoliceTarget.hidden` (indoors
  or in a home, from `Whereabouts.indoors` and `home`), and that counts for
  `Police.seeing`. Below its stars, or on standDown, it flies off and is
  removed after 12 s; `Police.active` stays true until then.
- `Officer.ts`: a `Player` body (speed stat 38) and an `Avatar` in navy, its
  own `POLICE_CAR` (`policeCar.ts`: 40 m/s, toughness 2.6, mass 1900, a
  `LightBar` of red and blue lenses that flash at 2.2 Hz and go dark once the
  car is disabled) and a `PoliceDriver`. States `boarding`, `driving`,
  `onFoot`, `down`, plus a `role` and `side` from `Police.assign` and a
  roadblock `post`. It gets out when the player is on foot within 14 m and the
  car is under 9 m/s, when it sees an on-foot player within 40 m whose route by
  road is over 2.2 times the distance plus 25 m, or when the car is disabled
  (wrecked, burning or `POLICE.hitsToDisable` hits). On foot it runs at the
  goal bent by `side * 2.5` m while more than 4 m off, so several close in from
  different sides, steps away from other officers within 1.4 m, sidesteps when
  blocked and tases within `POLICE.taseReach`.
- `PoliceDriver.ts`: replans a `findRoute` every 0.8 s (each driver's first
  plan staggered by a golden-ratio offset so a force never plans in one frame;
  `routeLength` keeps the last plan's length) and follows it with
  pure pursuit (lookahead 6 m plus half the speed) in the right lane, the left
  when the lane ahead is blocked, slowing for corners by their angle. Close and
  seen it drives straight at where the player will be (velocity lead), which is
  what rams. Stuck for 1.1 s it reverses for 1 s. Its `Drive` goes into
  `Crashes.simulate` through `pilots` (`crash/Pilot.ts`), so police cars move
  and collide like the player's.
- Undetected: `Crime.update` tracks `sinceSeen`, `sinceKnown` (reset while seen
  or a tip runs), the tip and `watched` (a home entered while seen or within
  `POLICE.seenGoingIn`, kept until the player is outside it and lost). Lost is
  no tip, no response delay running and `loseAfterSeconds(thieving level)` of
  `sinceKnown` (`Crime.loseAfter`), the same at every star count. The phone (`Homes.atPhone`, on
  the living room coffee table) only connects when lost and not watched;
  `phoneReason` says why not. The fixer charges `clearHeatPrice(level)`
  (`CLEAR_HEAT_PRICES`, $1,000 at 1 star to $120,000 at 5, at least the Sketchy
  Shop's share of the dearest car that reaches each level); `callFixer` refuses
  with "You need ..." when the money is short. `CrimeView.clearPrice` shows it.
- Getaway (`Getaway.ts`): `getawaySpots` picks up to four `PavementSpot`s
  (`buildings/pavementSpots.ts`: `pavementSpots`, beside plain, usable, off-plot
  buildings, at least 25 m from every `blockedAreas()` area, and
  `spreadSpots`) by farthest-point sampling from the station door
  (candidates at least 120 m from it, sorted by id), so it uses no random
  stream and every city, classic or seeded, gets the same spots on every load
  (in practice the city's outer corners). While lost, wanted and
  `ownsHome()` (`Homes.ownsAny`) is false, `showGetaway` opens the spot nearest
  the player at that moment, shows the contact (an `Avatar`), announces it and
  calls `onPins` (`Game.refreshPins`); `getaway` is a `PointOfInterest` kind.
  It closes when seen, on a new crime, when heat clears or once a home is
  owned. `Crime.offer` serves it before the Sketchy Shop: on foot within 2.2 m,
  or driving within 9 m under `SELL_SPEED`. Interacting clears heat
  (`vanish`); in a stolen car the offer returns `sold` and `sellCar` pays
  `GETAWAY_CAR_SHARE` instead of the shop's share when the car is at the
  getaway. The contact charges the same `clearHeatPrice`: on foot it is paid
  from money, and a stolen car handed over counts its `GETAWAY_CAR_SHARE`
  toward it (`sellCar` pays the share minus the fee, which can be negative).
  Short of money, `offer` plays `ui.denied` and announces what it takes, and
  hands nothing over. Nothing about it is saved.
- Arrest: a tase freezes the player `POLICE.taseFreeze`, then `arrest()` sets
  `jail` (`bailFor` at the level), clears heat and loot and every officer and
  puts the player at the station door; `Game.stepHeld` keeps them there and
  `crime.offer` shows the bail prompt until `payBail`.
- `Gun.ts`: bought at the Sketchy Shop (`ownsGun`). `Game.aimGun` shows it in
  the hand and the crosshair (`GameStatus.gunReady`) while the police are out
  and the player is on foot; left click (`Input.takeShot`) fires along the
  camera's ground direction. The first officer or police car on the ray within
  `POLICE.gunRange`, with a clear line, is hit: an officer is `down` for
  `POLICE.knockedDown`, a car takes `POLICE.carDamagePerShot` damage (capped
  at 95, so it never burns from shots alone) and a hit.
- Screens: `Crime.view()` is a `StoreView` with `crime` set (`CrimeView`,
  screens `sketchy`, `phone`, `jail`), drawn by `ui/CrimeSection.tsx` in the
  store panel; `Game.storeAct` routes `CRIME_ACTIONS` to `Crime.act`.
- HUD: `ui/WantedStars.tsx` (stars and Police on the way with the
  `respondIn` countdown, Spotted, Searching or Watched with the
  `lieLow` countdown, cooling with the `coolIn` countdown, dimmed stars and the
  top one fading, Tased or In jail), police cars flashing and officers as dots on the minimap
  (`Minimap.officers`), and `policeStation` and `sketchyShop` pins
  (`poiKinds.ts`) on the minimap and city map. Touch has Steal and Shoot.
- Save: `snapshot.crime` (`crimeStateSchema`: heat, loot, gun, jail) with a
  zod prefault, so older saves start clean. Cooled stars are saved as the lower
  heat; cooling progress, the search area and the getaway are not. Officers are not saved; a saved
  wanted level calls them out again on load, and a jailed save loads in the
  cell.
- Tuning: app-side numbers are `POLICE` in `crime/tuning.ts` (the search under
  `POLICE.search`); the time to
  lose the police is the Thieving skill's, in shared `thieving.ts`. The wiki's
  Crime article (with a Thieving section and table) and Stats article read
  them and the shared constants.

## Street races (`app/src/game/races/`, shared `races.ts`)

`Game` owns one `Races`, built with `raceStarterSpots(registry.all, crime.landmarks())`,
the economy, the board's `announce` and `Game.navigation`.

- Starters: `raceStarterSpots` takes the `pavementSpots` (see Crime, Getaway) at
  least 40 m from the police station door, the Sketchy Shop door and every
  getaway spot, and `spreadSpots` three of them away from those landmarks, so
  every load of a city finds the same spots. Each is a named `RaceStarter`
  (Dex, Marisol, Kenji) with an `Avatar` of their own look. They are the
  `race` kind in `POI_KINDS` (a red disc with a chequered flag) on the city
  map, and `Minimap.icons` (`MinimapIcon`: x, z, kind) draws them with the
  same icon through `worldmap/marks.ts` `drawPoiIcon` (which the city map uses
  too), kept upright and pulled to the rim when out of range. The icons are
  hidden while a race runs.
- Talking: `Races.offer` runs in `stepWalking` after the crime offer: on foot
  within `RACE.talkReach` of a starter the prompt is `E  Race <name>: ...`, or
  `<name>: <reason>` from `Game.raceRefusal` (wanted or police out, or a pizza
  being delivered). Pressing use builds a track; `started` makes
  `Game.startRace` put the player at the wheel of their car on the grid.
- Track (`track.ts` `raceTrack`, `RaceTrack`): a self-avoiding walk over the
  navigation road graph (`buildRoadGraph` with the ballpark's lots blocked,
  through `Races.setBlocked` from `Game.syncRoads`) of `RACE.minRoads` to
  `maxRoads` roads from a random crossing, going straight on unless it turns
  with `turnChance` or has to. The finish needs a straight road beyond it,
  which is added to `path` as runoff. A checkpoint stands at every turn, every
  `checkpointGap` crossings and the finish. The grid is two by two on the
  first road (`gridFront`, `gridRow`, `gridSide`), the player's slot first,
  front left. Random tracks come from `Math.random`; nothing is saved.
- Cars: every racer drives `dealerSpec('rallyCoupe')`, the player's painted
  gold. They are not fleet, traffic or crime vehicles: `Races.vehicles()` go
  into `everyone` and `roadUsers` in `stepVehicles` and into `Fleet.blockers`,
  and `Races.pilots()` join the police's `Pilot`s for `Crashes.simulate`.
  `Races.holding` (the `RACE.countdown`) holds the player's controls on the
  handbrake.
- Rivals (`RaceDriver.ts`): pure pursuit along `track.path` (it moves on a leg
  once the car is nearer the next leg), on its own line from `RACE.rivalLines`
  on the straights and the middle within 14 m of a corner, swinging 3 m out
  past a slower vehicle in its way (everything on the road, from `Game.everyone`).
  Corner speeds (13, 19, 27 m/s by sharpness) and full throttle are scaled by
  its `RACE.rivalPace`, slowest first, so the field spreads a little. Stuck for
  1.1 s it reverses for 1 s. It holds on the grid and after finishing.
- Racing: `Races.update` (after `stepCrime`) counts each racer through its next
  checkpoint within `RACE.checkpointRadius` of the crossing and places them at
  the finish. For the player, `guide` stands `CheckpointGate` (a yellow arch,
  chequered at the finish, 8 m before the crossing on the road in) and sets a
  `race` destination on `Navigation` (radius 3, exact, labelled Checkpoint n of
  m or Finish) for the route on the road, minimap and HUD. Reaching the finish
  pays `racePrize(place)`, announces the place and time and, after
  `RACE.afterFinish`, ends the race. Leaving the car (blown out, or use while
  slow: `Game.stepRacing`, which skips stores and fences, prompts
  `E  Quit the race`) or wrecking it ends it too. `Game.leaveRace` drops the
  car, calls `Races.end` (cars disposed, gate hidden, the race destination
  cleared) and stands the player at `returnPose`, in front of the starter
  facing them, unless the police are holding them.
- HUD: `GameStatus.race` (`RaceStatus`: place, racers, checkpoints, countdown,
  seconds, finished) shows a `game__race` chip ("Race 2nd of 4, 0:21") and the
  `game__race-light` countdown (3, 2, 1, then Go for a second). Sounds are
  `race.countdown`, `race.go`, `race.checkpoint` and `race.finish` in
  `audio/sounds/race.ts`.
- Save: nothing about a race is saved. A snapshot taken during one writes the
  player at the starter's `returnPose` and, as the race car is not a fleet
  vehicle, `driving: null`.
- Tuning: `RACE` in `races/tuning.ts`; prizes and the field size in shared
  `races.ts`. The wiki's Street races article reads both.

## API (`api/src/`)

`/health` and every `/profiles` route require a Cognito access token in
`Authorization: Bearer <token>`, from either the web client or the Claude
connector's client. The OAuth and `/.well-known` routes are public, and
`/mcp` checks the token itself (see AI assistant connector below). Errors are `{ error: { code, message } }`:
`unauthorized` (401), `validation_error` and `invalid_json` (400),
`not_found` (404), `too_many_profiles` (409), `mode_locked` (409, a save whose
game mode differs from the profile's), `payload_too_large` (413, a body over
1 MB, `MAX_REQUEST_BODY_BYTES` in `api/src/requestBodyLimit.ts`, applied to every
route before auth), `internal_error` (500). Bodies
are parsed with the shared zod schemas.

| Route | Body | Response |
|---|---|---|
| `GET /health` | | `{ status: 'ok' }` |
| `GET /profiles` | | `{ profiles: ProfileSummary[] }`, newest `updatedAt` first |
| `POST /profiles` | `CreateProfileRequest` | `201` with `Profile`; `409 too_many_profiles` at `MAX_PROFILES` |
| `GET /profiles/:id` | | `Profile` |
| `PUT /profiles/:id/save` | `SaveProfileRequest` | `ProfileSummary`; `409 mode_locked` when the snapshot's mode is not the profile's |
| `PATCH /profiles/:id` | `UpdateProfileRequest` | `ProfileSummary` |
| `DELETE /profiles/:id` | | `204` |

A missing profile returns `404 not_found` on every `:id` route. New
profiles start with `autosave: true`; ids come from `crypto.randomUUID()`.
Save and patch both set `updatedAt`.

- `app.ts`: CORS, then `requireAuth` on `/health`, `/profiles` and
  `/profiles/*`, then the routes, the OAuth routes and `/mcp`. CORS allows the
  origins in `WEB_ORIGINS` (comma-separated, set by CDK to the web URL and the
  CloudFront URL) plus `http://localhost:5173`, `capacitor://localhost` and
  `https://localhost` (the Capacitor Android WebView).
- `auth.ts`: `createAuthMiddleware` and the lazy `cognitoVerifier`
  (`aws-jwt-verify`, `tokenUse: 'access'`, `USER_POOL_ID`, client ids
  `USER_POOL_CLIENT_ID` and `MCP_CLIENT_ID`). Sets `user` (`AuthedUser`:
  `sub`, `username`).
- `db/profiles.ts`: every DynamoDB call. `routes/profiles.ts`: the handlers.
  Expressions name attributes through `ExpressionAttributeNames`, since
  `snapshot` and `name` are DynamoDB reserved words.
- `mcp/`: the AI assistant connector (below).
- Env vars: `TABLE_NAME`, `USER_POOL_ID`, `USER_POOL_CLIENT_ID`,
  `WEB_ORIGINS`, `MCP_CLIENT_ID`, `COGNITO_DOMAIN` and `API_ORIGIN`.

## AI assistant connector (`api/src/mcp/`)

The API serves a stateless MCP server at `POST /mcp` (any other method is
`405`), built on `@modelcontextprotocol/sdk`'s
`WebStandardStreamableHTTPServerTransport` with JSON responses and a fresh
`McpServer` per request. Its tools call the REST routes in-process through
`app.fetch` with the caller's bearer token, so every tool goes through the
same auth, validation and DynamoDB code as the game.

| Tool | Route | Notes |
|---|---|---|
| `list_profiles` | `GET /profiles` | id, name, game mode, money, play time, autosave, updated |
| `get_profile` | `GET /profiles/:id` | adds the city seed (null for the classic city), owned and not-owned properties, special cars bought, home runs, longest home run (ft), practice seconds left, batting, ground ball, fly ball and pitching difficulty, throw mode, ballpark level, plots, facilities, player stats, the Thieving level and XP, stores, bought cars, homes, the pizza job, the team and its championships, crime (wanted stars, stolen items carried, gun, bail owed in jail) and the player's look |
| `rename_profile` | `PATCH /profiles/:id` | `{ name }` |
| `set_autosave` | `PATCH /profiles/:id` | `{ autosave }` |
| `delete_profile` | `DELETE /profiles/:id` | `destructiveHint` |

There are deliberately no tools that change money, ownership or the saved
game itself; those change only by playing.

- `routes.ts`: `/mcp`. A missing or invalid token returns `401` with a
  `WWW-Authenticate` challenge whose `resource_metadata` points at
  `/.well-known/oauth-protected-resource`, which starts the assistant's OAuth flow.
- `oauth.ts`: Cognito has no dynamic client registration, so the API is the
  authorization server assistants see and proxies to the shared Cognito hosted
  domain: `/.well-known/oauth-protected-resource` (also under `/mcp`),
  `/.well-known/oauth-authorization-server`, `POST /oauth/register` (hands
  every registration the one public client, `MCP_CLIENT_ID`, keeping only
  redirect URIs on the allow-list in `@chrisbridewell/agent-connect/server`),
  `GET /oauth/authorize` (requires PKCE S256 and an allow-listed redirect URI,
  packs that URI and the assistant's state into Cognito's `state`, and
  redirects to `<COGNITO_DOMAIN>/oauth2/authorize` with the API's own
  `/oauth/callback`), `GET /oauth/callback` (forwards the code or error to the
  assistant with its state and `iss`) and `POST /oauth/token` (forwards the
  code or refresh grant to Cognito with the API callback as `redirect_uri` and
  returns Cognito's access token, which the API verifies like the web
  client's).
- `config.ts`: reads `API_ORIGIN`, `COGNITO_DOMAIN` and `MCP_CLIENT_ID`;
  without them the OAuth routes return `503` and `/mcp` still returns `401`.
- The connector URL is the `McpConnectorUrl` output: the HTTP API's
  execute-api endpoint plus `/mcp` while `useCustomDomain` is false, and
  `https://api.open-world-baseball-sim.chrisbridewell.dev/mcp` once it is on.
  `API_ORIGIN` follows the same switch, so the OAuth metadata always names
  the URL the assistant was given. Changing the flag changes the connector
  URL, so the connector has to be added again. The connector client's only
  Cognito callback is `https://api.open-world-baseball-sim.chrisbridewell.dev/oauth/callback`,
  so assistant sign-in needs the custom domain on.
- The setup panel in the pause menu's profiles panel (`ui/ProfilesPanel.tsx`)
  is `AgentConnectPanel` from `@chrisbridewell/agent-connect`, installed from an
  `agent-connect-v<version>` release in `app` and `api`. Setup steps and the
  redirect allow-list live in that package, so a new assistant is added there.

## Auth

The Cognito user pool is shared and owned by
`CrispyCabot/chrisbridewell-infrastructure`; this app never creates one.
`AuthConstruct` reads `/core/auth/user-pool-id` and
`/core/auth/hosted-domain` from SSM at deploy time and adds two clients:

- `open-world-baseball-sim-web`: no secret, SRP auth, authorization-code
  OAuth with callbacks at `<origin>/callback`, 365-day refresh, 1-hour access
  and id tokens. The website and the Android app both use it; sign-in is the
  in-app SRP screen from `@chrisbridewell/auth`, so the Android app needs no
  redirect scheme.
- `open-world-baseball-sim-claude-connector`: public, PKCE authorization
  code only, one callback (the API's `/oauth/callback`, passed in as
  `mcpCallbackUrl`), 90-day refresh, 1-hour tokens.

`hostedDomainUrl` is `https://<hosted-domain>.auth.<region>.amazoncognito.com`
and becomes the API's `COGNITO_DOMAIN`. The app build receives
`VITE_API_URL`, `VITE_USER_POOL_ID` and `VITE_USER_POOL_CLIENT_ID`.

## Data model

One DynamoDB table, `OpenWorldBaseballSimProfiles`: on-demand, PITR on,
removal policy RETAIN, capped at 1,000 read and 500 write request units a
second (`PROFILES_TABLE_MAX_READ_REQUEST_UNITS` and
`PROFILES_TABLE_MAX_WRITE_REQUEST_UNITS` in `infrastructure/lib/constructs/data.ts`);
DynamoDB throttles anything above that instead of billing it.

| PK | SK | Item |
|---|---|---|
| `USER#<sub>` | `PROFILE#<id>` | one save profile |

A profile item holds `id`, `name`, `autosave`, `mode`, `money`, `playSeconds`,
`createdAt`, `updatedAt`, `controls` and `snapshot`. `mode`, `money` and
`playSeconds` are copied from the snapshot on every create and save, so
`GET /profiles` is one Query that projects only the summary attributes. The
`MAX_PROFILES` check counts the partition with `Select: COUNT`.

## Infrastructure

- `OpenWorldBaseballSim`, deployed by CI:
  - a Route 53 public hosted zone for `open-world-baseball-sim.chrisbridewell.dev`;
  - `WebConstruct`: a private S3 bucket behind CloudFront (OAC) with 403/404
    rewritten to `index.html` for client routing;
  - `DataConstruct`: the `OpenWorldBaseballSimProfiles` table;
  - `AuthConstruct`: the web client on the shared user pool;
  - `ApiConstruct`: the `open-world-baseball-sim-api` Lambda (Node 24, ARM,
    512 MB, 29 s, bundled by `NodejsFunction` from `api/src/lambda.ts`, log
    group `/aws/lambda/open-world-baseball-sim-api` kept one month) behind
    the `open-world-baseball-sim-api` HTTP API, whose default route sends
    everything to the Lambda.
    It also sets `API_ORIGIN` to its own `url` (the custom domain when
    there is one, else the execute-api endpoint), which `ApiUrl` reuses.
  - Outputs: `ApiUrl`, `WebUrl`, `DistributionUrl`, `UserPoolId`,
    `UserPoolClientId`, `ClaudeConnectorClientId`, `McpConnectorUrl`,
    `CognitoDomain`, `TableName`, `WebBucketName`, `DistributionId`,
    `ZoneNameServers`, `CustomDomainEnabled`.
- `useCustomDomain` in `infrastructure/bin/app.ts` is a two-phase switch: the
  zone always exists; the ACM certificate (DNS-validated in the zone, with
  `api.open-world-baseball-sim.chrisbridewell.dev` as a SAN), the app's A/AAAA
  aliases, the API Gateway custom domain and its `api` A alias are added only
  once the zone's NS records are delegated at Namecheap, or the certificate
  could never validate. `ApiUrl` is the custom domain when the switch is on
  and the HTTP API's execute-api endpoint otherwise.
- `OpenWorldBaseballSimBootstrap`: the `OpenWorldBaseballSimGithubDeploy` role, deployed once by
  hand. It references the account's existing GitHub OIDC provider and trusts
  both the plain and immutable-ID subject forms for this repo.
- The deploy job is skipped while the `AWS_REGION` variable is unset.
- Tags: `project=open-world-baseball-sim`, `environment=prd`, plus a
  `component` tag per construct (`dns`, `web`, `data`, `auth`, `api`).
- The API Lambda's reserved concurrency is 3 (`API_RESERVED_CONCURRENCY` in
  `infrastructure/lib/constructs/api.ts`). The account kill switch in
  `chrisbridewell-infrastructure` sets it to 0 when it trips and restores it.
  The only other Lambda is CDK's bucket auto-delete custom resource, which
  has no reservation.
- The HTTP API stage throttles every route to 10 requests a second (burst 20),
  across all callers (`API_RATE_LIMIT` and `API_BURST_LIMIT` in
  `infrastructure/lib/constructs/api.ts`). Per-route limits need explicit
  routes; a route setting never applies to the `$default` proxy.
- The deploy workflow reads `ApiUrl`, `UserPoolId` and `UserPoolClientId` and
  passes them to the app build as `VITE_API_URL`, `VITE_USER_POOL_ID` and
  `VITE_USER_POOL_CLIENT_ID`, then its `android` job builds the APK against
  the same values and uploads it as the run artifact
  `open-world-baseball-sim-android`.

## Android (`app/android/`)

Capacitor 8 wrapping the same Vite build: `app/capacitor.config.ts` (app id
`dev.chrisbridewell.openworldbaseballsim`, name `Open World Baseball Sim`,
`webDir: 'dist'`). The WebView origin is `https://localhost`, which the API's
CORS allows, and the game uses its touch controls there because the WebView
reports a coarse pointer. Autosave on page hide covers the app going to the
background.

- The Android project was generated by `npx cap add android` and is
  committed; `assets/public`, `capacitor.config.json`, `config.xml` and
  `capacitor-cordova-android-plugins` are regenerated by `cap sync` and
  ignored.
- `AndroidManifest.xml` sets `screenOrientation="sensorLandscape"`;
  `MainActivity` hides the system bars (swipe to show them) whenever the
  window gets focus.
- Launcher icons and splash screens are PNGs rendered from `favicon.svg`'s
  ball and bat: `ic_launcher.png` is the rounded tile at 48/72/96/144/192 px
  (mdpi to xxxhdpi), `ic_launcher_round.png` the art at 0.82 scale on a
  `#1d1f1c` circle, and the adaptive icon is `@mipmap/ic_launcher_foreground`
  (transparent, 108dp, the 64-unit art scaled 0.95 into the middle so it
  stays inside the 66dp safe zone) over `@color/ic_launcher_background`
  (`#1D1F1C`). Splashes center the tile at 28% of the short side on
  `#151614`. The `drawable` launcher vectors are the unused Capacitor
  defaults.
- `scripts/android.mjs` (`npm run android:apk | android:bundle | android:run |
  android:studio`) runs `vite build --mode android` (so
  `app/.env.android.local`, written by `npm run dev:env` and pointing at the
  deployed API, applies), `cap sync android`, then `gradlew assembleDebug`,
  `gradlew bundleRelease`, `cap run android` or `cap open android`.
- CI: `ci.yml`'s `android` job builds the APK on every pull request with
  placeholder settings, to prove it still builds. `deploy.yml`'s `android`
  job runs after a deploy, decodes the shared `ANDROID_DEBUG_KEYSTORE` secret
  (base64) to the file named by `ANDROID_KEYSTORE_PATH`, which
  `app/android/app/build.gradle` signs debug builds with, sets
  `ANDROID_VERSION_CODE` (the `versionCode`) to the run number, uploads
  `app-debug.apk` as the `open-world-baseball-sim-android` artifact, then
  fails if `scripts/verify-apk-signing.sh` finds the APK signed by any other
  key. A key file at `~/.android/debug.keystore` is not enough: the build
  ignored it.
- Both `android` jobs also build the release bundle for Google Play
  (`gradlew bundleRelease`). Release builds sign with the keystore at
  `ANDROID_UPLOAD_KEYSTORE_PATH`, decoded from the shared
  `ANDROID_UPLOAD_KEYSTORE` secret (alias `upload`, password in
  `ANDROID_UPLOAD_KEYSTORE_PASSWORD`). Without that secret the job signs with
  a throwaway key so the release path is still tested, and skips the
  artifact. `scripts/verify-aab-signing.sh` fails the run if the bundle's
  signer differs. After a deploy with the real key, the bundle is the
  `open-world-baseball-sim-android-bundle` artifact.

## Local dev

`npm run dev:env` reads the deployed stack's outputs (needs AWS credentials)
into `.env.local` (`TABLE_NAME`, `USER_POOL_ID`, `USER_POOL_CLIENT_ID`,
`MCP_CLIENT_ID`, `COGNITO_DOMAIN`, `API_ORIGIN`, `PORT`), `app/.env.local`
(`VITE_API_URL=http://localhost:8787` and the two pool ids) and
`app/.env.android.local` (the deployed `ApiUrl` and the two pool ids). `npm run dev` runs `dev:api` (tsx watch on `api/src/dev-server.ts`)
and `dev:app` together; the local API talks to the deployed table.

After changing a model in `models/`, run `scripts/build-models.sh` and commit
the regenerated GLBs with the source.

## Checks

No tests (see `chrisbridewell-infrastructure/PRACTICES.md`).

- `npm run typecheck`
- `npm run build`
- `cd infrastructure && npx cdk synth --quiet`
- `npm run android:apk` needs the Android SDK (`ANDROID_HOME`) and JDK 21;
  CI's `android` job runs it on every pull request.

## Account deletion

The Cognito user pool is shared by every chrisbridewell.dev app, so deleting
an account removes the player's data from every app and then the Cognito user.
The shared `account-deletion` Lambda lives in
`CrispyCabot/chrisbridewell-infrastructure` (its `infrastructure/README.md`,
section "Account deletion").

- `DELETE /account` (`api/src/routes/account.ts`) sits behind `requireAuth`
  like `/profiles`. It refuses Claude connector tokens (`403 forbidden`, the
  token's `client_id` is `MCP_CLIENT_ID`) and has no MCP tool. It invokes the
  Lambda named by `ACCOUNT_DELETION_FUNCTION` (`account-deletion`)
  synchronously with `{ sub, requestedBy: 'open-world-baseball-sim' }`
  (`api/src/account/accountDeletion.ts`). `{ deleted: true }` returns `204`;
  anything else, including a failed invoke, returns
  `503 account_not_deleted` with a message saying nothing was removed from
  the sign-in. The API role may `lambda:InvokeFunction` only
  `arn:aws:lambda:<region>:<account>:function:account-deletion`.
- The purge Lambda `open-world-baseball-sim-account-purge`
  (`AccountPurgeConstruct` in `infrastructure/lib/constructs/accountPurge.ts`,
  handler `api/src/purge.ts`) takes `{ sub, email }` and runs
  `deleteAllUserItems` from `api/src/db/profiles.ts`: it queries the whole
  `USER#<sub>` partition of `OpenWorldBaseballSimProfiles` (every save profile
  and anything stored there later) and batch-deletes it, retrying unprocessed
  items and throwing if any remain. It returns `{ itemsDeleted }`, is
  idempotent and ignores `email`, since nothing is keyed by email. Node 24,
  ARM, 256 MB, 20 s timeout, reserved concurrency 2
  (`ACCOUNT_PURGE_RESERVED_CONCURRENCY`), log group
  `/aws/lambda/open-world-baseball-sim-account-purge` kept one month, IAM
  limited to `dynamodb:Query` and `dynamodb:BatchWriteItem` on the table.
  This makes it the second Lambda of the app besides the API and CDK's bucket
  auto-delete custom resource.
- Registration: the SSM `StringParameter`
  `/core/account-deletion/purgers/open-world-baseball-sim` holds the purge
  function's name, which the shared Lambda reads to find it.
- Shared data: none. Profiles belong to one player, nothing is shared with or
  visible to other players, and there is no leaderboard or published content,
  so the whole partition goes. The only data on the device are the sound
  settings and the last-profile id in `localStorage`; the last-profile id is
  cleared before the request, the sound settings are not account data.
- UI: `ProfilesPanel` (pause menu Profiles tab and the home screen's All
  profiles) ends with a `.menu__danger` section holding `DeleteAccountPanel`
  from `@chrisbridewell/auth` 0.2.0, with `AccountDataSummary` as its
  `appDataSummary`. Before calling the API, `App.deleteAccount` detaches the
  running game from its profile (which stops autosave) and forgets the last
  profile; it skips the save that sign-out makes. The panel signs out on
  success.
- `/delete-account` (`account/DeleteAccountScreen.tsx`, chosen in `main.tsx`
  by path) renders `DeleteAccountPage` inside `AccountProvider` but outside the
  game, so it works signed out and is the link for the store listing.
  CloudFront's 403/404 fallback to `index.html` serves the path. Both screens
  call `api/deleteAccount.ts` with the Cognito access token and throw the
  API's error message. They are themed by the same `--cba-*` mapping as the
  sign-in screen.

## Analytics

Google Analytics runs behind an opt-in consent banner from `@chrisbridewell/analytics`
(chrisbridewell-infrastructure `packages/analytics`), wired in `app/src/analytics.tsx`.
Nothing loads and no cookie is set until the player presses Accept, on the website and
in the Android app alike. It is off unless the `GA_MEASUREMENT_ID` Actions variable is
set; the deploy passes it as `VITE_GA_MEASUREMENT_ID` to the website and the Android
build. The game has no routes, so each `Mode` in `App.tsx` is logged as a screen
(`/home`, `/playing`, ...) from `SCREENS`; a new mode gets added there. Cookie settings
on the home screen and in the pause menu reopens the banner. The shared privacy
policy's "Analytics and cookies" section covers the game, and the Play Data safety
answers list app interactions collected for analytics, optional.
