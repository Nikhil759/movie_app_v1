import Anthropic from '@anthropic-ai/sdk'
import { computeInsights } from '../server/lib/computeInsights.js'

const INSIGHTS_SYSTEM = `You write punchy one-liner commentary for movie insight cards. Each card already states a fact — your job is to add personality.

Write ONE sentence per insight (max 12 words). Rules:
- Add wit, a sharp observation, or a playful tease — not a restatement of the fact
- Reference the specific genre, director, or film title where it fits naturally
- Sound like a film-obsessed friend who has studied their watchlist
- Be direct and a little opinionated

Good examples: "Your 10s are basically a crime film hall of fame." / "Nobody told you the 90s ended." / "At this point it's just brand loyalty." / "You clearly know something most people walk past."

Return ONLY a valid JSON array of strings, one per insight, same order as input. No other text.`

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { movies } = req.body ?? {}

  if (!Array.isArray(movies) || movies.length === 0) {
    return res.status(400).json({ error: 'movies array required' })
  }

  const insights = computeInsights(movies)
  if (!insights.length) {
    return res.json({ insights: [] })
  }

  const summaryLines = insights.map((ins, i) =>
    `${i + 1}. [${ins.label}] ${ins.fact} Key films: ${ins.films.slice(0, 2).join(', ')}`
  ).join('\n')

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

  try {
    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 300,
      system: INSIGHTS_SYSTEM,
      messages: [{ role: 'user', content: summaryLines }]
    })

    let commentaries = []
    try {
      commentaries = JSON.parse(message.content[0]?.text ?? '[]')
    } catch {
      commentaries = insights.map(() => '')
    }

    res.json({
      insights: insights.map((ins, i) => ({ ...ins, commentary: commentaries[i] ?? '' }))
    })
  } catch (err) {
    console.error('[api] Insights error:', err.message)
    res.json({ insights: insights.map(ins => ({ ...ins, commentary: '' })) })
  }
}
