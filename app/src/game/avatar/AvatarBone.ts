/** The figure's joints in skeleton order; every vertex follows exactly one. */
export const AVATAR_BONES = ['hips', 'torso', 'hipL', 'kneeL', 'hipR', 'kneeR', 'shoulderL', 'elbowL', 'shoulderR', 'elbowR'] as const;
export type AvatarBone = (typeof AVATAR_BONES)[number];
