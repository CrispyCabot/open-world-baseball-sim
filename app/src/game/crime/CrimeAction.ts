/** Something the player does on a crime screen: at the Sketchy Shop, on the home phone or in jail. */
export type CrimeAction = { kind: 'sellLoot'; id: string } | { kind: 'sellAllLoot' } | { kind: 'buyGun' } | { kind: 'callFixer' } | { kind: 'payBail' };
