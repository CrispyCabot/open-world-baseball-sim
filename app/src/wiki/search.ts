import type { WikiArticle } from './WikiArticle.js';
import type { WikiBlock } from './WikiBlock.js';

const SNIPPET_LEAD = 40;
const SNIPPET_LENGTH = 110;

export function searchTerms(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

export function blockText(block: WikiBlock): string[] {
  switch (block.kind) {
    case 'text':
      return [block.text];
    case 'list':
      return block.items;
    case 'table':
      return [block.headers.join(' '), ...block.rows.map((row) => row.join(' '))];
  }
}

function articleLines(article: WikiArticle): string[] {
  return [article.title, article.summary, article.keywords.join(' '), ...article.sections.flatMap((section) => [section.title, ...section.blocks.flatMap(blockText)])];
}

/** True when every term appears somewhere in the article. */
export function matches(article: WikiArticle, terms: readonly string[]): boolean {
  if (terms.length === 0) return true;
  const all = articleLines(article).join('\n').toLowerCase();
  return terms.every((term) => all.includes(term));
}

/** A short piece of the article's body round the first term, to show under its title in the results. */
export function snippet(article: WikiArticle, terms: readonly string[]): string | null {
  const [first] = terms;
  if (!first) return null;
  for (const line of article.sections.flatMap((section) => section.blocks.flatMap(blockText))) {
    const at = line.toLowerCase().indexOf(first);
    if (at < 0) continue;
    const start = Math.max(0, at - SNIPPET_LEAD);
    const end = Math.min(line.length, start + SNIPPET_LENGTH);
    return `${start > 0 ? '...' : ''}${line.slice(start, end).trim()}${end < line.length ? '...' : ''}`;
  }
  return null;
}
