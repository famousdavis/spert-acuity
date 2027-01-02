// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import App from '../../../App';
import AboutPage from '../AboutPage';
import AppFooter from '../AppFooter';

/**
 * The words the owner approved, typed here in full. If one of these fails, the screen is wrong, not the test:
 * change a word only with his approval.
 */
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const noop = () => {};

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('the home screen', () => {
  const home = () => render(<App />).container.querySelector('main')!;

  it('has its heading and welcome', () => {
    const el = home();
    expect(text(el.querySelector('h1'))).toBe('Your assessment');
    expect(text(el.querySelector('h2'))).toBe('Welcome to SPERT® Acuity');
    expect(text(el.querySelector('.sf-empty-text'))).toBe(
      "Most of us are more certain than we should be. Find out how well you judge what you don't know for sure, then work on judging it better.",
    );
  });

  it('lists the three steps in order, each opening with its name in bold', () => {
    const steps = [...home().querySelectorAll('ol > li')];
    expect(steps.map(text)).toEqual([
      'Baseline. Answer 20 questions with a range you are 80% sure holds the true value. Then see how many did.',
      'Awareness. Look again at your own ranges, and see what would have made them right more often.',
      'Mastery. A week or more later, answer 20 new questions and see what changed.',
    ]);
    expect(steps.map((li) => text(li.querySelector('strong')))).toEqual(['Baseline.', 'Awareness.', 'Mastery.']);
  });

  it('has one button under the steps, and a quiet way to restore', () => {
    const el = home();
    expect(text(el.querySelector('.sf-empty-actions'))).toBe('Start the Baseline');
    expect(text(el.querySelector('.home-restore'))).toBe('Have a code? Restore your answers');
    expect([...el.querySelectorAll('button, a')].map(text)).toEqual(['Start the Baseline', 'Restore your answers']);
  });
});

describe('the About page', () => {
  const sections = () =>
    [...render(<AboutPage onOpenChangelog={noop} />).container.querySelectorAll('.sf-about > section')].map((section) => ({
      heading: text(section.querySelector('h2')),
      words: [...section.querySelectorAll('p, li')].map(text),
    }));

  it('has its sections in the order every app uses', () => {
    expect(sections().map(({ heading }) => heading)).toEqual([
      'What is SPERT® Acuity?',
      'How it works',
      'What "80% sure" means',
      'Guides',
      'Your data and storage',
      'Version and license',
    ]);
  });

  it('says what the app is', () => {
    expect(sections()[0]?.words).toEqual([
      'SPERT® Acuity lets you see how well you judge uncertainty, and then helps you get better at it. You answer questions with a range instead of a single number, and say how sure you are. The app then compares your ranges with the true values.',
      "Estimates are made with ranges every day, and most people's ranges are too narrow. Seeing that in your own answers is the first step to giving ranges other people can rely on.",
      'SPERT® Acuity is part of the SPERT® Suite of project management tools.',
    ]);
  });

  it('says how it works', () => {
    expect(sections()[1]?.words).toEqual([
      'Take the Baseline: 20 questions, each answered with a range you are 80% sure holds the true value.',
      'See your acuity score, and where each true value fell.',
      'Work through Awareness, using your own answers.',
      'Wait a week or more, then take Mastery: 20 new questions.',
      'Compare the two.',
    ]);
  });

  it('says what "80% sure" means', () => {
    expect(sections()[2]?.words).toEqual([
      'If you are 80% sure of each range, then about 16 of your 20 ranges should hold the true value. If far fewer do, your ranges were too narrow. If all 20 do, they were probably too wide. The aim is ranges that are right as often as you say they are.',
      "Twenty questions is a small sample, so chance plays a part. When 20 answers can't settle it, the app says so.",
    ]);
  });

  it('says there is no guide', () => {
    expect(sections()[3]?.words).toEqual(['SPERT® Acuity has no downloadable guide.']);
  });

  it('says only what is true today about where answers go', () => {
    expect(sections()[4]?.words).toEqual([
      'SPERT® Acuity keeps your answers in this browser, on this device, and sends them to no server. To show you questions and their true values, it asks a server for them by number. Your ranges are never part of that request.',
      "Clearing this site's data deletes your answers. Save your code when the app offers it: the code holds your answers, and brings them back in this browser or another one.",
    ]);
  });

  it('carries the five paragraphs every app carries', () => {
    const [version, author, license, trademarks, warranty, ...rest] = sections()[5]?.words ?? [];
    expect(rest).toEqual([]);
    expect(version).toMatch(/^Version \d+\.\d+\.\d+ · What's new$/);
    expect(author).toBe('Created by William W. Davis, MSPM, PMP · Source code on GitHub ↗ (opens in a new tab)');
    expect(license?.replace(/^© \d{4} /, '© YEAR ')).toBe(
      '© YEAR William W. Davis, MSPM, PMP. SPERT® Acuity is free software: you may use, change and share it under the GNU General Public License, version 3, with the additional terms its LICENSE ↗ (opens in a new tab) adds under Section 7 of that license: attribution and legal notices, trademarks, the marking of modified versions, endorsement, and indemnification.',
    );
    expect(trademarks).toBe(
      'SPERT®, Statistical PERT® and Estimation Made Easy® are registered trademarks of famousdavis, LLC. GanttApp™ and MyScrumBudget™ are trademarks of famousdavis, LLC.',
    );
    expect(warranty).toMatch(/^THERE IS NO WARRANTY FOR THE PROGRAM, .* REPAIR OR CORRECTION\.$/);
  });

  it('links to this repository and its license', () => {
    const { container } = render(<AboutPage onOpenChangelog={noop} />);
    expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      'https://github.com/spert-suite/spert-acuity',
      'https://github.com/spert-suite/spert-acuity/blob/main/LICENSE',
    ]);
  });
});

describe('the footer', () => {
  it("has the suite's two lines and their links", () => {
    const { container } = render(<AppFooter onOpenChangelog={noop} />);
    const [one, two] = container.querySelectorAll('.sf-col > div');
    expect(text(one).replace(/\d{4}/, 'YEAR').replace(/\d+\.\d+\.\d+/, 'VERSION')).toBe(
      '© YEAR William W. Davis, MSPM, PMP | Version VERSION | Licensed under GNU GPL v3',
    );
    expect(text(two)).toBe('SPERT® Suite | Terms of Service | Privacy Policy | License');
    expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      'https://spertsuite.com',
      'https://spertsuite.com/TOS.pdf',
      'https://spertsuite.com/PRIVACY.pdf',
      'https://github.com/spert-suite/spert-acuity/blob/main/LICENSE',
    ]);
  });
});
