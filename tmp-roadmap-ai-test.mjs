const goals = [
  { goal: 'Run a 5K in 8 weeks', details: 'From couch to 5K, 3 runs per week', category: 'fitness' },
  { goal: 'Profession Videographer', details: 'Become a professional videographer in 6 months', category: 'career' },
  { goal: 'Learn conversational Spanish', details: 'B1 level in 6 months, 30 min a day', category: 'learning' },
]

const schema = {
  type: 'object',
  properties: {
    phases: {
      type: 'array',
      minItems: 3,
      maxItems: 4,
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          effort_minutes: { type: 'integer' },
          steps: {
            type: 'array',
            minItems: 2,
            maxItems: 3,
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                description: { type: 'string' },
                effort_minutes: { type: 'integer' },
              },
              required: ['title', 'description', 'effort_minutes'],
            },
          },
        },
        required: ['title', 'description', 'effort_minutes', 'steps'],
      },
    },
  },
  required: ['phases'],
}

const system = `You are a senior goal planner. Build one practical roadmap as JSON.

How good roadmaps are built:
1. Start from the finished outcome. A phase is a milestone you can prove you reached.
2. Order phases so each one unlocks the next (foundation, practice, proof, sustain).
3. Turn each phase into 2-3 concrete actions. Each action should fit 1-2 focus sessions.
4. Make every title and description specific to the goal. No filler.
5. Use realistic effort_minutes: phase 60-600, step 15-120.

Example shape for "Learn to cook 5 weeknight meals":
{"phases":[{"title":"Kitchen basics","description":"Set up tools and learn safe knife skills","effort_minutes":120,"steps":[{"title":"Pick 5 recipes","description":"Choose simple dishes you want to cook","effort_minutes":30},{"title":"Practice knife cuts","description":"Hold the knife correctly and cut onions and carrots","effort_minutes":45}]},{"title":"Cook with guidance","description":"Cook each recipe once while following every step","effort_minutes":180,"steps":[{"title":"Cook meal 1 and 2","description":"Follow the recipes and note what was hard","effort_minutes":60},{"title":"Cook meal 3 and 4","description":"Repeat with less looking at the recipe","effort_minutes":60}]},{"title":"Cook without notes","description":"Prepare all 5 meals from memory for friends","effort_minutes":180,"steps":[{"title":"Plan and shop","description":"Buy all ingredients for the five meals","effort_minutes":45},{"title":"Cook the full menu","description":"Serve all five dishes and collect feedback","effort_minutes":120}]}]}

Always write at least 3 phases and 2 steps per phase. Reply with ONLY the JSON object.`

for (const g of goals) {
  const t0 = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 45000)
  try {
    const res = await fetch('http://127.0.0.1:11434/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: 'lfm3-vl:latest',
        stream: false,
        think: false,
        format: 'json',
        options: { temperature: 0.2, num_predict: 800, top_p: 0.9 },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: `Goal: ${g.goal}\nDetails: ${g.details}\nType: ${g.category}` },
        ],
      }),
    })
    clearTimeout(timer)
    const data = await res.json()
    const text = data?.message?.content || ''
    let parsed = null
    let err = null
    try { parsed = JSON.parse(text) } catch (e) { err = e.message }
    const phases = parsed?.phases || []
    console.log('\n===', g.goal, '| ms', Date.now() - t0, '| done', data.done_reason, '| eval', data.eval_count, '| json_ok', !err, err || '', '| phases', phases.length)
    if (phases.length) {
      for (const p of phases) {
        console.log(' -', p.title, '|', p.effort_minutes, 'min')
        for (const s of (p.steps || [])) console.log('    *', s.title, '|', s.effort_minutes, 'min')
      }
    } else {
      console.log('RAW:', text.slice(0, 400))
    }
  } catch (e) {
    clearTimeout(timer)
    console.log(g.goal, 'FAILED', Date.now() - t0, e.name, e.message)
  }
}
