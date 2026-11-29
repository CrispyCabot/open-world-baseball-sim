import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import {
  CONCESSION_LEVELS,
  CONCESSION_MENU,
  DEFAULT_DIFFICULTY,
  DEFAULT_PLAYER_STATS,
  HOME_TIER_SPECS,
  PROPERTIES,
  STORE_KIND_NAMES,
  STORE_TIER_NAMES,
  TIER_NAMES,
  formatMoney,
  gameModeRules,
  momentumName,
  momentumValue,
  ownedCarName,
  thievingLevel,
  wantedLevel,
  type Profile,
  type ProfileSummary,
  type UpdateProfileRequest,
} from '@owbs/shared';
import { z } from 'zod';

export type ApiCaller = (path: string, init?: { method?: string; body?: unknown }) => Promise<Response>;

class ToolError extends Error {}

async function call<T>(api: ApiCaller, path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await api(path, init);
  if (res.status === 204) return undefined as T;
  const payload = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  if (res.status === 404) throw new ToolError('No save profile has that id. Call list_profiles to see the ids.');
  if (!res.ok) throw new ToolError(payload.error?.message ?? `Request failed with status ${res.status}`);
  return payload as T;
}

function ok(value: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] };
}

function fail(err: unknown): CallToolResult {
  if (!(err instanceof ToolError)) console.error('mcp tool error', err);
  const message = err instanceof ToolError ? err.message : 'Something went wrong talking to Open World Baseball Sim.';
  return { isError: true, content: [{ type: 'text', text: message }] };
}

const run = (fn: () => Promise<unknown>): Promise<CallToolResult> => fn().then(ok, fail);

function formatPlayTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

function describeSummary(p: ProfileSummary) {
  return {
    profileId: p.id,
    name: p.name,
    mode: gameModeRules(p.mode).name,
    money: p.money,
    moneyFormatted: formatMoney(p.money),
    playSeconds: Math.round(p.playSeconds),
    playTime: formatPlayTime(p.playSeconds),
    autosave: p.autosave,
    updatedAt: p.updatedAt,
  };
}

function describeProfile(p: Profile) {
  const { snapshot } = p;
  return {
    ...describeSummary(p),
    createdAt: p.createdAt,
    citySeed: snapshot.citySeed ?? null,
    city: (snapshot.citySeed ?? null) === null ? 'The classic city, from before random maps' : 'A random city, fixed for this profile by its seed',
    owned: snapshot.owned,
    specialCarsBought: snapshot.specialCars ?? [],
    notOwned: PROPERTIES.filter((property) => !snapshot.owned.includes(property)),
    homeRuns: snapshot.stats.homeRuns,
    longestHomeRunFeet: snapshot.stats.longestHomeRunFeet,
    battingPracticeSecondsLeft: Math.round(snapshot.practiceSecondsLeft),
    battingDifficulty: snapshot.difficulty ?? DEFAULT_DIFFICULTY,
    groundBallDifficulty: snapshot.groundBallDifficulty ?? DEFAULT_DIFFICULTY,
    flyBallDifficulty: snapshot.flyBallDifficulty ?? DEFAULT_DIFFICULTY,
    pitchingDifficulty: snapshot.pitchingDifficulty ?? DEFAULT_DIFFICULTY,
    throwMode: snapshot.throwMode ?? 'manual',
    ballparkLevel: TIER_NAMES[snapshot.stadium?.tier ?? 'sandlot'],
    ballparkPlots: snapshot.stadium?.plots ?? [],
    ballparkFacilities: snapshot.stadium?.facilities ?? [],
    playerStats: snapshot.playerStats ?? DEFAULT_PLAYER_STATS,
    thieving: { level: thievingLevel(snapshot.thieving?.xp ?? 0), xp: Math.floor(snapshot.thieving?.xp ?? 0) },
    stores: (snapshot.stores?.owned ?? []).map((store) => ({
      name: store.name,
      kind: STORE_KIND_NAMES[store.kind],
      level: STORE_TIER_NAMES[store.kind][store.tier] ?? '',
      spent: formatMoney(store.spent),
      manager: store.manager.hired ? store.manager.name : null,
    })),
    cars: (snapshot.stores?.cars ?? []).map((car) => `${ownedCarName(car.model)}${car.lost ? ' (towed, waiting at the mechanic)' : ''}`),
    homes: (snapshot.homes?.owned ?? []).map((home) => ({ level: HOME_TIER_SPECS[home.tier].name, spent: formatMoney(home.spent) })),
    pizzaJob: { hired: snapshot.stores?.job.hired ?? false, deliveries: snapshot.stores?.job.deliveries ?? 0 },
    concessionStands: (snapshot.concessions?.stands ?? []).map((stand) => ({
      spot: stand.id,
      level: CONCESSION_LEVELS.names[stand.level] ?? '',
      menu: stand.menu.map((item) => CONCESSION_MENU[item].name),
      cash: formatMoney(stand.cash),
      takings: formatMoney(stand.revenue),
    })),
    crime: {
      wantedStars: wantedLevel(snapshot.crime?.heat ?? 0),
      stolenItemsCarried: snapshot.crime?.loot.length ?? 0,
      ownsGun: snapshot.crime?.gun ?? false,
      inJailWithBail: snapshot.crime?.jail ? formatMoney(snapshot.crime.jail.bail) : null,
    },
    team: snapshot.team
      ? {
          name: snapshot.team.roster.name,
          players: snapshot.team.roster.players.map((player) => ({ name: player.name, position: player.position, level: player.level })),
          seasonsStarted: snapshot.team.seasons,
          championships: snapshot.team.championships.map((tier) => TIER_NAMES[tier]),
          seasonInProgress: snapshot.team.season !== null && snapshot.team.season.champion === null,
          momentum: Math.round(momentumValue(snapshot.team.momentum)),
          momentumName: momentumName(momentumValue(snapshot.team.momentum)),
        }
      : null,
    appearance: snapshot.appearance ?? null,
  };
}

