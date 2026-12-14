import { FINISHES } from './BodyPart.js';

/** The material names a model may use: a finish, or fixed for body panels that keep their own color and take no paint or accent. */
export const MODEL_MATERIALS = [...FINISHES, 'fixed'] as const;

export type ModelMaterial = (typeof MODEL_MATERIALS)[number];
