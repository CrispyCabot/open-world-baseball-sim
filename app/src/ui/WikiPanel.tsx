import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { wikiArticles } from '../wiki/articles/index.js';
import { WIKI_TOPIC_GROUPS } from '../wiki/groups.js';
import { matches, searchTerms, snippet } from '../wiki/search.js';
import type { WikiArticle } from '../wiki/WikiArticle.js';
import type { WikiBlock } from '../wiki/WikiBlock.js';
import type { WikiPanelProps } from './WikiPanelProps.js';

/** The topic last read, so the wiki opens where it was left within a session. */
let lastTopic = '';

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function Marked({ text, terms }: { text: string; terms: readonly string[] }) {
  if (terms.length === 0) return <>{text}</>;
  const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
  const parts: ReactNode[] = text.split(pattern).map((part, index) => (index % 2 === 1 ? <mark key={index}>{part}</mark> : part));
  return <>{parts}</>;
}

function Block({ block, terms }: { block: WikiBlock; terms: readonly string[] }) {
  switch (block.kind) {
    case 'text':
      return (
        <p>
          <Marked text={block.text} terms={terms} />
        </p>
      );
    case 'list':
      return (
        <ul>
          {block.items.map((item) => (
            <li key={item}>
              <Marked text={item} terms={terms} />
            </li>
          ))}
        </ul>
      );
    case 'table':
      return (
        <div className="wiki__table">
          <table>
            <thead>
              <tr>
                {block.headers.map((header, index) => (
                  <th key={index} scope="col">
                    <Marked text={header} terms={terms} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, index) =>
                    index === 0 ? (
                      <th key={index} scope="row">
                        <Marked text={cell} terms={terms} />
                      </th>
                    ) : (
                      <td key={index}>
                        <Marked text={cell} terms={terms} />
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/** The pause menu's Wiki tab: a searchable list of topics on the left and the chosen article on the right. */
export function WikiPanel({ controls, mode, touch }: WikiPanelProps) {
  const articles = useMemo(() => wikiArticles({ controls, mode, touch }), [controls, mode, touch]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(() => lastTopic);
  const terms = useMemo(() => searchTerms(query), [query]);
  const shown = useMemo(() => articles.filter((article) => matches(article, terms)), [articles, terms]);
  const article = shown.find((entry) => entry.id === selected) ?? shown[0] ?? null;
  const articleRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const titles = useMemo(() => new Map(articles.map((entry) => [entry.id, entry.title])), [articles]);

  useEffect(() => {
    if (!touch) searchRef.current?.focus({ preventScroll: true });
  }, [touch]);

  useEffect(() => {
    articleRef.current?.scrollTo({ top: 0 });
  }, [article?.id]);

  const open = (id: string) => {
    lastTopic = id;
    setSelected(id);
  };

  const step = (by: number): string | null => {
    if (shown.length === 0) return null;
    const at = article ? shown.indexOf(article) : -1;
    const next = shown[Math.max(0, Math.min(shown.length - 1, at + by))];
    if (next) open(next.id);
    return next?.id ?? null;
  };

  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      step(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      articleRef.current?.focus({ preventScroll: true });
    }
  };

  const onListKey = (event: KeyboardEvent<HTMLElement>) => {
    const moves: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, Home: -shown.length, End: shown.length };
    const by = moves[event.key];
    if (by === undefined) return;
    event.preventDefault();
    const id = step(by);
    if (id) listRef.current?.querySelector<HTMLButtonElement>(`[data-topic="${id}"]`)?.focus();
  };

  const openRelated = (id: string) => {
    setQuery('');
    open(id);
    articleRef.current?.focus({ preventScroll: true });
  };

  const groups = WIKI_TOPIC_GROUPS.map((group) => ({ group, entries: shown.filter((entry) => entry.group === group) })).filter(({ entries }) => entries.length > 0);

  return (
    <div className="wiki">
      <input
        ref={searchRef}
        className="menu__input wiki__search"
        type="search"
        placeholder="Search the wiki"
        aria-label="Search the wiki"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={onSearchKey}
      />
      <select className="menu__input wiki__picker" aria-label="Topic" value={article?.id ?? ''} disabled={shown.length === 0} onChange={(event) => open(event.target.value)}>
        {shown.length === 0 && <option value="">No topics match</option>}
        {groups.map(({ group, entries }) => (
          <optgroup key={group} label={group}>
            {entries.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.title}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <nav className="wiki__topics" aria-label="Wiki topics" ref={listRef} onKeyDown={onListKey}>
        {groups.map(({ group, entries }) => (
          <div className="wiki__group" key={group}>
            <h3 className="wiki__group-title">{group}</h3>
            {entries.map((entry: WikiArticle) => {
              const found = snippet(entry, terms);
              return (
                <button
                  type="button"
                  key={entry.id}
                  data-topic={entry.id}
                  className={`wiki__topic${entry.id === article?.id ? ' wiki__topic--on' : ''}`}
                  aria-current={entry.id === article?.id ? 'page' : undefined}
                  onClick={() => open(entry.id)}
                >
                  <span>{entry.title}</span>
                  {found && (
                    <span className="wiki__snippet">
                      <Marked text={found} terms={terms} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
        {shown.length === 0 && <p className="menu__hint">No topics match "{query.trim()}".</p>}
      </nav>
      <article className="wiki__article" ref={articleRef} tabIndex={0} aria-label={article?.title ?? 'Wiki'}>
        {article ? (
          <>
            <h2 className="wiki__title">
              <Marked text={article.title} terms={terms} />
            </h2>
            <p className="wiki__summary">{article.summary}</p>
            {article.sections.map((section) => (
              <section className="wiki__section" key={section.title}>
                <h3>
                  <Marked text={section.title} terms={terms} />
                </h3>
                {section.blocks.map((block, index) => (
                  <Block key={index} block={block} terms={terms} />
                ))}
              </section>
            ))}
            {article.related.length > 0 && (
              <div className="wiki__related">
                <span>See also</span>
                {article.related
                  .filter((id) => titles.has(id))
                  .map((id) => (
                    <button type="button" key={id} className="menu__button" onClick={() => openRelated(id)}>
                      {titles.get(id)}
                    </button>
                  ))}
              </div>
            )}
          </>
        ) : (
          <p className="menu__hint">Nothing in the wiki matches that search. Try another word.</p>
        )}
      </article>
    </div>
  );
}
