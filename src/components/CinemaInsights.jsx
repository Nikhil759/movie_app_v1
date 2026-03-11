import './CinemaInsights.css'
import { useCinemaInsights } from '../hooks/useCinemaInsights'

function InsightCard({ insight }) {
  return (
    <div className="insight-card">
      <div className="insight-card-top">
        <span className="insight-emoji" aria-hidden="true">{insight.emoji}</span>
        <span className="insight-label">{insight.label}</span>
      </div>

      <p className="insight-fact">{insight.fact}</p>

      {insight.films?.length > 0 && (
        <div className="insight-films">
          {insight.films.map((film, i) => (
            <span key={i} className="insight-film-pill">{film}</span>
          ))}
        </div>
      )}

      {insight.commentary && (
        <p className="insight-commentary">{insight.commentary}</p>
      )}
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="insight-card insight-card--skeleton">
      <div className="insight-skeleton-top">
        <div className="insight-skel insight-skel--circle" />
        <div className="insight-skel insight-skel--label" />
      </div>
      <div className="insight-skel insight-skel--line insight-skel--90" />
      <div className="insight-skel insight-skel--line insight-skel--70" />
      <div className="insight-skel insight-skel--pills">
        <div className="insight-skel insight-skel--pill" />
        <div className="insight-skel insight-skel--pill insight-skel--pill-sm" />
      </div>
      <div className="insight-skel insight-skel--line insight-skel--55" />
    </div>
  )
}

function CinemaInsights({ movies, userId, initialInsights }) {
  const { insights, loading } = useCinemaInsights({ movies, userId, initialInsights })

  if (!loading && !insights.length) return null

  return (
    <section className="cinema-insights" aria-label="Cinema Insights">
      <div className="cinema-insights-header">
        <span className="cinema-insights-eyebrow">Cinema Insights</span>
        {!loading && (
          <span className="cinema-insights-badge">
            {insights.length} insights · AI-assisted
          </span>
        )}
      </div>

      <p className="swipe-hint">Swipe for more →</p>
      <div className="cinema-insights-grid">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
          : insights.map(ins => <InsightCard key={ins.id} insight={ins} />)
        }
      </div>
    </section>
  )
}

export default CinemaInsights
