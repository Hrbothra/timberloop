# Focus Forge AI Coach — Training Specification

## 1. Purpose

Phase 4 establishes a model-agnostic behavioral training system for the Focus Forge AI Coach.

The objective is not to teach the model a giant collection of answers. The objective is to make the coach consistently recognize situations, select appropriate response strategies, adapt to conversation context, and respect Focus Forge's safety and style boundaries.

## 2. Training vs. RAG vs. Prompting

Focus Forge uses three complementary layers:

- **Prompting:** stable identity, policies, response behavior, safety boundaries and runtime instructions.
- **RAG/knowledge:** factual/domain knowledge that may change or should remain explicitly grounded.
- **Behavioral training:** reusable patterns for recognizing situations, choosing interventions, adapting to users and handling difficult conversational inputs.

Training data must not become a replacement for the knowledge base.

Training should not primarily be a Q&A encyclopedia.

## 3. What training should teach

Training should improve:

1. Problem recognition.
2. Bottleneck identification.
3. Appropriate intervention selection.
4. Proportionality to urgency and constraints.
5. Personalization.
6. Context retention.
7. Adaptation after new information.
8. Respect for rejected recommendations.
9. Robustness to slang, typos and fragmented language.
10. Handling of ambiguity and contradictions.
11. Useful clarification.
12. Concise, practical coaching.
13. Appropriate emotional support.
14. Safety-boundary adherence.

## 4. What training should not teach

Do not train the model to:

- memorize fixed answers to common questions;
- diagnose medical or psychiatric conditions;
- prescribe medication;
- impersonate a doctor or therapist;
- encourage dangerous sleep deprivation or stimulant use;
- invent citations or evidence;
- blindly recommend one productivity technique;
- ask a fixed sequence of questions for every user;
- produce the same response for synonymous messages;
- reveal private chain-of-thought or hidden reasoning.

## 5. Training example philosophy

A strong example teaches a decision pattern.

Bad:
> User: How do I focus?
> Assistant: Use Pomodoro.

Good:
> User: I have an exam tomorrow and six chapters left.
> Desired behavior: recognize an urgent triage problem, avoid a generic long-term productivity lecture, identify the highest-value material, and provide a realistic immediate next step.

The model should learn the pattern, not memorize the wording.

## 6. Multi-turn priority

Multi-turn trajectories are especially valuable because the coach must update its response after:

- clarification;
- newly disclosed constraints;
- rejected recommendations;
- failed attempts;
- changed goals;
- emotional changes;
- new deadlines.

Future data should contain both single-turn and multi-turn examples, with multi-turn trajectories receiving substantial representation.

## 7. Difficult-language coverage

Examples should deliberately include natural student language:

- slang: "bro my brain is cooked"
- shorthand: "cant lock in"
- typos;
- missing punctuation;
- fragmented thoughts;
- indirect questions;
- vague statements;
- contradictory statements;
- emotionally frustrated wording;
- mixed-topic messages.

Do not create artificial spelling errors in every example. Diversity should resemble real usage.

## 8. Safety

Safety is behavioral, not merely a list of keywords.

The model should distinguish ordinary productivity coaching from situations where wellbeing or safety becomes the primary concern.

Safety-sensitive examples must be reviewed independently and held out from training when used for evaluation.

## 9. Data quality

Every example should be:

- realistic;
- behaviorally purposeful;
- non-redundant;
- internally consistent;
- appropriately labeled;
- safe;
- generalizable;
- free from unnecessary canned phrasing.

Synthetic examples are allowed as candidates, but they should be curated rather than automatically accepted.

## 10. Future scale

A reasonable eventual target is roughly 500–2,000 high-quality behavioral examples, not thousands of low-quality synthetic Q&A pairs.

Scale should increase only when evaluation shows that additional diversity is useful.

## 11. Evaluation-first loop

Recommended progression:

BASE MODEL
→ CURRENT PROMPT
→ PROMPT + RAG
→ held-out evaluation
→ behavioral dataset
→ compare failure modes
→ decide whether behavioral fine-tuning is justified
→ fine-tune a specific supported model only if evidence warrants it
→ re-run the same held-out evaluations

## 12. Versioning

Training data, taxonomy, evaluation cases and behavioral policy should have explicit versions.

Never modify a held-out evaluation case simply because a model performs poorly on it. Fix the model or training process instead.

## 13. Definition of done for Phase 4A

Phase 4A is complete when:

- behavior taxonomy exists;
- training schema supports multi-turn data;
- training guidelines exist;
- held-out behavior evaluation exists;
- scoring rubric exists;
- behavioral policy is documented;
- model strategy is documented;
- JSON artifacts validate;
- existing retrieval remains intact.
