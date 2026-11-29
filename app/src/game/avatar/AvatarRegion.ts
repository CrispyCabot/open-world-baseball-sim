/** Which colour of the look a vertex of the figure takes. */
export const AVATAR_REGIONS = ['skin', 'shirt', 'collar', 'pants', 'shoes', 'sole', 'hair', 'stubble', 'cap', 'eye', 'lip'] as const;
export type AvatarRegion = (typeof AVATAR_REGIONS)[number];
