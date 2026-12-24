/**
 * AI roadmap generator — turns a goal into a phased, dependency-linked roadmap.
 *
 * Primary path: ask the local Ollama model for strict JSON phases.
 * Fallback path: deterministic, category-aware template. The fallback keeps
 * generation instant and useful when the model is offline (and makes tests
 * deterministic). Both paths normalize to the same phase/step shape.
 */
import { queryOne } from '../databaseService.js'
import {
  createRoadmap,
  getRoadmapByGoal,
  deleteRoadmap,
  createNode,
  addDependency,
} from './roadmapService.js'

const MAX_PHASES = 5
const MAX_STEPS = 4
const trim = (v, n) => String(v ?? '').trim().slice(0, n)

const TRACKS = {
  learning: [
    ['Map the fundamentals', 'Build a mental model of the core concepts before practising them.'],
    ['Guided practice', 'Work through small, focused exercises that target one concept at a time.'],
    ['Build a capstone project', 'Apply everything in one real deliverable that proves your skill.'],
    ['Teach, review and sustain', 'Explain what you learned, close gaps and keep a steady practice loop.'],
  ],
  fitness: [
    ['Baseline & setup', 'Measure where you are today and set up a safe, repeatable routine.'],
    ['Build the base', 'Grow consistency with easy sessions that protect recovery.'],
    ['Progressive overload', 'Add distance, load or pace gradually while tracking how you feel.'],
    ['Test and maintain', 'Prove the goal, then lock in a sustainable maintenance plan.'],
  ],
  career: [
    ['Define the target', 'Clarify the role, audience or outcome you are aiming for.'],
    ['Build proof of work', 'Create visible artefacts that demonstrate your ability.'],
    ['Launch & outreach', 'Ship the work and start conversations with the right people.'],
    ['Iterate & level up', 'Review feedback, fix weak spots and set the next milestone.'],
  ],
  creative: [
    ['Choose the craft & tools', 'Pick the medium, gather the tools and define what "done" looks like.'],
    ['Daily craft drills', 'Short, regular reps that sharpen technique without fatigue.'],
    ['Finish a portfolio piece', 'Take one piece all the way to completion and publish it.'],
    ['Share and refine', 'Get feedback, study reactions and plan the next body of work.'],
  ],
  general: [
    ['Clarify the outcome', 'Define success in concrete, measurable terms.'],
    ['Build the habits', 'Set up the small routines that make progress automatic.'],
    ['Do the real work', 'Execute the core blocks of work in focused sessions.'],
    ['Review and sustain', 'Measure progress, adjust the plan and protect the gains.'],
  ],
}

const STEPS = {
  learning: [['List the 5 core topics', 'Write down the concepts that matter most and why.'], ['Collect 2 trusted resources', 'Pick one course or book and one reference.'], ['Ship a tiny demo', 'Use the topic in something small and real.'], ['Schedule weekly review', 'Reserve focused time to revisit weak areas.']],
  fitness: [['Record a baseline', 'Log current time, distance or reps.'], ['Plan 3 easy sessions per week', 'Keep sessions short enough to recover from.'], ['Track sleep and soreness', 'Note recovery signals after each session.'], ['Book a test day', 'Choose a date to measure progress.'], ['Add one progression rule', 'Increase only one variable at a time.']],
  career: [['Research 5 target roles', 'Note the skills they consistently ask for.'], ['Draft your positioning', 'Write a one-line statement of the value you bring.'], ['Collect 3 proof pieces', 'Projects, case studies or results you can show.'], ['Ask 3 people for feedback', 'Get specific notes before going public.'], ['Set a weekly outreach target', 'Make launch a habit rather than an event.']],
  creative: [['Create a tiny first piece', 'Finish something imperfect in one sitting.'], ['Study 3 artists you admire', 'Note one technique from each to try.'], ['Set a weekly finish line', 'Define what you will complete each week.'], ['Publish one piece', 'Share it where real feedback can reach you.']],
  general: [['Write a one-sentence definition of done', 'Make it specific enough to judge objectively.'], ['Break the goal into weekly targets', 'Small milestones keep momentum visible.'], ['Book focus blocks in your calendar', 'Protect 3–5 sessions per week.'], ['Set a weekly check-in', 'Review progress and adjust the next week.'], ['Define your first action', 'Start the smallest useful step today.']],
}

function inferTrack(goal) {
  const text = `${goal.title || ''} ${goal.category || ''} ${goal.description || ''}`.toLowerCase()
  if (/learn|study|course|exam|master|language|coding|code|program|react|math|skill|certif|degree/.test(text)) return 'learning'
  if (/run|fitness|health|gym|weight|yoga|marathon|5k|10k|sleep|diet|strength|cycle|swim/.test(text)) return 'fitness'
  if (/career|job|interview|portfolio|business|launch|startup|freelance|product|website|client|brand|market/.test(text)) return 'career'
  if (/read|book|write|draw|paint|music|guitar|piano|art|creative|design|photo|film/.test(text)) return 'creative'
  return 'general'
}

