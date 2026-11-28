# open-world-baseball-sim

Read `CrispyCabot/agent-rules/CLAUDE.md` for the global coding rules: minimal
comments (3 lines max), no emojis in files, one TypeScript interface per file,
docs written as standalone documentation, and update this file and README.md
at the end of a task. See README.md for setup and the one-time deploy steps.

The game started as the City Walk experiment in `CrispyCabot/ai-playground`
and moved here to grow into its own app.

## Shape

npm workspaces, Node 24, TypeScript strict with `exactOptionalPropertyTypes`
and `noUncheckedIndexedAccess`, zod v4.

- `packages/shared` (`@owbs/shared`): the contract between app and api.
  `controls.ts` (`controlsSchema`, `DEFAULT_CONTROLS`), `snapshot.ts`
  (`snapshotSchema`, the full saved game state), `profiles.ts` (profile
  request and record schemas, `MAX_PROFILES`) and `economy.ts` (prices). The
  api and app import it from source.
- `api` (`@owbs/api`): Hono. `src/lambda.ts` is the API Lambda,
  `src/dev-server.ts` runs the same app locally on port 8787.
- `app` (`@owbs/app`): React 19, Vite, Three.js.
- `infrastructure` (`@owbs/infrastructure`): CDK. Stacks `OpenWorldBaseballSim`
  and `OpenWorldBaseballSimBootstrap`, both in us-east-1.

The root `tsconfig.json` holds project references to `api` and
`packages/shared`; `npm run typecheck` runs `tsc --build` on them and then
checks `infrastructure` and `app` on their own.

## Game (`app/src/`)

Plain Three.js driven from `App.tsx`, which mounts a `Game` per `Session`
(a new `key` builds a fresh world, from a saved `Snapshot` when there is one)
and runs three modes: `home` (Play or Continue, New game, load a profile),
`playing` (pointer locked, or touch), and `paused` (tabs Paused with Resume,
Save and Home; Profiles; Controls). `Game.setPaused` stops the simulation and
`Input.setEnabled` stops input while a menu is open. It also shows the money
and practice clock chips, the interaction prompt (with the bound use key), the
board's options from `BallparkHud.options`, board notices, and swaps in
`TouchControls` on coarse-pointer devices (with a Pause chip). `App.css` holds
every style (`--cw-` variables), and `preview.svg` is the portfolio card image.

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
- `game/Economy.ts`: money, owned properties and paid practice time, using
  the prices in `packages/shared/src/economy.ts`. `ECONOMY.md` is the price
  table and must change with them.
- `Game.snapshot()` and the private `restore()` cover money, ownership,
  practice time, player, camera, vehicle in use, every parked vehicle's pose
  (by `Fleet` creation-order id), the bat, the ballpark difficulty (older
  saves get the default), night, minimap, stats and play time.

- `game/layout.ts`: the grid. 5x5 blocks of 40 m with 14 m roads; the centre
  block is the park and the block east of it is the plaza (crate climb, plank
  bridge with a gap, a 1.3 m tunnel that needs a crouch). `BALLPARK_BLOCKS`
  merges the 2x2 blocks south and south-west of the park into one 94 m lot
  for the ballpark: the roads between them are gone, so road paint, parking
  and traffic routes all skip anything inside `BALLPARK_LOT`.
- `game/City.ts`: builds everything static and the list of `Box3` colliders.
  Buildings use canvas-generated facade textures (`textures.ts`) whose UVs are
  scaled so windows stay one bay per 3.2 m by 3.4 m; the emissive map lights a
  random set of windows at night. `bake.ts` then merges every plain mesh into
  one mesh per material, in the root group's own space so a baked group can
  still be moved (about 40 draw calls); trees, lamps and road paint are
  instanced. A seeded RNG (`random.ts`) keeps the city the same on every load.
- `game/Player.ts`: an axis-aligned box resolved one axis at a time against
  the colliders. Steps up to 0.45 m (curbs, benches), coyote time and a jump
  buffer, crouch shrinks the box and stays on while something is overhead.
- `game/Avatar.ts`: a jointed box figure posed procedurally for walk, sprint,
  crouch and air.
