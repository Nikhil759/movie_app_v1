import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import Anthropic from '@anthropic-ai/sdk'
import { computeStats } from './lib/computeStats.js'
import { computeInsights } from './lib/computeInsights.js'

const app  = express()
const PORT = process.env.SERVER_PORT || 3001

app.use(cors({ origin: 'http://localhost:5173' }))
app.use(express.json({ limit: '5mb' }))

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const SYSTEM_PROMPT = `You are writing a personal movie taste profile for someone based on their IMDb ratings.

Write exactly 2-3 short paragraphs. Each paragraph should be 2-3 sentences. Follow these rules strictly:

- Use plain, warm, conversational language. No flowery or cryptic phrases.
- Mention at least 4-5 specific movie titles from their top-rated films by name to make it feel personal.
- Each paragraph should make one clear, easy-to-understand point about their taste:
    • Paragraph 1: What genres/themes they love and why (cite specific films as evidence)
    • Paragraph 2: What era or style they gravitate toward (with examples)
    • Paragraph 3: What their highest-rated films reveal about what genuinely moves them
- Write in second person (you/your).
- Be direct and specific. Avoid generic statements like "you appreciate quality cinema" or "you have eclectic taste".
- Do NOT use bullet points, headers, or formatting — plain paragraphs only.
- The result should read like something a knowledgeable friend wrote about you, not a formal review.`

app.post('/api/taste-summary', async (req, res) => {
  const { movies } = req.body ?? {}

  if (!Array.isArray(movies) || movies.length === 0) {
    return res.status(400).json({ error: 'movies array required' })
  }

  const stats = computeStats(movies)
  if (!stats) {
    return res.status(400).json({ error: 'no rated movies found' })
  }

  try {
    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 500,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `Here are the viewer's movie rating statistics and their top-rated films:\n\n${JSON.stringify(stats, null, 2)}`
        }
      ]
    })

    const summary = message.content[0]?.text ?? ''
    res.json({ summary })
  } catch (err) {
    console.error('[server] Anthropic error:', err.message)
    res.status(500).json({ error: 'Failed to generate taste summary' })
  }
})

const INSIGHTS_SYSTEM = `You write punchy one-liner commentary for movie insight cards. Each card already states a fact — your job is to add personality.

Write ONE sentence per insight (max 12 words). Rules:
- Add wit, a sharp observation, or a playful tease — not a restatement of the fact
- Reference the specific genre, director, or film title where it fits naturally
- Sound like a film-obsessed friend who has studied their watchlist
- Be direct and a little opinionated

Good examples: "Your 10s are basically a crime film hall of fame." / "Nobody told you the 90s ended." / "At this point it's just brand loyalty." / "You clearly know something most people walk past."

Return ONLY a valid JSON array of strings, one per insight, same order as input. No other text.`

app.post('/api/insights', async (req, res) => {
  const { movies } = req.body ?? {}

  if (!Array.isArray(movies) || movies.length === 0) {
    return res.status(400).json({ error: 'movies array required' })
  }

  const insights = computeInsights(movies)
  if (!insights.length) {
    return res.json({ insights: [] })
  }

  // Format a readable summary for Claude — one line per card
  const summaryLines = insights.map((ins, i) =>
    `${i + 1}. [${ins.label}] ${ins.fact} Key films: ${ins.films.slice(0, 2).join(', ')}`
  ).join('\n')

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
    console.error('[server] Insights error:', err.message)
    // Return insights without commentary rather than failing entirely
    res.json({ insights: insights.map(ins => ({ ...ins, commentary: '' })) })
  }
})

app.listen(PORT, () =>
  console.log(`[server] API running on http://localhost:${PORT}`)
)