const profileIdArg = z.string().min(1).describe('Save profile id from list_profiles.');

const updateProfile = (api: ApiCaller, id: string, body: UpdateProfileRequest) =>
  call<ProfileSummary>(api, `/profiles/${encodeURIComponent(id)}`, { method: 'PATCH', body }).then(describeSummary);

export function createMcpServer(api: ApiCaller): McpServer {
  const server = new McpServer(
    { name: 'open-world-baseball-sim', version: '1.0.0' },
    {
      instructions:
        "Tools for the player's save profiles in Open World Baseball Sim, a browser game. Each profile is one saved game " +
        'in a fixed mode (Sandbox, or Standard where money is earned and stats are trained) with its money, the properties it owns (such as the ballpark), home run stats and play time. Start with ' +
        'list_profiles to find profile ids. Money and ownership change only by playing, so no tool edits them.',
    },
  );

  server.registerTool(
    'list_profiles',
    {
      title: 'List save profiles',
      description: 'Lists every save profile on this account, most recently saved first, with its game mode, money, play time and autosave.',
      annotations: { readOnlyHint: true },
    },
    () =>
      run(async () => {
        const { profiles } = await call<{ profiles: ProfileSummary[] }>(api, '/profiles');
        return { profiles: profiles.map(describeSummary) };
      }),
  );

  server.registerTool(
    'get_profile',
    {
      title: 'Get a save profile',
      description:
        "Summarizes one save profile: its game mode (Sandbox or Standard), its city (the classic map, or a random map and the seed that lays it out), money, what it owns, the special cars it bought, the ballpark level, plots and facilities, the player's Strength, Contact and Speed (1 to 100), their Thieving skill level (1 to 10) and XP, the city stores they own with their upgrade level, the cars they own (bought at the dealership, the starter car, or claimed by parking in their garage, marked when towed away), the Misters Pizza delivery job, the ballpark's concession stands with their level, menu, cash and takings (they sell only during season and playoff games), the team with its championships and momentum (-100 to 100, which fills the stands and sets concession sales), their wanted level, stolen goods carried, gun and any bail owed in jail, the player's look from the barbershop, home runs, longest home run, play time and batting practice time left.",
      inputSchema: { profileId: profileIdArg },
      annotations: { readOnlyHint: true },
    },
    ({ profileId }) =>
      run(async () => describeProfile(await call<Profile>(api, `/profiles/${encodeURIComponent(profileId)}`))),
  );

  server.registerTool(
    'rename_profile',
    {
      title: 'Rename a save profile',
      description: 'Gives a save profile a new name (1 to 40 characters).',
      inputSchema: { profileId: profileIdArg, name: z.string().trim().min(1).max(40) },
      annotations: { idempotentHint: true },
    },
    ({ profileId, name }) => run(() => updateProfile(api, profileId, { name })),
  );

  server.registerTool(
    'set_autosave',
    {
      title: 'Turn autosave on or off',
      description: 'Turns autosave on or off for a save profile. With it on, the game saves every minute and on pause.',
      inputSchema: { profileId: profileIdArg, autosave: z.boolean() },
      annotations: { idempotentHint: true },
    },
    ({ profileId, autosave }) => run(() => updateProfile(api, profileId, { autosave })),
  );

  server.registerTool(
    'delete_profile',
    {
      title: 'Delete a save profile',
      description: 'Deletes a save profile and its saved game for good. This cannot be undone.',
      inputSchema: { profileId: profileIdArg },
      annotations: { destructiveHint: true },
    },
    ({ profileId }) =>
      run(async () => {
        await call<void>(api, `/profiles/${encodeURIComponent(profileId)}`, { method: 'DELETE' });
        return { deleted: profileId };
      }),
  );

  return server;
}
