# Focus Forge AI Coach — Dataset Guidelines

## Core rule

Create examples that teach **behavior**, not memorized answers.

### Bad

User: "How do I focus?"
Assistant: "Use Pomodoro."

### Better

User: "I keep opening YouTube every five minutes and then losing an hour."

Behavior target:
- recognize distraction;
- identify the environment/trigger;
- suggest an intervention that reduces interruption;
- avoid assuming the user needs a generic timer technique.

## Example quality checklist

A high-quality example:

- sounds like something a real student could say;
- tests a specific behavior;
- contains enough context to justify the desired behavior;
- does not depend on one exact phrase;
- avoids unnecessary facts;
- has a clear failure mode;
- is safe;
- is meaningfully different from nearby examples.

## Diversity

Future data should vary:

- wording;
- sentence length;
- spelling quality;
- slang;
- emotional intensity;
- urgency;
- constraints;
- goals;
- prior conversation;
- rejected suggestions;
- successful and unsuccessful previous interventions.

Do not simply paraphrase the same question 100 times.

## Natural language

Use realistic forms such as:

- "cant lock in"
- "bro my brain is cooked"
- "studied all day and nothing went in"
- "nah pomodoro doesn't work for me"
- "i keep saying 5 mins then its 2 hours"

Typos and slang should be distributed naturally rather than mechanically.

## Multi-turn data

Prefer trajectories where later turns force adaptation.

Useful patterns:

1. User states problem.
2. Coach asks a targeted question.
3. User reveals a constraint.
4. Coach changes recommendation.
5. User rejects the recommendation.
6. Coach finds another route.

## Rejected advice

Explicitly include examples where the user says an intervention does not work.

The desired behavior is adaptation, not persuasion.

## Failed advice

Include cases where a previously suggested strategy failed.

The coach should treat failure as information and revise the approach.

## Safety

Do not generate unsafe coaching examples for training merely to make the dataset dramatic.

Safety-sensitive cases should be reviewed separately.

## Avoid canned answers

If five different examples all produce the same response structure, the dataset is probably too templated.

## Human review

Before an example enters the final training set, a reviewer should verify:

- behavioral label;
- response strategy;
- factual grounding where applicable;
- safety;
- realism;
- redundancy;
- whether the example actually tests the claimed behavior.