/** Deterministic fallback roadmap derived from the goal's track and title. */
export function buildTemplateRoadmap(goal) {
  const track = inferTrack(goal || {})
  const title = trim(goal?.title || 'your goal', 80)
  const phaseDefs = TRACKS[track]
  const stepDefs = STEPS[track]
  const stepCount = Math.min(3, stepDefs.length)
  const stepTitles = stepDefs.slice(0, stepCount)
  return phaseDefs.map(([phaseTitle, phaseDesc], p) => ({
    title: trim(phaseTitle, 120),
    description: trim(`For "${title}": ${phaseDesc}`, 500),
    effort: 60,
    steps: stepTitles.map(([stepTitle, stepDesc], s) => ({
      title: trim(`${phaseTitle}: ${stepTitle}`, 120),
      description: trim(stepDesc, 500),
      effort: [25, 50, 45, 90][(p + s) % 4],
    })),
  }))
}

/** Extract and validate a JSON roadmap from raw model output. */
export function parseAiRoadmap(text) {
  if (typeof text !== 'string' || !text.trim()) return null
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  let raw
  try {
    raw = JSON.parse(cleaned.slice(start, end + 1))
  } catch {
    return null
  }
  if (!raw || !Array.isArray(raw.phases)) return null
  const phases = []
  for (const p of raw.phases.slice(0, MAX_PHASES)) {
    const title = trim(p?.title, 120)
    if (!title) continue
    const steps = []
    for (const s of (Array.isArray(p?.steps) ? p.steps : []).slice(0, MAX_STEPS)) {
      const stepTitle = trim(s?.title, 120)
      if (!stepTitle) continue
      const effort = Number(s?.effort_minutes ?? s?.effort)
      steps.push({
        title: stepTitle,
        description: trim(s?.description, 500),
        effort: Number.isFinite(effort) ? Math.max(5, Math.min(240, Math.round(effort))) : 45,
      })
    }
    const pEffort = Number(p?.effort_minutes ?? p?.effort)
    phases.push({
      title,
      description: trim(p?.description, 500),
      effort: Number.isFinite(pEffort) ? Math.max(5, Math.min(10080, Math.round(pEffort))) : 60,
      steps,
    })
  }
  return phases.length >= 2 ? phases : null
}

// Roadmap design rules distilled from goal-planning practice:
// work backwards from the outcome, make each phase a verifiable milestone,
// order phases so each unlocks the next, keep steps small, and estimate effort.
const ROADMAP_SYSTEM_PROMPT = `You are a senior goal planner. Build one practical roadmap as JSON.

How good roadmaps are built:
1. Start from the finished outcome. A phase is a milestone you can prove you reached.
2. Order phases so each one unlocks the next (foundation, practice, proof, sustain).
3. Turn each phase into 2-3 concrete actions. Each action should fit 1-2 focus sessions.
4. Make every title and description specific to the goal. No filler.
5. Use realistic effort_minutes: phase 60-600, step 15-120.
6. Always write 3 or 4 phases, with 2 or 3 steps in each phase.

Example for "Learn to cook 5 weeknight meals":
{"phases":[{"title":"Kitchen basics","description":"Set up tools and learn safe knife skills","effort_minutes":120,"steps":[{"title":"Pick 5 recipes","description":"Choose simple dishes you want to cook","effort_minutes":30},{"title":"Practice knife cuts","description":"Hold the knife correctly and cut onions and carrots","effort_minutes":45}]},{"title":"Cook with guidance","description":"Cook each recipe once while following every step","effort_minutes":180,"steps":[{"title":"Cook meals 1 and 2","description":"Follow the recipes and note what was hard","effort_minutes":60},{"title":"Cook meals 3 and 4","description":"Repeat with less looking at the recipe","effort_minutes":60}]},{"title":"Cook without notes","description":"Prepare all 5 meals from memory for friends","effort_minutes":180,"steps":[{"title":"Plan and shop","description":"Buy all ingredients for the five meals","effort_minutes":45},{"title":"Cook the full menu","description":"Serve all five dishes and collect feedback","effort_minutes":120}]}]}

Reply with ONLY one JSON object in this exact shape: {"phases":[{"title":"...","description":"...","effort_minutes":90,"steps":[{"title":"...","description":"...","effort_minutes":30}]}]}`

