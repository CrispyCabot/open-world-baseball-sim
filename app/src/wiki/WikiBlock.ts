import type { WikiList } from './WikiList.js';
import type { WikiParagraph } from './WikiParagraph.js';
import type { WikiTable } from './WikiTable.js';

export type WikiBlock = WikiParagraph | WikiList | WikiTable;
