# Focus Forge — Phase 3 Retrieval Upgrade

## What changed

The chatbot/generation code is intentionally unchanged.

This phase adds:
- `semantic_retriever.py` — local hybrid semantic-ish retrieval
- `knowledge.json` — expanded 70-entry corpus
- `retrieval_eval.json` — 100 realistic student queries with expected relevant entries
- `evaluate_retrieval.py` — Hit@1, Hit@3, Hit@5 and MRR evaluation

## Why this phase exists

The previous retriever primarily depended on lexical overlap. Phase 3 makes retrieval more tolerant of:
- different wording
- related concepts
- small spelling mistakes
- natural student phrasing

The retriever still does not generate answers. It only selects supporting knowledge for the existing chatbot.

## Important

This implementation is intentionally self-contained and does not call an external embedding API.

For a production-scale corpus, the same retrieval interface can later be backed by a real sentence-embedding model and vector index.

## Run the evaluation

From this directory:

    python evaluate_retrieval.py

You can also test a single query:

    python semantic_retriever.py "I studied yesterday but forgot everything"

The evaluation set is deliberately separate from the knowledge corpus so retrieval quality can be measured rather than assumed.
