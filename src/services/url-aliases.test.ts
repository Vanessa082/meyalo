import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { aliasCopies } from '../../scripts/url-aliases.mjs';

describe('URL aliases for the static website', () => {
  it('adds events.html for a folder page, so /events works without a slash', () => {
    assert.deepEqual(aliasCopies(['index.html', 'events/index.html']), [
      { from: 'events/index.html', to: 'events.html' },
    ]);
  });

  it('adds privacy/index.html for a single page, so /privacy/ works too', () => {
    assert.deepEqual(aliasCopies(['privacy.html']), [
      { from: 'privacy.html', to: 'privacy/index.html' },
    ]);
  });

  it('handles nested pages such as an event or a city', () => {
    assert.deepEqual(aliasCopies(['event/abc.html', 'events/douala.html']), [
      { from: 'event/abc.html', to: 'event/abc/index.html' },
      { from: 'events/douala.html', to: 'events/douala/index.html' },
    ]);
  });

  it('never overwrites a page that already exists', () => {
    assert.deepEqual(
      aliasCopies(['about.html', 'about/index.html', 'about/team.html']),
      [{ from: 'about/team.html', to: 'about/team/index.html' }],
    );
  });

  it('leaves out the home page, the 404 page, placeholders, groups and internals', () => {
    assert.deepEqual(
      aliasCopies([
        'index.html',
        '+not-found.html',
        '_sitemap.html',
        'event/[id].html',
        'events/[city].html',
        '(tabs)/explore.html',
        '_expo/static/x.html',
      ]),
      [],
    );
  });

  it('accepts Windows separators', () => {
    assert.deepEqual(aliasCopies(['submit\\index.html']), [
      { from: 'submit/index.html', to: 'submit.html' },
    ]);
  });
});
