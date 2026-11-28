import type { BodyPart } from './BodyPart.js';

const CARBON = '#17181a';
const ACCENT = '#5ff3ff';
const LED = '#eafcff';
const EXHAUST = '#ff8a2a';
const TINT = '#6c7480';

/** The same part on the right at x and mirrored onto the left. */
function both(x: [number, number], part: Omit<BodyPart, 'x' | 'topX'>, topX?: [number, number]): BodyPart[] {
  const mirror = (span: [number, number]): [number, number] => [-span[1], -span[0]];
  return [
    { ...part, x, ...(topX ? { topX } : {}) },
    { ...part, x: mirror(x), ...(topX ? { topX: mirror(topX) } : {}) },
  ];
}

/**
 * A low mid-engined wedge, 4.7 m by 2 m, with open arches over 0.36 m wheels at z 1.42 and -1.36,
 * so the spoked rims and calipers show from the side.
 */
export const SUPER_CAR_PARTS: BodyPart[] = [
  { z: [-2.22, 2.22], y: [0.12, 0.24], x: [-0.62, 0.62], finish: 'dark', color: CARBON },
  { z: [-2.2, 2.2], y: [0.24, 0.56], x: [-0.62, 0.62], finish: 'paint' },
  ...both([0.62, 0.97], { z: [-0.94, 1.0], y: [0.12, 0.2], finish: 'dark', color: CARBON }),
  { z: [-0.2, 1.0], y: [0.2, 0.6], x: [-1.0, 1.0], finish: 'paint' },
  ...both([0.62, 0.9], { z: [-0.94, -0.2], y: [0.2, 0.6], finish: 'paint' }),
  ...both([0.88, 0.93], { z: [-0.88, -0.24], y: [0.26, 0.58], finish: 'dark', color: CARBON }),
  { z: [-0.94, 1.0], y: [0.6, 0.8], x: [-1.0, 1.0], topX: [-0.93, 0.93], finish: 'paint' },
  ...both([1.0, 1.006], { z: [0.1, 0.125], y: [0.24, 0.78], finish: 'dark', color: CARBON }),
  ...both([0.995, 1.012], { z: [-0.15, 0.95], y: [0.22, 0.25], finish: 'glow', color: ACCENT }),
  ...both([0.84, 1.0], { z: [0.58, 0.72], y: [0.86, 0.95], finish: 'paint' }),

  ...both([0.6, 1.0], { z: [1.0, 1.84], y: [0.76, 0.9], finish: 'paint' }, [0.62, 0.95]),
  { z: [1.0, 1.84], y: [0.56, 0.82], x: [-0.6, 0.6], topZ: [1.0, 1.76], finish: 'paint' },
  ...both([0.14, 0.42], { z: [1.12, 1.46], y: [0.82, 0.835], finish: 'dark', color: CARBON }),
  { z: [1.84, 2.3], y: [0.17, 0.4], x: [-0.99, 0.99], finish: 'paint' },
  { z: [1.84, 2.27], y: [0.4, 0.72], x: [-0.99, 0.99], topZ: [1.84, 1.9], topX: [-0.92, 0.92], finish: 'paint' },
  { z: [2.3, 2.315], y: [0.2, 0.36], x: [-0.3, 0.3], finish: 'dark', color: CARBON },
  ...both([0.42, 0.86], { z: [2.3, 2.315], y: [0.2, 0.36], finish: 'dark', color: CARBON }),
  { z: [1.9, 2.36], y: [0.11, 0.16], x: [-0.97, 0.97], finish: 'dark', color: CARBON },
  ...both([0.86, 0.99], { z: [2.12, 2.32], y: [0.26, 0.28], finish: 'dark', color: CARBON }),
  ...both([0.5, 0.9], { z: [2.12, 2.28], y: [0.41, 0.47], topZ: [2.05, 2.21], finish: 'headlight' }),
  ...both([0.48, 0.92], { z: [2.3, 2.318], y: [0.37, 0.395], finish: 'glow', color: LED }),

  { z: [-0.9, 1.0], y: [0.8, 1.1], x: [-0.86, 0.86], topZ: [-0.56, 0.32], topX: [-0.64, 0.64], finish: 'glass', color: TINT },
  { z: [-0.54, 0.3], y: [1.1, 1.15], x: [-0.64, 0.64], topZ: [-0.5, 0.25], topX: [-0.6, 0.6], finish: 'dark', color: CARBON },

  ...both([0.6, 1.0], { z: [-1.78, -0.94], y: [0.76, 0.95], finish: 'paint' }, [0.62, 0.96]),
  { z: [-2.25, -0.9], y: [0.56, 0.95], x: [-0.62, 0.62], topZ: [-2.2, -0.9], finish: 'paint' },
  ...[-0.4, 0, 0.4].map((x): BodyPart => ({ z: [-1.75, -1.05], y: [0.95, 0.975], x: [x - 0.1, x + 0.1], finish: 'dark', color: CARBON })),
  { z: [-2.3, -1.78], y: [0.2, 0.92], x: [-1.0, 1.0], topZ: [-2.25, -1.78], topX: [-0.95, 0.95], finish: 'paint' },
  { z: [-2.31, -2.27], y: [0.78, 0.84], x: [-0.9, 0.9], finish: 'taillight' },
  ...both([0.55, 0.92], { z: [-2.32, -2.27], y: [0.66, 0.78], finish: 'taillight' }),
  { z: [-2.34, -1.9], y: [0.12, 0.28], x: [-0.88, 0.88], finish: 'dark', color: CARBON },
  ...both([0.32, 0.36], { z: [-2.36, -1.92], y: [0.12, 0.33], finish: 'dark', color: CARBON }),
  ...both([0.62, 0.66], { z: [-2.36, -1.92], y: [0.12, 0.33], finish: 'dark', color: CARBON }),
  ...both([0.1, 0.28], { z: [-2.37, -2.26], y: [0.32, 0.42], finish: 'chrome' }),
  ...both([0.125, 0.255], { z: [-2.376, -2.366], y: [0.34, 0.4], finish: 'glow', color: EXHAUST }),
  ...both([0.42, 0.48], { z: [-2.12, -1.96], y: [0.92, 1.24], finish: 'dark', color: CARBON }),
  { z: [-2.36, -1.92], y: [1.24, 1.29], x: [-0.96, 0.96], topZ: [-2.36, -2.0], finish: 'dark', color: CARBON },
  ...both([0.96, 0.99], { z: [-2.38, -1.88], y: [1.12, 1.34], finish: 'dark', color: CARBON }),
];
