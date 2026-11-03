# Training Data Generation Plan v1.0

Phase 4B will generate candidates, not blindly accept synthetic data.

## Pipeline
1. Generate behavior-balanced candidates.
2. Add realistic language variants.
3. Generate multi-turn trajectories.
4. Generate rejected/failed recommendation trajectories.
5. Generate safety cases separately.
6. Deduplicate.
7. Validate schema.
8. Human-review.
9. Move accepted examples into the training split.
10. Keep evaluation data isolated.

## Diversity
Vary wording, length, slang, typos, urgency, constraints, goals, emotional intensity, prior context and failed/rejected interventions.

Do not overuse "bro", artificial typos, or one response template.

## Scale
Begin with roughly 100–200 reviewed examples. Expand toward 500–2,000 only when evaluation shows additional diversity is useful.
