import { MAX_PROFILES, createProfileSchema, saveProfileSchema, updateProfileSchema } from '@owbs/shared';
import type { Hono } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import {
  MODE_LOCKED,
  countProfiles,
  createProfile,
  deleteProfile,
  getProfile,
  listProfiles,
  saveProfile,
  updateProfile,
} from '../db/profiles.js';
import { ApiError } from '../errors.js';

const missing = () => new ApiError(404, 'not_found', 'Profile not found');

export function registerProfileRoutes(app: Hono<AuthedEnv>): void {
  app.get('/profiles', async (c) => c.json({ profiles: await listProfiles(c.get('user').sub) }));

  app.post('/profiles', async (c) => {
    const { sub } = c.get('user');
    const input = createProfileSchema.parse(await c.req.json());
    if ((await countProfiles(sub)) >= MAX_PROFILES) {
      throw new ApiError(409, 'too_many_profiles', `You can have up to ${MAX_PROFILES} profiles.`);
    }
    return c.json(await createProfile(sub, input), 201);
  });

  app.get('/profiles/:id', async (c) => {
    const profile = await getProfile(c.get('user').sub, c.req.param('id'));
    if (profile === null) throw missing();
    return c.json(profile);
  });

  app.put('/profiles/:id/save', async (c) => {
    const input = saveProfileSchema.parse(await c.req.json());
    const summary = await saveProfile(c.get('user').sub, c.req.param('id'), input);
    if (summary === null) throw missing();
    if (summary === MODE_LOCKED) {
      throw new ApiError(409, 'mode_locked', 'This profile holds a game in another mode. Save this game as a new profile instead.');
    }
    return c.json(summary);
  });

  app.patch('/profiles/:id', async (c) => {
    const input = updateProfileSchema.parse(await c.req.json());
    const summary = await updateProfile(c.get('user').sub, c.req.param('id'), input);
    if (summary === null) throw missing();
    return c.json(summary);
  });

  app.delete('/profiles/:id', async (c) => {
    if (!(await deleteProfile(c.get('user').sub, c.req.param('id')))) throw missing();
    return c.body(null, 204);
  });
}
