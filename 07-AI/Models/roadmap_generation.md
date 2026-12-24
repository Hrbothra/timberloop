# AI Roadmap Generation — Playbook

This file records the roadmap design rules the local AI is prompted with. The
rules come from goal-planning guides and the Ollama structured-output docs.

## What a good roadmap contains

1. **Start from the outcome.** Work backwards from "done" to today. Each phase
   is a milestone you can prove you reached, not a list of activities.
   Source: https://www.roadmap-creator.com/blog/milestone-examples
2. **Order phases so each unlocks the next.** Typical sequence: foundation,
   guided practice, proof / real deliverable, then review and sustain.
3. **Keep steps small and concrete.** Each step should fit one or two focus
   sessions. Write the real subject: "Record 3 sample clips", not "Do the work".
4. **Add effort estimates.** A phase is 60–600 focus minutes; a step is
   15–120 minutes. The planner needs to know if the plan fits the week.
5. **Name how progress is verified.** Each milestone should have a visible
   result (a file, a recording, a test day, a published page).
   Source: https://kognivu.com/blog/ai-roadmap-generator

## Domain guidance used in the prompt

| Track | Roadmap arc |
| --- | --- |
| Learning | fundamentals → guided practice → proof project → review and sustain |
| Fitness | baseline → build a safe base → progressive overload → test and maintain |
| Career | define target → build proof of work → launch and outreach → iterate |
| Creative | tools and drills → finish a portfolio piece → share and refine |
| General | clarify outcome → build habits → do real work → review and sustain |

## Model call settings

- Local model: `FF_ROADMAP_MODEL` → `OLLAMA_MODEL` → `lfm3-vl:latest`.
- `think: false`: the local reasoning model skips hidden reasoning and answers
  directly. Without this it used its whole token budget on thinking and never
  returned JSON.
- `format: 'json'`: Ollama constrains the reply to valid JSON.
- Temperature `0.2`, `top_p` `0.9`, context `num_ctx: 8192`, and no output
  cap (`num_predict: -1`) so a full roadmap JSON is never cut short.
- Timeout `FF_ROADMAP_AI_TIMEOUT_MS` (default `30000` ms). If the model is slow
  or offline, the built-in planning template is used instead.
- Sources: https://docs.ollama.com/capabilities/structured-outputs and
  https://ollama.com/blog/structured-outputs

## Training examples

`07-AI/AI-Training/roadmap_examples.jsonl` holds worked roadmaps for several
goal types (fitness, learning, career, creative, general). They match the same
shape the API expects: `{ goal, category, phases[{ title, description,
effort_minutes, steps[...] }] }`.

Use them for:

- prompt evaluation (does the model match the structure and specificity?);
- few-shot examples for another domain;
- a future supervised fine-tune after the training decision gate is met
  (see `07-AI/Models/training_decision_gate.md`).
