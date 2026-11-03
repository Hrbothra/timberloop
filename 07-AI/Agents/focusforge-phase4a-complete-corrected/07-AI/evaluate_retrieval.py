"""
Evaluate retrieval quality against retrieval_eval.json.

Usage:
    python evaluate_retrieval.py
    python evaluate_retrieval.py --knowledge knowledge.json --eval retrieval_eval.json
"""

import argparse
import json
from pathlib import Path

from semantic_retriever import HybridRetriever


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--knowledge", default="knowledge.json")
    parser.add_argument("--eval", default="retrieval_eval.json")
    parser.add_argument("--top-k", type=int, default=5)
    args = parser.parse_args()

    retriever = HybridRetriever(args.knowledge)
    cases = json.loads(Path(args.eval).read_text(encoding="utf-8"))

    hits = {1: 0, 3: 0, 5: 0}
    reciprocal_ranks = []
    rows = []

    for case in cases:
        results = retriever.retrieve(case["query"], top_k=args.top_k)
        ids = [entry["id"] for _, entry in results]
        expected = set(case["expected_ids"])

        rank = None
        for index, entry_id in enumerate(ids, start=1):
            if entry_id in expected:
                rank = index
                break

        if rank is not None:
            reciprocal_ranks.append(1 / rank)
            for k in hits:
                if rank <= k:
                    hits[k] += 1
        else:
            reciprocal_ranks.append(0.0)

        rows.append((case["query"], ids, rank))

    total = len(cases)
    print(f"Evaluation cases: {total}")
    for k, count in hits.items():
        print(f"Hit@{k}: {count / total:.1%}")
    print(f"MRR: {sum(reciprocal_ranks) / total:.3f}")

    print("\nCases needing inspection:")
    for query, ids, rank in rows:
        if rank is None or rank > 3:
            print(f"\nQuery: {query}")
            print(f"Retrieved: {ids}")
            print(f"First expected match rank: {rank}")


if __name__ == "__main__":
    main()