- `game/CameraRig.ts`: orbit camera that ray-casts against the colliders and
  pulls in when a wall is between it and the player.
- `game/ColliderGrid.ts`: the city's static colliders bucketed in 8 m cells,
  so the player, camera and driven vehicle only test what is nearby.
- `game/vehicles/`: every vehicle.
  - `kinds.ts`: a `VehicleSpec` per kind (sedan, SUV, pickup, box truck, bus,
    semi, semi with a box trailer). A body is a list of `BodyPart` boxes in
    vehicle space (facing +Z, origin on the ground at the centre) with a
    finish (paint, dark trim, chrome, cargo, glass, head or tail light), plus
    axles, wheel radius, handling and a parking weight.
  - `model.ts`: turns parts into one geometry per material layer, painting
    with vertex colours so every vehicle shares four materials.
  - `Vehicle.ts`: pose, oriented rects (`Rect`, `rectMath.ts` for the
    separating-axis test) and AABB collider slices about 1.1 m long whose
    heights follow the body, so the player can climb onto a hood or a trailer.
    `drive()` is a bicycle model (steer angle eased and reduced with speed)
    with a towed trailer that follows its kingpin and is clamped short of a
    jackknife. Above 5 m/s the handbrake drops `traction` (less for long
    vehicles), which lets the body keep its momentum while it turns, so the
    sideways part becomes `slip`, the yaw gets stronger and the pivot moves
    forward; traction comes back when it is let go, more slowly while
    throttle and steering are held for a power slide. A hit on a tall static box or another vehicle undoes the
    step and bounces the speed back.
  - `Fleet.ts`: parks vehicles along every curb by weighted kind (about 45%
    filled), with a fixed showcase on the road south of the park: sedan, SUV,
    pickup and box truck on the north side, semi and bus on the south side, and
    a semi with a trailer one block east. The curb in front of the ballpark
    entrance is kept clear.
  - `SkidMarks.ts`: a ring buffer of instanced streaks under the rear
    wheels whenever the driven vehicle slides. `FleetMesh.ts` merges every parked
    vehicle into one mesh per layer; getting into one zeroes its vertex range
    and swaps in a live model with spinning, steering wheels, which stays live.
- `game/Traffic.ts`: sedans, SUVs, pickups, box trucks and buses on three
  rectangular loops in both directions, driving on the right. Each stops for
  the player, any vehicle the player has driven and left in the lane, or a
  vehicle ahead in its lane.
- `Game.ts` runs walking or driving. Walking near a vehicle's cab shows a
  prompt and E gets in; driving uses W and S for throttle and brake (reverse
  once stopped), A and D to steer and Space as a handbrake that drifts. The
  camera pulls back with the rig's length and swings behind the direction of
  travel when the mouse is still. E
  under 4 m/s gets out on the driver's side, else the other side, behind, in
  front or on the roof.
- `game/Minimap.ts`: draws the city from above once (blocks, buildings from
  the tall colliders, the ballpark), then each frame crops it into a round
  map that turns with the camera, with vehicles, the player's arrow and N, E,
  S and W round the rim. M or the Map chip hides it.
