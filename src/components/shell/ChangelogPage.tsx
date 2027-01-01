// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { formatDateLong } from '../../lib/formatChangelogDate';
import { CHANGELOG } from './changelogData';
import HeadingRow from './HeadingRow';
import { Marked } from './marks';

export default function ChangelogPage() {
  return (
    <>
      <HeadingRow>Changelog</HeadingRow>
      <div className="changelog">
        <p className="changelog-quiet">Current version: {CHANGELOG[0]?.version}</p>
        {CHANGELOG.map((entry) => (
          <section key={entry.version}>
            <h2>
              v{entry.version} <span className="changelog-quiet">{formatDateLong(entry.date)}</span>
            </h2>
            <p>
              <Marked text={entry.summary} />
            </p>
            {entry.sections.map((section) => (
              <div key={section.title}>
                <h3>{section.title}</h3>
                <ul>
                  {section.items.map((item) => (
                    <li key={item.lead}>
                      <strong>
                        <Marked text={item.lead} />
                      </strong>{' '}
                      <Marked text={item.text} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
