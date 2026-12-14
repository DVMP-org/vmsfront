import type { ReactNode } from "react";
import { Eyebrow, MarketingFrame } from "./MarketingFrame";

export type LegalSection = {
  id: string;
  title: string;
  content: ReactNode;
};

export function LegalDocument({
  title,
  introduction,
  sections,
}: {
  title: string;
  introduction: string;
  sections: LegalSection[];
}) {
  return (
    <MarketingFrame>
      <main className="mk-legal">
        <article className="mk-legal-inner">
          <header className="mk-legal-header">
            <Eyebrow>Enfold · Legal</Eyebrow>
            <h1>{title}</h1>
            <p>{introduction}</p>
            <time className="mk-legal-updated" dateTime="2026-12-14">
              Last updated 14 December 2026
            </time>
          </header>
          <div className="mk-legal-sections">
            {sections.map(({ id, title: sectionTitle, content }) => (
              <section id={id} key={id} aria-labelledby={`${id}-heading`}>
                <h2 id={`${id}-heading`}>{sectionTitle}</h2>
                {content}
              </section>
            ))}
          </div>
          <aside className="mk-legal-contact" aria-label="Contact Enfold">
            <h2>Questions or requests?</h2>
            <p>
              Contact the Enfold team at{" "}
              <a href="mailto:support@enfoldapi.to">support@enfoldapi.to</a>.
            </p>
          </aside>
        </article>
      </main>
    </MarketingFrame>
  );
}
