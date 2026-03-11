import Anthropic from '@anthropic-ai/sdk'
import { computeStats } from '../server/lib/computeStats.js'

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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { movies } = req.body ?? {}

  if (!Array.isArray(movies) || movies.length === 0) {
    return res.status(400).json({ error: 'movies array required' })
  }

  const stats = computeStats(movies)
  if (!stats) {
    return res.status(400).json({ error: 'no rated movies found' })
  }

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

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
    console.error('[api] Anthropic error:', err.message)
    res.status(500).json({ error: 'Failed to generate taste summary' })
  }
}