const TRACK_GUIDANCE = {
  learning: 'Learning goal: map the fundamentals, guided practice, a small proof project, then review and sustain.',
  fitness: 'Fitness goal: baseline, build a safe base, progressive overload, then test and maintain.',
  career: 'Career goal: define the target, build proof of work, launch and outreach, then iterate.',
  creative: 'Creative goal: choose craft and tools, daily drills, finish a portfolio piece, then share and refine.',
  general: 'General goal: clarify the outcome, build habits, do the real work, then review and sustain.',
}

async function requestAiPhases(goal) {
  if (process.env.FF_ROADMAP_AI === 'off') return null
  const baseUrl = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '')
  const model = process.env.FF_ROADMAP_MODEL || process.env.OLLAMA_MODEL || 'lfm3-vl:latest'
  const timeoutMs = Number(process.env.FF_ROADMAP_AI_TIMEOUT_MS) || 30000
  const track = inferTrack(goal)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        // The local model thinks out loud by default. Disable that so it
        // spends its time on the JSON answer instead of hidden reasoning.
        think: false,
        format: 'json',
        // Give the reply enough room to finish: 8K context and no output cap
        // (num_predict: -1 generates until the JSON object is complete).
        options: { temperature: 0.2, top_p: 0.9, num_ctx: 8192, num_predict: -1 },
        messages: [
          {
            role: 'system',
            content: `${ROADMAP_SYSTEM_PROMPT}\n\nGoal type guidance: ${TRACK_GUIDANCE[track]}`,
          },
          {
            role: 'user',
            content: JSON.stringify({
              goal: goal.title,
              details: goal.description || '',
              category: goal.category || track,
              targetDate: goal.target_date || null,
              priority: goal.priority,
            }),
          },
        ],
      }),
    })
    if (!res.ok) return null
    const data = await res.json()
    return parseAiRoadmap(data?.message?.content)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Generate (or return/generate over) a goal's roadmap.
 * Returns the roadmap bundle with `source` = 'ai' | 'template' | 'existing'.
 * Concurrent calls for the same goal share one in-flight generation so two
 * double-clicks never create duplicate nodes or hit the unique-index error.
 */
export function generateRoadmapForGoal(userId, goalId, opts = {}) {
  const key = `${userId}:${goalId}`
  if (inFlight.has(key)) return inFlight.get(key)
  const task = runGeneration(userId, goalId, opts).finally(() => {
    if (inFlight.get(key) === task) inFlight.delete(key)
  })
  inFlight.set(key, task)
  return task
}

const inFlight = new Map()

async function runGeneration(userId, goalId, { replace = false, useAi = true } = {}) {
  const goal = await queryOne('SELECT * FROM goals WHERE id = $1 AND user_id = $2', [goalId, userId])
  if (!goal) return null

  let roadmap = await queryOne('SELECT * FROM roadmaps WHERE goal_id = $1', [goalId])
  let created = false
  if (roadmap) {
    const countRow = await queryOne('SELECT COUNT(*) AS c FROM roadmap_nodes WHERE roadmap_id = $1', [roadmap.id])
    if ((countRow?.c || 0) > 0) {
      if (!replace) return { ...(await getRoadmapByGoal(userId, goalId)), source: 'existing' }
      await deleteRoadmap(userId, roadmap.id)
      roadmap = null
    }
  }

  const aiPhases = useAi ? await requestAiPhases(goal) : null
  const phases = aiPhases || buildTemplateRoadmap(goal)
  const source = aiPhases ? 'ai' : 'template'

  if (!roadmap) {
    roadmap = await createRoadmap(userId, goalId)
    if (!roadmap) return null
    created = true
  }

  try {
    let order = 0
    let prevStepId = null
    for (const phase of phases) {
      const phaseNode = await createNode(userId, roadmap.id, {
        title: phase.title,
        description: phase.description || '',
        sort_order: order++,
        estimated_effort_minutes: phase.effort ?? null,
      })
      if (!phaseNode) throw new Error('Could not create phase node')
      for (const step of phase.steps || []) {
        const stepNode = await createNode(userId, roadmap.id, {
          title: step.title,
          description: step.description || '',
          parent_id: phaseNode.id,
          sort_order: order++,
          estimated_effort_minutes: step.effort ?? null,
        })
        if (!stepNode) throw new Error('Could not create step node')
        if (prevStepId) await addDependency(userId, stepNode.id, prevStepId)
        prevStepId = stepNode.id
      }
    }
  } catch (err) {
    // Never leave a half-built roadmap behind: clean up and rethrow.
    try { await deleteRoadmap(userId, roadmap.id) } catch { /* best-effort */ }
    throw err
  }

  return { ...(await getRoadmapByGoal(userId, goalId)), source, phases: phases.length, created }
}
