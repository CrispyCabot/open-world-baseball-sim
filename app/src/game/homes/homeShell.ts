import type { InteriorBuilder } from '../buildings/InteriorBuilder.js';
import { interiorGlow, interiorPaint } from '../buildings/interiorMaterials.js';
import type { ShellMaterials } from '../buildings/ShellMaterials.js';
import { buildShell } from '../buildings/shell.js';
import type { HomePlan } from './HomePlan.js';

/** The store shell with the garage door as its doorway, a keypad beside it and a lamp over each side. */
export function buildHomeShell(home: HomePlan, materials: ShellMaterials): InteriorBuilder {
  const shell = buildShell(home.plan, materials);
  const { base } = home.plan.frame;
  const door = home.plan.door;
  const { s } = home.panel;
  shell.block(interiorPaint('#2a2b2e', 0.5), s - 0.12, s + 0.12, base + 1, base + 1.4, -0.05, 0, false);
  shell.block(interiorGlow('#7fd88f'), s - 0.06, s + 0.06, base + 1.25, base + 1.33, -0.06, -0.05, false);
  const lamp = interiorGlow('#ffe2a8');
  for (const side of [-1, 1]) {
    const at = side * (door.width / 2 + 0.35);
    shell.block(lamp, at - 0.1, at + 0.1, base + door.height + 0.3, base + door.height + 0.45, -0.12, 0, false);
  }
  return shell;
}
