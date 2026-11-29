import type { WikiList } from './WikiList.js';
import type { WikiParagraph } from './WikiParagraph.js';
import type { WikiTable } from './WikiTable.js';

export const text = (value: string): WikiParagraph => ({ kind: 'text', text: value });

export const list = (...items: string[]): WikiList => ({ kind: 'list', items });

export const table = (headers: string[], rows: (string | number)[][]): WikiTable => ({ kind: 'table', headers, rows: rows.map((row) => row.map(String)) });
