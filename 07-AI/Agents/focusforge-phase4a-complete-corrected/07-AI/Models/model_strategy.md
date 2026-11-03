# Focus Forge AI Coach — Model Strategy

## 1. The layers

### System prompting

Best for stable instructions:
- identity;
- tone;
- safety boundaries;
- response contract;
- runtime behavior.

### RAG

Best for:
- domain knowledge;
- evidence-backed principles;
- explicit source grounding;
- knowledge updates without model retraining.

### Behavioral training

Best for:
- recurring decision patterns;
- response strategy;
- adaptation;
- natural-language robustness;
- handling rejected/failed recommendations;
- consistent coaching behavior.

### Supervised fine-tuning

Fine-tuning may be useful when evaluation shows persistent behavioral failures that prompting + RAG cannot reliably solve.

It should target a specific model that supports the required training/deployment workflow.

### Preference optimization / DPO

Can be considered later when we have high-quality comparisons between better and worse coach responses.

It is not a substitute for a good taxonomy and evaluation set.

## 2. Why not fine-tune immediately?

The current system is still learning what "good" means.

Fine-tuning before establishing strong evaluations risks:

- encoding inconsistent behavior;
- overfitting to wording;
- teaching canned answers;
- making debugging harder;
- spending compute without proving the problem requires training.

## 3. Recommended progression

BASE MODEL
→ CURRENT SYSTEM PROMPT
→ PROMPT + RAG
→ HELD-OUT EVALUATION
→ BEHAVIORAL DATASET
→ FAILURE-MODE ANALYSIS
→ DECISION: PROMPT/RAG OR TRAINING
→ if justified, fine-tune a specific supported model
→ re-run identical held-out evaluations

## 4. OmniRoute relationship

OmniRoute is the routing/inference layer in the current architecture.

A behavioral fine-tune is a property of a specific model and its training/deployment path, not something that should be assumed to apply to an `auto` router generically.

Therefore:

- keep the current OmniRoute integration intact;
- benchmark the current routed model behavior first;
- if fine-tuning becomes necessary, select a specific trainable model;
- deploy/serve that model separately as appropriate;
- only then decide whether and how the application should route to it.

Do not claim that a fine-tuned model is automatically available through `model="auto"`.

## 5. Evaluation is the gate

A model should only be fine-tuned when held-out evaluation demonstrates a meaningful, repeatable behavioral gap that training is expected to address.
