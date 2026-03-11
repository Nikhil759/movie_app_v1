import './TastePortrait.css'
import { useTasteSummary } from '../hooks/useTasteSummary'

function TastePortrait({ movies, userId, initialSummary }) {
  const { summary, loading } = useTasteSummary({ movies, userId, initialSummary })

  if (!loading && !summary) return null

  // Split into paragraphs so each gets its own <p> tag
  const paragraphs = summary
    ? summary.split(/\n+/).map(p => p.trim()).filter(Boolean)
    : []

  return (
    <section className="taste-portrait" aria-label="Taste Portrait">
      <div className="taste-portrait-inner">
        <div className="taste-portrait-header">
          <span className="taste-eyebrow">Taste Portrait</span>
          {!loading && (
            <span className="taste-badge">AI generated</span>
          )}
        </div>

        <div className="taste-quote-mark" aria-hidden="true">"</div>

        {loading ? (
          <div className="taste-skeleton" aria-label="Generating your taste portrait…">
            <div className="taste-skeleton-line taste-skeleton-line--95" />
            <div className="taste-skeleton-line taste-skeleton-line--80" />
            <div className="taste-skeleton-line taste-skeleton-line--90" />
            <div className="taste-skeleton-line" style={{ height: '10px' }} />
            <div className="taste-skeleton-line taste-skeleton-line--85" />
            <div className="taste-skeleton-line taste-skeleton-line--70" />
            <div className="taste-skeleton-line taste-skeleton-line--75" />
            <div className="taste-skeleton-line" style={{ height: '10px' }} />
            <div className="taste-skeleton-line taste-skeleton-line--90" />
            <div className="taste-skeleton-line taste-skeleton-line--50" />
          </div>
        ) : (
          <div className="taste-body">
            {paragraphs.map((para, i) => (
              <p key={i} className="taste-paragraph">{para}</p>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export default TastePortrait
