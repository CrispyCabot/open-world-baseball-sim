import { z } from 'zod';

/** Saves from before the American spelling stored ids like centreField and centreWest. */
export function legacySpelling<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (typeof value === 'string' ? value.replaceAll('centre', 'center').replaceAll('Centre', 'Center') : value), schema);
}
