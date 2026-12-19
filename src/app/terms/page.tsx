import type { Metadata } from "next";
import {
  TERMS_EFFECTIVE_DATE,
  TERMS_IS_DRAFT,
  TERMS_SECTIONS,
  TERMS_VERSION,
} from "@/lib/terms-of-service/terms";

export const metadata: Metadata = {
  title: "Terms of Service | Presh Dev",
  robots: TERMS_IS_DRAFT ? { index: false, follow: false } : undefined,
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-28">
      <h1 className="text-3xl font-semibold text-text-primary">Terms of Service</h1>
      <p className="mt-2 text-sm text-text-muted">
        {TERMS_EFFECTIVE_DATE ? `Effective ${TERMS_EFFECTIVE_DATE}` : "Effective date to be confirmed"} · Version{" "}
        {TERMS_VERSION}
      </p>

      {TERMS_IS_DRAFT && (
        <div className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-400">
          Draft for testing. These terms are not final and some sections are still being completed.
        </div>
      )}

      <nav className="mt-8 rounded-2xl border border-border bg-surface p-6">
        <p className="mb-3 text-sm font-semibold text-text-primary">Contents</p>
        <ol className="space-y-1 text-sm">
          {TERMS_SECTIONS.map((s, i) => (
            <li key={s.title}>
              <a href={`#section-${i + 1}`} className="text-text-muted hover:text-accent">
                {i + 1}. {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-10 space-y-10">
        {TERMS_SECTIONS.map((s, i) => (
          <section key={s.title} id={`section-${i + 1}`} className="scroll-mt-28">
            <h2 className="mb-3 text-xl font-semibold text-text-primary">
              {i + 1}. {s.title}
            </h2>
            <div className="space-y-3 text-sm leading-7 text-text-muted">
              {s.body.map((p, j) => (
                <p key={j}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}