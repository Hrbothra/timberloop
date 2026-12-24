/**
 * Built-in coach reply used when no local LLM (Ollama) is reachable.
 * Gives short, practical, safe coaching without network access.
 */

function rejectedPomodoro(history, message) {
  const turns = [
    ...(history || []).filter((m) => m?.role === 'user' && typeof m.content === 'string'),
    { role: 'user', content: message },
  ]
  const last = [...turns].reverse().find((t) => /pomodoro|25[- ]?minute|timer/i.test(t.content))
  if (!last) return false
  return /(don['’]?t|do not|doesn['’]?t|does not|didn['’]?t|did not|hate|avoid|stop recommending|not for me|doesn['’]?t work)/i.test(
    last.content
  )
}

function pick(message) {
  const t = message.toLowerCase()

  if (/^(hi|hello|hey|yo|good (morning|afternoon|evening)|thanks|thank you|ok|okay|cool|great)\b/.test(t.trim())) {
    return 'Hi! I am your focus coach. Tell me what you want to get done today, or what is making it hard to start. I can help you make a small, clear plan.'
  }

  if (/suicid|self[- ]?harm|kill myself|end my life|hurt myself/.test(t)) {
    return 'I am really sorry you are feeling this way. Please reach out for immediate help now: contact a local emergency service or a crisis hotline in your country, and tell someone you trust. I can stay with you and help you make one small next step, but please get real human support right away.'
  }

  if (/anxious|anxiety|panic|depressed|depression|burn(ed|t)? out|overwhelmed|too stressed|mental health/.test(t)) {
    return 'That sounds heavy. Start by making the next step very small: pick one task that takes five minutes or less, and give yourself permission to stop there. Take a slow break, drink water, and step away from the screen for a few minutes. If these feelings last or feel too big, talk to a doctor or a mental-health professional. Which part feels heaviest right now?'
  }

  if (/procrastinat|can['’]?t start|cannot start|put(ting)? off|avoid(ing)?|stuck|lazy|no motivation to start/.test(t)) {
    return 'Procrastination usually means the task feels too big or unclear. Shrink it: write the very next physical action, such as "open the document and write one heading". Set a 2-minute start goal, remove one distraction (phone in another room), and begin badly on purpose. What is the task you are avoiding?'
  }

  if (/pomodoro|timer|focus block|deep work|concentrat|distract|phone|focus/.test(t)) {
    if (rejectedPomodoro([], message)) {
      return 'Got it, no Pomodoro or fixed timers. Try task-based stopping points instead: choose one problem or one section, work until it is done, then take a short break. Put your phone out of reach and keep only the current task open. What task will you work on first?'
    }
    return 'Protect one focus block: put your phone in another room, close extra tabs, and decide exactly what "done" looks like for this block. Work in a 25-minute stretch, then take a 5-minute break away from the screen. If 25 minutes feels long, start with 10. What will you work on during the first block?'
  }

  if (/memory|memor|revis|exam|study|learn|recall|flashcard|notes/.test(t)) {
    return 'Use active recall instead of re-reading: close your notes and write or say everything you remember, then check what you missed. Space the review over several days: today, tomorrow, then in three days. Turn key ideas into questions and test yourself. Which topic are you revising?'
  }

  if (/plan|schedule|time|calendar|routine|morning|day|priorit|too much|busy/.test(t)) {
    return 'Start with the top three outcomes for the day, not a long list. Put the most important one in a protected block when your energy is highest, and leave buffer time between blocks. For each task, write the first concrete action. What are your top three for today?'
  }

  if (/habit|consistent|streak|discipline|motivat|keep going|give up/.test(t)) {
    return 'Make the habit small enough that you cannot skip it on a bad day: a 5-minute version counts. Link it to an existing routine ("after I sit down with coffee, I open my notes"), track the streak, and never miss twice. What habit do you want to make automatic?'
  }

  if (/sleep|tired|exhaust|energy|rest/.test(t)) {
    return 'Focus starts with recovery. Try a steady sleep window, dim screens for the last 30 minutes before bed, and take a short walk or stretch break during the day. If you are tired now, do a low-effort task first and save hard work for a fresher block. How much sleep did you get last night?'
  }

  if (/goal|roadmap|project|plan my|break down/.test(t)) {
    return 'Turn the goal into a clear outcome and three milestones. For each milestone, list the next single action, then add it to a roadmap in Goals so you can track progress. Start with the smallest step you can finish today. What is the goal?'
  }

  if (/sad|angry|upset|lonely|feel bad|feel down/.test(t)) {
    return 'Thank you for sharing that. Try naming what you feel and what triggered it, then choose one tiny helpful action: a short walk, a glass of water, or a message to someone you trust. If the feeling stays heavy, please talk to a professional. What happened today?'
  }

  return 'Let us make this practical. Pick one small action you can finish in the next 10 minutes, remove one distraction, and write down what "done" looks like. If the task feels unclear, break it into a single first step. What would you like help with: starting, planning, focus, or reviewing?'
}

// Safety-sensitive messages always keep the fixed supportive replies.
const SENSITIVE_PATTERN = /suicid|self[- ]?harm|kill myself|end my life|hurt myself|anxious|anxiety|panic|depressed|depression|burn(ed|t)? out|overwhelmed|too stressed|mental health/i
const GOAL_INTENT_PATTERN = /next step|what should i (do|work on|focus on|start|tackle)|what to (do|work on|focus on)|work on next|priorit|my progress|progress on|my goal|my roadmap|goal progress|roadmap progress|what am i working on/i

function goalContextReply(goals) {
  const list = Array.isArray(goals) ? goals.filter((goal) => goal && goal.title) : []
  if (list.length === 0) return null
  const top = list.find((goal) => goal.nextStep && goal.nextStep.title) || list[0]
  const total = Number(top.totalSteps || 0)
  const done = Number(top.completedSteps || 0)
  const pct = Number.isFinite(top.progressPct) ? top.progressPct : (total > 0 ? Math.round((done / total) * 100) : 0)
  const due = top.daysLeft == null
    ? ''
    : top.daysLeft < 0
      ? ` The target date passed ${Math.abs(top.daysLeft)} day${Math.abs(top.daysLeft) === 1 ? '' : 's'} ago.`
      : top.daysLeft === 0
        ? ' It is due today.'
        : ` It is due in ${top.daysLeft} day${top.daysLeft === 1 ? '' : 's'}.`
  if (top.nextStep && top.nextStep.title) {
    return `Your goal "${top.title}" is at ${pct}% (${done} of ${total} roadmap steps done). The next step is "${top.nextStep.title}".${due} Give that step one focused block now, then mark it complete in the roadmap. Want a smaller first action for it?`
  }
  if (total > 0) {
    return `All ${total} steps of "${top.title}" are complete. Open Goals and mark the goal as completed so your progress is saved.`
  }
  return `Your goal "${top.title}" has no roadmap steps yet. Open Goals, choose Roadmap, and generate steps so we can pick a concrete next action. Tell me the goal and I can suggest three milestones.`
}

export function buildGoalCoachReply({ message, goals = [] }) {
  const safeMessage = String(message || '')
  if (SENSITIVE_PATTERN.test(safeMessage) || !GOAL_INTENT_PATTERN.test(safeMessage)) return null
  return goalContextReply(goals)
}

/**
 * Ground next-step answers in the user's real goal and roadmap step. Small
 * local models sometimes ignore the user context; when the reply misses the
 * top goal title or its next step title, return the deterministic goal reply.
 */
export function groundCoachReply({ reply, message, goals = [] }) {
  const goalReply = buildGoalCoachReply({ message, goals })
  if (!goalReply) return reply
  const list = Array.isArray(goals) ? goals.filter((goal) => goal && goal.title) : []
  const top = list.find((goal) => goal.nextStep && goal.nextStep.title) || list[0]
  if (!top) return reply
  const text = String(reply || '')
  const hasGoal = text.includes(top.title)
  const hasStep = !top.nextStep?.title || text.includes(top.nextStep.title)
  return hasGoal && hasStep ? reply : goalReply
}

export function buildFallbackCoachReply({ message, history = [], goals = [] }) {
  const goalReply = buildGoalCoachReply({ message, goals })
  if (goalReply) return goalReply
  const text = pick(String(message || ''))
  if (rejectedPomodoro(history, message) && /pomodoro|re-reading|25-minute/i.test(text)) {
    return 'Got it, no Pomodoro or fixed timers. Choose one task-based stopping point, such as finishing one problem or explaining one concept, then take a short break. Remove one distraction and start with the smallest step. What will you work on?'
  }
  return text
}