- `game/ballpark/`: a baseball field on its own lot in the city, home plate
  15 m in from the lot's north edge with the field opening south. It starts as the
  simplest level of a park meant to be upgraded towards a stadium later, so
  `BallparkField.ts` builds each piece (skinned dirt infield and mound, chalk,
  a 250 ft by 8 ft outfield fence squared off where it meets the lot's sides,
  foul poles 209 ft down the lines, side fences, a 6 m
  backstop, the board, the bat rack) in field space (`field.ts`: origin at
  home, +Z to centre field, +X to third base) and new pieces such as stands
  or lights slot in the same way.
  - `Ballpark.ts`: the bat (on the rack, carried in the right hand, or set
    down wherever E is pressed), the board (E opens it; 1 starts or stops
    batting practice, $50 for 10 minutes unless the field is owned, 2 buys
    the ballpark, 3 to 6 change the difficulty by -10, -1, +1 and +10 and
    keep the board open), and the batter's box. Carrying the bat into the
    right-handed box locks a stance and a camera behind the plate. Walking
    steps out only once movement keys held on the way in have been let go
    and the stance has been held for 0.5 s (`walkLocked`, which `Game` also
    uses to keep the player still); the box has to be left before it locks
    again. While the bat is carried an invisible wall closes the entrance.
  - Difficulty is 1 to 100 (`MIN_DIFFICULTY`, `MAX_DIFFICULTY`,
    `DEFAULT_DIFFICULTY` 25 in `packages/shared/src/snapshot.ts`) and saved in
    the snapshot. `difficulty.ts` turns it into the fastball speed (24 to
    42 m/s), the swing's full-load time (0.85 to 0.3 s) and `planPitch`, the
    pitcher's choice: at 1 nearly all fastballs down the middle, at 100 about
    half fastballs with curveballs and changeups, corners and chase pitches
    (about 64% strikes). Only pitch choice and location are random.
  - `pitching.ts`: `PITCHES` (fastball, changeup at 0.86 and curveball at
    0.78 of the fastball, each with rpm and a spin axis for a right-handed
    pitcher) and `throwPitch`, which flies the pitch with gravity, drag and
    Magnus at 480 Hz, re-aims the release velocity until it crosses the
    contact plane (`CONTACT_Z`) at the planned spot, bounces it on the dirt
    and runs it to the backstop. It also makes the call and the marker spot.
  - `zone.ts`: `ZONE` (the plate's width, 0.48 to 1.08 m high). `callPitch`
    finds the nearest the ball's centre comes to the plate's pentagon prism
    (ternary search per path segment, exact because the distance is convex)
    before any bounce; within `BALL_RADIUS` is a strike.
  - `swing.ts`: `batContact`, a deterministic cylinder-on-sphere collision.
    The aimed sweet spot against the ball on the contact plane gives the
    along-the-bat offset (tip +0.16 m, hands -0.5 m; past either, or a
    vertical offset beyond ball plus bat radius, is a miss) and the vertical
    offset (the contact normal: undercut lifts with backspin, topped balls
    go down with topspin). Bat speed is 12 to 30 m/s from power, faster
    toward the tip; collision efficiency q falls off away from the sweet
    spot; timing (window 0.1 s) and inside contact turn the bat toward the
    pull field. Friction leaves part of the sliding speed and makes the spin.
  - `BattingPractice.ts`: the pitcher, the swing and play. Mouse movement
    (or touch drags) in the stance moves the aim, the swing takes its aim
    when the click is let go and comes through square 0.12 s later; an early
    hit is played out when the pitch reaches the plane. A taken or missed
    pitch is called with its speed and kind. The next pitch comes 0.9 s after
    a hit (the batted ball keeps flying on its own clock) or 1.2 s after a
    pitch reaches the backstop. `StrikeZoneView.ts` draws the zone outline,
    the bat icon (drawn from `batRadius`, so touching it means contact) and
    the pitch marker 0.08 s before the crossing, on top of everything.
  - `flight.ts` works out the whole path at contact (gravity, drag with
    C_D 0.35, Magnus lift from the spin, bounces, rolling, the fence from
    `fenceReach`, the side fences and the backstop) and classifies it as a
    home run, fly ball, line drive, ground ball or foul. `airAcceleration` is
    shared with pitches. The path to the first bounce is drawn with a ring
    where it lands and the distance and exit speed are called out; a home
    run also fires `Fireworks.ts` over the fence and a banner.
- Default controls (`DEFAULT_CONTROLS`): WASD or arrows, mouse with pointer
  lock, Shift sprint, Space jump or handbrake, C crouch (hold), E or F to use
  (vehicles, bat, board), M minimap, N day or night. Fixed: digits pick on the
  board, left click swings, the mouse aims the bat while batting, wheel zooms,
  Esc pauses. Touch adds Use and, while batting, Swing; dragging aims.

## API (`api/src/`)

Every route, `/health` included, requires a Cognito access token in
`Authorization: Bearer <token>`. Errors are `{ error: { code, message } }`:
`unauthorized` (401), `validation_error` and `invalid_json` (400),
`not_found` (404), `too_many_profiles` (409), `internal_error` (500). Bodies
are parsed with the shared zod schemas.

| Route | Body | Response |
|---|---|---|
| `GET /health` | | `{ status: 'ok' }` |
| `GET /profiles` | | `{ profiles: ProfileSummary[] }`, newest `updatedAt` first |
| `POST /profiles` | `CreateProfileRequest` | `201` with `Profile`; `409 too_many_profiles` at `MAX_PROFILES` |
| `GET /profiles/:id` | | `Profile` |
| `PUT /profiles/:id/save` | `SaveProfileRequest` | `ProfileSummary` |
| `PATCH /profiles/:id` | `UpdateProfileRequest` | `ProfileSummary` |
| `DELETE /profiles/:id` | | `204` |

A missing profile returns `404 not_found` on every `:id` route. New
profiles start with `autosave: true`; ids come from `crypto.randomUUID()`.
Save and patch both set `updatedAt`.

- `app.ts`: CORS, then `requireAuth` on `*`, then the routes. CORS allows the
  origins in `WEB_ORIGINS` (comma-separated, set by CDK to the web URL and the
  CloudFront URL) plus `http://localhost:5173`, `capacitor://localhost` and
  `https://localhost` (the Capacitor Android WebView).
- `auth.ts`: `createAuthMiddleware` and the lazy `cognitoVerifier`
  (`aws-jwt-verify`, `tokenUse: 'access'`, `USER_POOL_ID` and
  `USER_POOL_CLIENT_ID`). Sets `user` (`AuthedUser`: `sub`, `username`).
- `db/profiles.ts`: every DynamoDB call. `routes/profiles.ts`: the handlers.
- Env vars: `TABLE_NAME`, `USER_POOL_ID`, `USER_POOL_CLIENT_ID`,
  `WEB_ORIGINS`.

## Auth

The Cognito user pool is shared and owned by
`CrispyCabot/chrisbridewell-infrastructure`; this app never creates one.
`AuthConstruct` reads `/core/auth/user-pool-id` from SSM at deploy time and
adds the `open-world-baseball-sim-web` client (no secret, SRP auth,
authorization-code OAuth with callbacks at `<origin>/callback`, 365-day
refresh, 1-hour access and id tokens). The app build receives
`VITE_API_URL`, `VITE_USER_POOL_ID` and `VITE_USER_POOL_CLIENT_ID`.

## Data model

One DynamoDB table, `OpenWorldBaseballSimProfiles`: on-demand, PITR on,
removal policy RETAIN.

| PK | SK | Item |
|---|---|---|
| `USER#<sub>` | `PROFILE#<id>` | one save profile |

A profile item holds `id`, `name`, `autosave`, `money`, `playSeconds`,
`createdAt`, `updatedAt`, `controls` and `snapshot`. `money` and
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
  - Outputs: `ApiUrl`, `WebUrl`, `DistributionUrl`, `UserPoolId`,
    `UserPoolClientId`, `TableName`, `WebBucketName`, `DistributionId`,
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
- No reserved Lambda concurrency anywhere: the account's concurrency limit is
  10, and reserving any breaks deploys. The Lambdas are the API and CDK's
  bucket auto-delete custom resource.
- The deploy workflow reads `ApiUrl`, `UserPoolId` and `UserPoolClientId` and
  passes them to the app build as `VITE_API_URL`, `VITE_USER_POOL_ID` and
  `VITE_USER_POOL_CLIENT_ID`.

## Local dev

`npm run dev:env` reads the deployed stack's outputs (needs AWS credentials)
into `.env.local` (`TABLE_NAME`, `USER_POOL_ID`, `USER_POOL_CLIENT_ID`,
`PORT`) and `app/.env.local` (`VITE_API_URL=http://localhost:8787` and the two
pool ids). `npm run dev` runs `dev:api` (tsx watch on `api/src/dev-server.ts`)
and `dev:app` together; the local API talks to the deployed table.

## Checks

No tests (see `chrisbridewell-infrastructure/PRACTICES.md`).

- `npm run typecheck`
- `npm run build`
- `cd infrastructure && npx cdk synth --quiet`
