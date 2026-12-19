"""
Focus Forge — Phase 3 Semantic Retrieval
========================================

This module upgrades knowledge retrieval without changing the chatbot's
generation/conversation logic.

Pipeline:
    user message
        -> hybrid retrieval
        -> relevant knowledge entries
        -> existing chatbot
        -> OmniRoute/LLM

The retriever combines:
1. Word-token similarity
2. Character n-gram similarity (helps with phrasing variations/typos)
3. Domain/topic/title boosts
4. A relevance threshold
5. Optional lexical overlap

It intentionally does NOT generate answers or make safety decisions.
The existing chatbot remains responsible for conversation and response
generation.

This local implementation avoids adding an embedding API dependency.
For a larger production corpus, it can later be replaced with a dedicated
sentence-embedding model/vector database while preserving the same interface.
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from pathlib import Path
from typing import Dict, List, Tuple


TOKEN_RE = re.compile(r"[a-z0-9']+")


def tokenize(text: str) -> List[str]:
    """Normalize text into simple word tokens."""
    return TOKEN_RE.findall(text.lower())


def char_ngrams(text: str, n: int = 3) -> Counter:
    """
    Character n-grams provide a little robustness to phrasing changes,
    inflections, and small spelling mistakes.
    """
    normalized = re.sub(r"\s+", " ", text.lower().strip())
    if len(normalized) < n:
        return Counter([normalized]) if normalized else Counter()
    return Counter(normalized[i:i+n] for i in range(len(normalized) - n + 1))


def cosine(a: Dict[str, float], b: Dict[str, float]) -> float:
    """Cosine similarity for sparse vectors."""
    if not a or not b:
        return 0.0

    common = set(a) & set(b)
    numerator = sum(a[k] * b[k] for k in common)

    norm_a = math.sqrt(sum(v * v for v in a.values()))
    norm_b = math.sqrt(sum(v * v for v in b.values()))

    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0

    return numerator / (norm_a * norm_b)


class HybridRetriever:
    """
    Small local hybrid retriever.

    It precomputes word and character representations once when initialized.
    Query-time work is then proportional to the number of knowledge entries,
    which is fine for a small/medium local corpus.
    """

    def __init__(self, knowledge_path: str | Path):
        self.knowledge_path = Path(knowledge_path)
        self.entries = json.loads(
            self.knowledge_path.read_text(encoding="utf-8")
        )

        self._documents = []
        self._idf = self._build_idf()

        for entry in self.entries:
            text = self._entry_text(entry)
            self._documents.append({
                "entry": entry,
                "word_vector": self._tfidf(
                    Counter(tokenize(text))
                ),
                "char_vector": self._normalize_counts(
                    char_ngrams(text)
                ),
            })

    def _entry_text(self, entry: dict) -> str:
        """Combine searchable fields while keeping the original JSON intact."""
        return " ".join([
            str(entry.get("domain", "")),
            str(entry.get("topic", "")),
            str(entry.get("title", "")),
            str(entry.get("content", "")),
            str(entry.get("cautions", "")),
        ])

    def _build_idf(self) -> Dict[str, float]:
        """Build inverse-document-frequency weights for corpus terms."""
        document_frequency = Counter()
        total = len(self.entries)

        for entry in self.entries:
            terms = set(tokenize(self._entry_text(entry)))
            document_frequency.update(terms)

        return {
            term: math.log((total + 1) / (freq + 1)) + 1.0
            for term, freq in document_frequency.items()
        }

    def _tfidf(self, counts: Counter) -> Dict[str, float]:
        total = sum(counts.values()) or 1
        return {
            term: (count / total) * self._idf.get(term, 1.0)
            for term, count in counts.items()
        }

    @staticmethod
    def _normalize_counts(counts: Counter) -> Dict[str, float]:
        total = sum(counts.values()) or 1
        return {k: v / total for k, v in counts.items()}

    def score(self, query: str, entry: dict) -> float:
        """Return a hybrid relevance score in roughly 0..1."""
        query_words = Counter(tokenize(query))
        query_word_vector = self._tfidf(query_words)
        query_char_vector = self._normalize_counts(char_ngrams(query))

        document = next(
            item for item in self._documents
            if item["entry"]["id"] == entry["id"]
        )

        word_score = cosine(query_word_vector, document["word_vector"])
        char_score = cosine(query_char_vector, document["char_vector"])

        query_tokens = set(query_words)
        searchable_tokens = set(tokenize(self._entry_text(entry)))
        overlap = (
            len(query_tokens & searchable_tokens) / len(query_tokens)
            if query_tokens else 0.0
        )

        # Exact metadata matches are useful signals, but semantic similarity
        # remains the dominant component.
        q_lower = query.lower()
        title = str(entry.get("title", "")).lower()
        topic = str(entry.get("topic", "")).lower()
        domain = str(entry.get("domain", "")).lower()

        metadata_boost = 0.0
        if topic and topic in q_lower:
            metadata_boost += 0.08
        if domain and domain in q_lower:
            metadata_boost += 0.05
        if title and any(word in q_lower for word in tokenize(title)):
            metadata_boost += 0.03

        score = (
            0.48 * word_score
            + 0.27 * char_score
            + 0.20 * overlap
            + metadata_boost
        )

        return min(score, 1.0)

    def retrieve(
        self,
        query: str,
        top_k: int = 4,
        min_score: float = 0.10,
    ) -> List[Tuple[float, dict]]:
        """
        Retrieve the strongest relevant entries.

        Entries below min_score are discarded so unrelated knowledge does not
        automatically enter the LLM prompt.
        """
        scored = [
            (self.score(query, entry), entry)
            for entry in self.entries
        ]

        scored.sort(key=lambda item: item[0], reverse=True)
        return [
            item for item in scored[:top_k]
            if item[0] >= min_score
        ]


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(
        description="Test Focus Forge knowledge retrieval."
    )
    parser.add_argument("query", nargs="+")
    parser.add_argument(
        "--knowledge",
        default="knowledge.json",
        help="Path to knowledge.json",
    )
    parser.add_argument("--top-k", type=int, default=5)
    args = parser.parse_args()

    query = " ".join(args.query)
    retriever = HybridRetriever(args.knowledge)

    results = retriever.retrieve(query, top_k=args.top_k)

    print(f"\nQuery: {query}\n")
    if not results:
        print("No knowledge entries passed the relevance threshold.")
    else:
        for rank, (score, entry) in enumerate(results, start=1):
            print(
                f"{rank}. [{score:.3f}] "
                f"{entry['id']} — {entry['title']}"
            )
