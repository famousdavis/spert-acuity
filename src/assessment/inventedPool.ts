// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Scale } from '../scoring/ranges';
import { checkIds, type Pool, type PoolQuestion, type QuestionSource, type TrueValue } from './questions';

/**
 * Made-up questions for building and testing the app. Every place, person and number here is invented, and none of it
 * comes from the questions a person will be asked.
 */
type Unit = Pick<PoolQuestion, 'unitBeside' | 'unitAfter' | 'separators' | 'aboveZero' | 'belowZero'>;

const unit = (words: string): Unit => ({
  unitBeside: words,
  unitAfter: words,
  separators: true,
  aboveZero: true,
  belowZero: false,
});
const YEAR: Unit = { ...unit('year'), unitAfter: '', separators: false };
const AGE = unit('years of age');
const FEET = unit('feet');
const MILES = unit('miles');
const SPEED = unit('miles per hour');
const PEOPLE = unit('million people');
/** None at all is a share too. */
const PERCENT: Unit = { ...unit('percent'), aboveZero: false };
const DOLLARS = unit('US dollars');
const DEGREES: Unit = { ...unit('degrees Fahrenheit'), aboveZero: false, belowZero: true };
const METERS = unit('meters');
const POINTS = unit('points');
const ACRES = unit('thousand acres');
const DAYS = unit('Earth days');

/** The words and the true value. */
type Invented = [words: string, trueValue: number];
type List = [unit: Unit, scale: Scale, spanLowest: number, spanHighest: number, a: Invented, b: Invented];

const LISTS: List[] = [
  [YEAR, 'linear', 1500, 2000,
    ['In what year was the town of Quibblewick founded?', 1742],
    ['In what year was the town of Upper Snoddle founded?', 1816]],
  [YEAR, 'linear', 1800, 2020,
    ['In what year did the Great Marzipan Bridge open?', 1887],
    ['In what year did the Wobbleton Tunnel open?', 1931]],
  [YEAR, 'linear', 1700, 2000,
    ['In what year did Professor Plumwhistle patent the steam-powered teapot?', 1863],
    ['In what year did Dame Ottoline Fizzgrove patent the folding piano?', 1909]],
  [AGE, 'linear', 15, 110,
    ['How old was Queen Marmalade the Third of Flimsia when she was crowned?', 34],
    ['How old was King Bartleby the Brief of Flimsia when he was crowned?', 61]],
  [AGE, 'linear', 15, 110,
    ['How old was the poet Lysander Crumpet when he died?', 78],
    ['How old was the painter Henrietta Blotwell when she died?', 52]],
  [FEET, 'ratio', 100, 30000,
    ['How high above sea level is the top of Mount Bumblethorpe?', 8420],
    ['How high above sea level is the top of Mount Crinkle?', 13265]],
  [FEET, 'ratio', 50, 3000,
    ['How tall is the Pemberquill Tower, from the ground to its tip?', 612],
    ['How tall is the Gloop Street Tower, from the ground to its tip?', 1184]],
  [MILES, 'ratio', 10, 5000,
    ['How long is the River Snorkle, from its source to the sea?', 347],
    ['How long is the River Dawdle, from its source to the sea?', 1290]],
  [MILES, 'ratio', 10, 12000,
    ['How far is it in a straight line from Quibblewick to Port Trifle?', 2215],
    ['How far is it in a straight line from Quibblewick to Lower Snoddle?', 86]],
  [SPEED, 'ratio', 1, 400,
    ['How fast can a full-grown Flimsian marsh ostrich run?', 41.5],
    ['How fast can a full-grown crested wobblehog run?', 17.2]],
  [SPEED, 'ratio', 20, 500,
    ['What was the top speed of the 1934 Zephyrella motor car?', 88],
    ['What was the top speed of the Flimsian Night Express?', 126]],
  [PEOPLE, 'ratio', 0.1, 1500,
    ['How many people lived in the Republic of Flimsia at its last census?', 12.6],
    ['How many people lived in the Kingdom of Ostravonia at its last census?', 58.3]],
  [PEOPLE, 'ratio', 0.01, 40,
    ['How many people lived in the city of Port Trifle at its last census?', 2.45],
    ['How many people lived in the city of Grand Wobbleton at its last census?', 0.731]],
  [PERCENT, 'linear', 0, 100,
    ['What share of households in Flimsia owned an accordion at the last survey?', 23],
    ['What share of households in Ostravonia owned an accordion at the last survey?', 64]],
  [PERCENT, 'linear', 0, 100,
    ['What share of the land in Flimsia is covered by gooseberry bushes?', 7.4],
    ['What share of the land in Ostravonia is covered by gooseberry bushes?', 38]],
  [DOLLARS, 'ratio', 1, 100000,
    ['What did the first Zephyrella motor car cost when it went on sale?', 1450],
    ['What did the first steam-powered teapot cost when it went on sale?', 19.75]],
  [DOLLARS, 'ratio', 1000, 500000,
    ['What is the yearly salary of the Mayor of Quibblewick?', 48300],
    ['What is the yearly salary of the Mayor of Grand Wobbleton?', 137500]],
  [DEGREES, 'linear', -120, 60,
    ['What is the lowest temperature ever recorded at the Frostnibble weather station?', -47],
    ['What is the lowest temperature ever recorded at the Port Trifle weather station?', 11.5]],
  [DEGREES, 'linear', -60, 120,
    ['What is the average January temperature in Upper Snoddle?', -8],
    ['What is the average January temperature in Port Trifle?', 54]],
  [METERS, 'ratio', 0.5, 120,
    ['How far was the winning throw in the javelin at the 1988 Flimsian Games?', 71.28],
    ['How far was the winning throw in the teapot toss at the 1988 Flimsian Games?', 24.6]],
  [POINTS, 'ratio', 1, 200,
    ['How many points did the Quibblewick Herons score in the 1997 Marzipan Bowl?', 31],
    ['How many points did the Port Trifle Otters score in the 2004 Marzipan Bowl?', 17]],
  [ACRES, 'ratio', 0.1, 15000,
    ['How large is Bumblethorpe National Park?', 318],
    ['How large is the Great Dawdle Marsh National Park?', 1740]],
  [DAYS, 'ratio', 0.1, 100000,
    ['How long does the planet Zorblax take to go once around its star?', 512],
    ['How long does the planet Little Zorblax take to go once around its star?', 73.4]],
  [MILES, 'ratio', 10, 500000,
    ['What is the distance through the middle of the planet Zorblax?', 9120],
    ['What is the distance through the middle of the planet Little Zorblax?', 2380]],
];

const questions: PoolQuestion[] = [];
const values = new Map<string, TrueValue>();
LISTS.forEach(([look, scale, spanLowest, spanHighest, ...pair], i) => {
  const list = `t${String(i + 1).padStart(2, '0')}`;
  pair.forEach(([words, trueValue], n) => {
    const id = list + 'ab'[n];
    questions.push({ id, version: 1, list, words, ...look });
    values.set(id, { id, trueValue, scale, spanLowest, spanHighest });
  });
});

/** Answers both calls from inside the app, in the shape in which a server would. */
export const inventedSource: QuestionSource = {
  invented: true,
  questions: async (): Promise<Pool> => ({ name: 'invented1', questions }),
  trueValues: async (ids) => {
    checkIds(ids, values);
    return ids.map((id) => values.get(id)!);
  },
};
