import { describe, expect, it } from 'vitest'
import { formatCoachContext } from '../services/coachContext.js'
import { buildFallbackCoachReply, buildGoalCoachReply, groundCoachReply } from '../services/coachFallback.js'

const goals = [
  {
    id: 'g1',
    title: 'Finish Systems Exam',
    priority: 3,
    totalSteps: 4,
    completedSteps: 2,
    progressPct: 50,
    daysLeft: 5,
    nextStep: { id: 'n1', title: 'Review OS scheduling', status: 'not_started' },
  },
  {
    id: 'g2',
    title: 'Read 12 Essays',
    priority: 1,
    totalSteps: 0,
    completedSteps: 0,
    progressPct: 0,
    daysLeft: null,
    nextStep: null,
  },
]

describe('coach goal context formatting', () => {
  it('returns an empty string when the user has no active goals', () => {
    expect(formatCoachContext([])).toBe('')
    expect(formatCoachContext(null)).toBe('')
  })

  it('lists goal progress, due date, and the next step', () => {
    const text = formatCoachContext(goals)
    expect(text).toContain('"Finish Systems Exam"')
    expect(text).toContain('50% complete')
    expect(text).toContain('2 of 4 roadmap steps done')
    expect(text).toContain('due in 5 day(s)')
    expect(text).toContain('Next step: "Review OS scheduling"')
    expect(text).toContain('"Read 12 Essays"')
    expect(text).toContain('no roadmap steps yet')
  })
})

describe('coach fallback with goal context', () => {
  it('names the top goal and its next roadmap step for next-step questions', () => {
    const reply = buildFallbackCoachReply({ message: 'What should I work on next?', goals })
    expect(reply).toContain('Finish Systems Exam')
    expect(reply).toContain('Review OS scheduling')
    expect(reply).toContain('50%')
  })

  it('asks for roadmap steps when the goal has none', () => {
    const reply = buildFallbackCoachReply({ message: 'What is my next step?', goals: [goals[1]] })
    expect(reply).toContain('Read 12 Essays')
    expect(reply).toMatch(/no roadmap steps yet/i)
  })

  it('keeps supportive replies for health-sensitive messages even with goals', () => {
    const reply = buildFallbackCoachReply({ message: 'I feel anxious and overwhelmed about my goal', goals })
    expect(reply).not.toContain('Finish Systems Exam')
    expect(reply).toMatch(/doctor|mental-health/i)
  })

  it('only answers goal questions from goal context', () => {
    expect(buildGoalCoachReply({ message: 'How do I remember more while revising?', goals })).toBeNull()
    expect(buildGoalCoachReply({ message: 'What should I work on next?', goals })).toContain('Finish Systems Exam')
  })

  it('keeps the generic reply when there is no goal context', () => {
    const reply = buildFallbackCoachReply({ message: 'What should I work on next?', goals: [] })
    expect(reply).toMatch(/small action/i)
  })

  it('replaces an ungrounded model next-step reply with the goal reply', () => {
    const reply = groundCoachReply({
      reply: 'Pick your top priority task and start it now.',
      message: 'What should I work on next?',
      goals,
    })
    expect(reply).toContain('Finish Systems Exam')
    expect(reply).toContain('Review OS scheduling')
  })

  it('keeps a model reply that names the goal and next step', () => {
    const good = 'Start the "Review OS scheduling" step for "Finish Systems Exam" now.'
    expect(groundCoachReply({ reply: good, message: 'What should I work on next?', goals })).toBe(good)
  })

  it('leaves non-goal messages unchanged', () => {
    expect(groundCoachReply({ reply: 'Hi there!', message: 'Hello', goals })).toBe('Hi there!')
  })
})
