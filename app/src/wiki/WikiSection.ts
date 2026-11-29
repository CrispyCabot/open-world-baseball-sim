import type { WikiBlock } from './WikiBlock.js';

export interface WikiSection {
  title: string;
  blocks: WikiBlock[];
}
