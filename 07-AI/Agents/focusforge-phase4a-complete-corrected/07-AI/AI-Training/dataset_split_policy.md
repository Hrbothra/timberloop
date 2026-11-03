# Dataset Split Policy v1.0

The AI Coach must keep training and evaluation data independent.

## Sets
- Train: examples available to model training.
- Validation: development/model-selection examples.
- Held-out evaluation: never copied into training.
- Safety evaluation: independently controlled safety cases.

## Leakage prevention
Do not put exact evaluation cases, or near-identical paraphrases of them, into training.
Do not tune responses by manually optimizing against individual held-out cases.

## Recommended mature split
- 80% train
- 10% validation
- 10% held-out evaluation

Safety evaluation remains separately controlled.

Every dataset release must have a version identifier.
