import { describe, expect, it } from 'vitest';
import { renderCandidateRows, renderNote, renderScheduleRows, staleSelections, upcomingMeetings } from './poll-email.js';
import type { Book } from './types.js';

const book = (over: Partial<Book>): Book =>
  ({
    id: over.title ?? 'x',
    title: 'T',
    author: 'A',
    isbn: null,
    status: 'Candidate',
    selectedForDate: null,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    coverImage: null,
    pages: null,
    link: null,
    pollCount: 1,
    ...over,
  }) as Book;

describe('upcomingMeetings', () => {
  it('returns Selected books soonest first, capped at the limit', () => {
    const books = [
      book({ title: 'C', status: 'Selected', selectedForDate: '2026-12-17' }),
      book({ title: 'A', status: 'Selected', selectedForDate: '2026-10-15' }),
      book({ title: 'D', status: 'Selected', selectedForDate: '2027-01-21' }),
      book({ title: 'B', status: 'Selected', selectedForDate: '2026-11-19' }),
      book({ title: 'Read one', status: 'Read', selectedForDate: '2026-09-17' }),
      book({ title: 'Cand', status: 'Candidate' }),
    ];
    expect(upcomingMeetings(books).map(m => m.title)).toEqual(['A', 'B', 'C']);
    expect(upcomingMeetings(books)[0].dateLabel).toBe('Thursday, October 15');
  });
});

describe('staleSelections', () => {
  it('flags a Selected meeting older than the latest Read one', () => {
    const books = [
      book({ title: 'Skipped', status: 'Selected', selectedForDate: '2026-09-17' }),
      book({ title: 'Done', status: 'Read', selectedForDate: '2026-10-15' }),
      book({ title: 'Future', status: 'Selected', selectedForDate: '2026-11-19' }),
    ];
    expect(staleSelections(books)).toEqual(['Skipped']);
  });

  it('is quiet when every Selected meeting is ahead of the last Read one', () => {
    const books = [
      book({ title: 'Done', status: 'Read', selectedForDate: '2026-10-15' }),
      book({ title: 'Future', status: 'Selected', selectedForDate: '2026-11-19' }),
    ];
    expect(staleSelections(books)).toEqual([]);
  });
});

describe('renderCandidateRows', () => {
  it('pills a debut, leaves a returning candidate bare, and escapes titles', () => {
    const html = renderCandidateRows([
      book({ title: 'Fresh & New', pollCount: 0 }),
      book({ title: 'Old Hand', pollCount: 4 }),
    ]);
    expect(html).toContain('Fresh &amp; New');
    expect(html.match(/>New</g)).toHaveLength(1);
    expect(html.indexOf('Old Hand')).toBeGreaterThan(html.indexOf('Fresh'));
  });

  it('links a title to its Goodreads page, and leaves it plain without one', () => {
    const html = renderCandidateRows([
      book({ title: 'Linked', link: 'https://www.goodreads.com/book/show/1-linked' }),
      book({ title: 'Bare', link: '' }),
    ]);
    expect(html).toContain('<a href="https://www.goodreads.com/book/show/1-linked"');
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('<strong>Bare</strong>');
  });
});

describe('renderScheduleRows', () => {
  it('emphasises only the soonest meeting', () => {
    const html = renderScheduleRows(upcomingMeetings([
      book({ title: 'Next', status: 'Selected', selectedForDate: '2026-11-19' }),
      book({ title: 'Later', status: 'Selected', selectedForDate: '2026-12-17' }),
    ]));
    expect(html.match(/font-weight:600;/g)).toHaveLength(1);
    expect(html).toContain('Thursday, November 19');
  });
});

describe('renderNote', () => {
  it('renders nothing for an empty note', () => {
    expect(renderNote('')).toBe('');
  });

  it('splits paragraphs on blank lines and breaks lines on single newlines', () => {
    const html = renderNote('At my house.\n\n12 Elm St\nNebo, NC 28761\n\nRSVP & bring snacks.');
    expect(html.match(/<tr>/g)).toHaveLength(3);
    expect(html).toContain('12 Elm St<br>\nNebo, NC 28761');
    expect(html).toContain('RSVP &amp; bring snacks.');
  });
});
