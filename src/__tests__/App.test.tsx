// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import App from '../App';
import { inventedSource } from '../assessment/__tests__/invented';

const SCREENS = {
  Assessment: () => screen.getByRole('button', { name: 'Assessment' }),
  About: () => screen.getByRole('button', { name: 'About' }),
  Changelog: () => within(screen.getByRole('contentinfo')).getByRole('button'),
} as const;
const names = Object.keys(SCREENS) as (keyof typeof SCREENS)[];
const open = (name: keyof typeof SCREENS) => fireEvent.click(SCREENS[name]());
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;

beforeEach(() => {
  localStorage.clear();
  render(<App source={inventedSource} />);
});
afterEach(cleanup);

describe('the screens', () => {
  it('opens on the home screen', () => {
    expect(heading()).toBe('Your assessment');
  });

  it.each(names)('%s has one h1, one main, and the right item marked in the menu', (name) => {
    open(name);
    expect(heading()).toBe(
      { Assessment: 'Your assessment', About: 'About SPERT® Acuity', Changelog: 'Changelog' }[name],
    );
    expect(screen.getAllByRole('main')).toHaveLength(1);
    const current = [...document.querySelectorAll('[aria-current]')];
    expect(current.map((el) => [el.textContent, el.getAttribute('aria-current')])).toEqual(
      name === 'Changelog' ? [] : [[name, 'page']],
    );
  });

  it.each(names)('%s: every ® and ™ stands alone in a mark', (name) => {
    open(name);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const holders: Element[] = [];
    while (walker.nextNode()) {
      if (/[®™]/.test(walker.currentNode.textContent ?? '')) holders.push(walker.currentNode.parentElement!);
    }
    // The title and the footer have one each on every screen, so an empty list is a broken search.
    expect(holders.length).toBeGreaterThanOrEqual(2);
    expect(holders.filter((el) => !el.classList.contains('sf-mark') || !/^[®™]$/.test(el.textContent ?? ''))).toEqual([]);
  });

  it.each(names)('%s shows none of the words that wait for a later release', (name) => {
    open(name);
    const text = document.body.textContent ?? '';
    for (const withheld of [/Baseline is not ready/, /Settings/, /Sign in/]) {
      expect(text).not.toMatch(withheld);
    }
  });

  it('goes home from the brand, and leaves a click that asks for a new tab to the browser', () => {
    const brand = screen.getByRole('link', { name: 'SPERT® Acuity' });
    open('About');
    // jsdom cannot open a tab, so the browser's own action is stopped here, after React has had its turn.
    const stop = (e: Event) => e.preventDefault();
    window.addEventListener('click', stop);
    fireEvent.click(brand, { metaKey: true });
    window.removeEventListener('click', stop);
    expect(heading()).toBe('About SPERT® Acuity');
    fireEvent.click(brand);
    expect(heading()).toBe('Your assessment');
  });

  it("opens the changelog from About's What's new", () => {
    open('About');
    fireEvent.click(screen.getByRole('button', { name: "What's new" }));
    expect(heading()).toBe('Changelog');
  });

  it('starts a new screen at its top', () => {
    document.documentElement.scrollTop = 500;
    open('Changelog');
    expect(document.documentElement.scrollTop).toBe(0);
  });
});

describe('the frame', () => {
  it('puts the skip link first, and it leads to main', () => {
    const first = document.querySelector('a, button');
    expect(first?.textContent).toBe('Skip to main content');
    expect(first?.getAttribute('href')).toBe(`#${screen.getByRole('main').id}`);
  });

  it('says in the header what the app is for', () => {
    expect(document.querySelector('.sf-tagline')?.textContent).toBe(
      'See how well you judge uncertainty, then get better at it',
    );
  });

  it('has Assessment on the left of the menu, and About and Help Center on the right', () => {
    const items = (zone: string) =>
      [...document.querySelectorAll(`[data-sf="${zone}"] > *`)].map((el) => el.textContent);
    expect(items('nav-work')).toEqual(['Assessment']);
    expect(items('nav-app')).toEqual(['About', 'Help Center ↗ (opens in a new tab)']);
  });

  it('opens the Help Center in a new tab', () => {
    const link = screen.getByRole('link', { name: 'Help Center (opens in a new tab)' });
    expect(link.getAttribute('href')).toBe('https://spertsuite.com/help');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('says "Local only" in plain text that does nothing', () => {
    const chip = document.querySelector('[data-sf="chip"]')!;
    expect(chip.textContent).toBe('Local only');
    expect(chip.closest('a, button, [role], [tabindex]')).toBeNull();
    expect(chip.querySelector('a, button, [role], [tabindex], [onclick]')).toBeNull();
    // The theme button stands directly to its left.
    expect(chip.previousElementSibling?.getAttribute('data-sf')).toBe('theme');
  });
});
