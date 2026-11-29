import { z } from 'zod';
import { controlsSchema } from './controls.js';
import { DEFAULT_GAME_MODE, GAME_MODES } from './gameModes.js';
import { snapshotSchema } from './snapshot.js';

export const MAX_PROFILES = 20;

const name = z.string().trim().min(1).max(40);

export const profileSummarySchema = z.object({
  id: z.string(),
  name,
  autosave: z.boolean(),
  mode: z.enum(GAME_MODES).default(DEFAULT_GAME_MODE),
  money: z.number(),
  playSeconds: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ProfileSummary = z.infer<typeof profileSummarySchema>;

export const profileSchema = profileSummarySchema.extend({
  controls: controlsSchema,
  snapshot: snapshotSchema,
});
export type Profile = z.infer<typeof profileSchema>;

export const createProfileSchema = z.object({
  name,
  controls: controlsSchema,
  snapshot: snapshotSchema,
});
export type CreateProfileRequest = z.infer<typeof createProfileSchema>;

export const saveProfileSchema = z.object({
  controls: controlsSchema,
  snapshot: snapshotSchema,
});
export type SaveProfileRequest = z.infer<typeof saveProfileSchema>;

export const updateProfileSchema = z
  .object({ name: name.optional(), autosave: z.boolean().optional() })
  .refine((value) => value.name !== undefined || value.autosave !== undefined, 'Nothing to update');
export type UpdateProfileRequest = z.infer<typeof updateProfileSchema>;
