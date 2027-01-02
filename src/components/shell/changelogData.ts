// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

export interface ChangelogEntry {
  version: string;
  /** YYYY-MM-DD */
  date: string;
  summary: string;
  sections: { title: string; items: { lead: string; text: string }[] }[];
}

/**
 * The changelog the app shows, newest first. The first entry's version is the version shown everywhere in the app.
 * A test holds every word here to CHANGELOG.md.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '0.4.0',
    date: '2027-01-01',
    summary: 'You can now take the Baseline, see your result, and save your answers as a code. For now, the questions are test questions and their true values are made up.',
    sections: [
      {
        title: 'Added',
        items: [
          {
            lead: 'The Baseline.',
            text: 'Answer 20 questions with a range for each. You can stop at any time and come back.',
          },
          {
            lead: 'Your result.',
            text: 'See how many of your ranges held the true value, your acuity score, and whether your ranges were too narrow or too wide when there is enough evidence.',
          },
          {
            lead: 'A code that holds your answers.',
            text: 'Copy it, save it as a file, or copy it as a link. It brings your answers back in this browser or another one.',
          },
        ],
      },
      {
        title: 'Changed',
        items: [
          {
            lead: "The line beside the app's name.",
            text: 'It now reads "See how well you judge uncertainty, then get better at it".',
          },
        ],
      },
    ],
  },
  {
    version: '0.3.0',
    date: '2027-01-01',
    summary: 'SPERT® Acuity now has its home screen, menu and pages, in the same layout as the other SPERT® Suite apps. The assessment itself is not ready yet.',
    sections: [
      {
        title: 'Added',
        items: [
          {
            lead: "The app's pages.",
            text: 'There is a home screen, an About page and this changelog, in a light and a dark theme.',
          },
          {
            lead: 'A layout for phones.',
            text: 'In a narrow window, the header and the menu rearrange so that everything fits.',
          },
          {
            lead: 'A limit on what the app can load.',
            text: 'Your browser is told to refuse anything that does not come from the app itself.',
          },
        ],
      },
    ],
  },
  {
    version: '0.2.0',
    date: '2027-01-01',
    summary: 'The scoring behind an acuity assessment is in place. Nothing on the screen has changed yet.',
    sections: [
      {
        title: 'Added',
        items: [
          {
            lead: 'Scoring for an acuity assessment.',
            text: "The app can now work out an acuity score from a person's ranges, say whether the ranges were too narrow or too wide when there is enough evidence, and compare two assessments.",
          },
        ],
      },
    ],
  },
  {
    version: '0.1.0',
    date: '2027-01-01',
    summary: "The first version of SPERT® Acuity. It shows the app's name and nothing else yet.",
    sections: [
      {
        title: 'Added',
        items: [
          {
            lead: 'The starting point for SPERT® Acuity.',
            text: 'Every change to the app is now checked automatically before it is released.',
          },
        ],
      },
    ],
  },
];
