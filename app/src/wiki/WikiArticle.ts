import type { WikiSection } from './WikiSection.js';
import type { WikiTopicGroup } from './groups.js';

/** One wiki topic. Articles are built from the game's own constants, so their numbers follow the code. */
export interface WikiArticle {
  id: string;
  title: string;
  group: WikiTopicGroup;
  summary: string;
  /** Extra words a search should find this article by. */
  keywords: string[];
  sections: WikiSection[];
  /** Ids of articles to offer at the end. */
  related: string[];
}
