// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { CHANGELOG } from './changelogData';
import { copyrightYear } from './copyrightYear';
import HeadingRow from './HeadingRow';
import { R, TM } from './marks';
import NewTab from './NewTab';
import { LICENSE_URL, REPO_URL } from './repository';

function Title() {
  return (
    <>
      SPERT
      <R /> Acuity
    </>
  );
}

/**
 * The suite's About page: its sections in the contract's order, this app's own words in the first six, and in the
 * last the five paragraphs every app carries. The stylesheet draws all of it. A sentence about where answers go is
 * added here only in the release that makes it true.
 */
export default function AboutPage({ onOpenChangelog }: { onOpenChangelog: () => void }) {
  return (
    <>
      <HeadingRow>
        About <Title />
      </HeadingRow>
      <div className="sf-about" data-sf="about">
        <section>
          <h2>
            What is <Title />?
          </h2>
          <p>
            <Title /> lets you see how well you judge uncertainty, and then helps you get better at it. You answer
            questions with a range instead of a single number, and say how sure you are. The app then compares your
            ranges with the true values.
          </p>
          <p>
            Estimates are made with ranges every day, and most people's ranges are too narrow. Seeing that in your own
            answers is the first step to giving ranges other people can rely on.
          </p>
          <p>
            <Title /> is part of the SPERT
            <R /> Suite of project management tools.
          </p>
        </section>

        <section>
          <h2>How it works</h2>
          <ol>
            <li>Take the Baseline: 20 questions, each answered with a range you are 80% sure holds the true value.</li>
            <li>See your acuity score, and where each true value fell.</li>
            <li>Work through Awareness, using your own answers.</li>
            <li>Wait a week or more, then take Mastery: 20 new questions.</li>
            <li>Compare the two.</li>
          </ol>
        </section>

        <section>
          <h2>What "80% sure" means</h2>
          <p>
            If you are 80% sure of each range, then about 16 of your 20 ranges should hold the true value. If far fewer
            do, your ranges were too narrow. If all 20 do, they were probably too wide. The aim is ranges that are right
            as often as you say they are.
          </p>
          <p>
            Twenty questions is a small sample, so chance plays a part. When 20 answers can't settle it, the app says
            so.
          </p>
        </section>

        <section>
          <h2>Guides</h2>
          <p>
            <Title /> has no downloadable guide.
          </p>
        </section>

        <section>
          <h2>Your data and storage</h2>
          <p>
            <Title /> keeps your answers in this browser, on this device, and sends them to no server. To show you
            questions and their true values, it asks a server for them by number. Your ranges are never part of that
            request.
          </p>
          <p>
            Clearing this site's data deletes your answers. Save your code when the app offers it: the code holds your
            answers, and brings them back in this browser or another one.
          </p>
        </section>

        <section className="sf-about-legal" data-sf="about-legal">
          <h2>Version and license</h2>
          <p>
            Version {CHANGELOG[0]?.version} ·{' '}
            <button type="button" onClick={onOpenChangelog} className="sf-link">
              What's new
            </button>
          </p>
          <p>
            Created by William W. Davis, MSPM, PMP · <NewTab href={REPO_URL}>Source code on GitHub</NewTab>
          </p>
          <p>
            © {copyrightYear()} William W. Davis, MSPM, PMP. <Title /> is free software: you may use, change and share
            it under the GNU General Public License, version 3, with the additional terms its{' '}
            <NewTab href={LICENSE_URL}>LICENSE</NewTab> adds under Section 7 of that license: attribution and legal
            notices, trademarks, the marking of modified versions, endorsement, and indemnification.
          </p>
          <p>
            SPERT
            <R />, Statistical PERT
            <R /> and Estimation Made Easy
            <R /> are registered trademarks of famousdavis, LLC. GanttApp
            <TM /> and MyScrumBudget
            <TM /> are trademarks of famousdavis, LLC.
          </p>
          <p>
            THERE IS NO WARRANTY FOR THE PROGRAM, TO THE EXTENT PERMITTED BY APPLICABLE LAW. EXCEPT WHEN OTHERWISE STATED
            IN WRITING THE COPYRIGHT HOLDERS AND/OR OTHER PARTIES PROVIDE THE PROGRAM "AS IS" WITHOUT WARRANTY OF ANY
            KIND, EITHER EXPRESSED OR IMPLIED, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY
            AND FITNESS FOR A PARTICULAR PURPOSE. THE ENTIRE RISK AS TO THE QUALITY AND PERFORMANCE OF THE PROGRAM IS
            WITH YOU. SHOULD THE PROGRAM PROVE DEFECTIVE, YOU ASSUME THE COST OF ALL NECESSARY SERVICING, REPAIR OR
            CORRECTION.
          </p>
        </section>
      </div>
    </>
  );
}
