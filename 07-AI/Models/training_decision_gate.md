# Training Decision Gate v1.0

Before fine-tuning, establish a baseline:

1. Base model.
2. Base + system prompt.
3. Base + prompt + RAG.
4. Held-out behavior evaluation.

Fine-tuning is justified only if failures are:
- persistent;
- measurable;
- primarily behavioral;
- unlikely to be solved more simply through retrieval, prompting or application logic;
- addressable by the selected model's training method.

A fine-tune must use a specific supported model. Do not assume an OmniRoute `model="auto"` route can consume a Focus Forge fine-tune.

After any training, rerun the same held-out evaluations.
