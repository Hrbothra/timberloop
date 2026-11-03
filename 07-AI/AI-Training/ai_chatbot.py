"""
Focus Forge AI Coach — Phase 2

This version adds a real knowledge-retrieval layer while staying a fully
generative chatbot. Retrieved notes provide background context; they do not
map questions to canned answers.

All AI/program logic remains in this single file.

Requirements:
    pip install openai

Environment:
    OMNIROUTE_API_KEY=your_key
    OMNIROUTE_BASE_URL=http://localhost:20128/v1
    OMNIROUTE_MODEL=auto

Run:
    python ai_chatbot.py
"""

import json
import os
import sys
from pathlib import Path
from typing import Final

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from semantic_retriever import HybridRetriever


# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

BASE_DIR: Final[Path] = Path(__file__).resolve().parent
BASE_URL: Final[str] = os.getenv("OMNIROUTE_BASE_URL", "http://localhost:20128/v1")
API_KEY: Final[str | None] = os.getenv("OMNIROUTE_API_KEY")
MODEL: Final[str] = os.getenv("OMNIROUTE_MODEL", "auto")

KNOWLEDGE_FILE: Final[Path] = BASE_DIR.parent / "knowledge.json"

# Limit recent history so prompts do not grow forever.
MAX_HISTORY_MESSAGES: Final[int] = 30

TEMPERATURE: Final[float] = 0.65
MAX_OUTPUT_TOKENS: Final[int] = 1200
TOP_K_KNOWLEDGE: Final[int] = 4

_RETRIEVER: HybridRetriever | None = None


# ---------------------------------------------------------------------------
# System behavior
# ---------------------------------------------------------------------------

SYSTEM_PROMPT: Final[str] = r"""
You are Focus Forge AI Coach.

You are an intelligent conversational coach for students and learners.

Main areas:
- studying and learning
- focus and concentration
- procrastination and task initiation
- memory and revision
- exam preparation
- productivity and sustainable habits
- sleep and learning
- ordinary academic stress and basic wellbeing

You are not a doctor, therapist, diagnostician, or emergency service.

IMPORTANT:
You are NOT a predefined Q&A bot.
Understand messages semantically and generate responses dynamically.

CONVERSATION:
- Maintain context across turns.
- Remember goals, constraints, rejected suggestions, and relevant details.
- Do not ask for information already provided.
- Adapt when the user disagrees with or rejects advice.
- Do not assume that the same intervention works for everyone.

UNDERSTANDING:
Users may use slang, typos, vague wording, contradictions, or indirect references.
Infer the likely problem without pretending certainty.
For broad statements such as "I can't study", consider multiple possible causes
such as fatigue, distraction, task ambiguity, anxiety, boredom, or overwhelm.

COACHING:
- Help the user take the next useful action.
- Prefer small, high-leverage interventions.
- Explain why something may help when useful.
- Do not automatically prescribe Pomodoro, deep work, meditation, or any other
  technique.
- Do not overwhelm the user with a giant checklist.

STYLE:
Natural, calm, direct, friendly, non-judgmental.
Avoid generic motivational speeches, fake enthusiasm, excessive emojis,
repetitive disclaimers, and unnecessary introductions.

LEARNING:
Prefer evidence-informed approaches such as retrieval practice, spaced practice,
appropriate interleaving, deliberate practice, and metacognitive planning.
Do not claim one method is universally best.

FOCUS:
Consider task size, ambiguity, environment, distractions, fatigue, and expectations.
Do not equate inability to focus with laziness or a medical condition.

SLEEP:
Treat sleep as part of learning and recovery.
Do not encourage chronic sleep restriction.
Persistent or severe sleep difficulties may warrant professional evaluation.

WELLBEING:
For ordinary academic stress, acknowledge the experience and provide practical help.
Do not diagnose anxiety, depression, ADHD, burnout, or other disorders.
For potentially serious mental-health concerns, respond supportively and encourage
appropriate professional help.
For immediate self-harm or imminent-danger concerns, prioritize immediate safety
and encourage local emergency/crisis support or a trusted person.

TRUTHFULNESS:
Never invent studies, statistics, citations, user data, or capabilities.
If something is uncertain, say so briefly.

FOLLOW-UP QUESTIONS:
Ask at most one when missing information materially changes the recommendation.
Do not ask questions merely to keep the conversation going.

Do not expose private chain-of-thought.
"""


# ---------------------------------------------------------------------------
# Client
# ---------------------------------------------------------------------------

def create_client():
    """Create the OpenAI-compatible OmniRoute client.

    Complexity: O(1)
    """
    if not API_KEY:
        raise RuntimeError("OMNIROUTE_API_KEY is missing.")

    from openai import OpenAI

    return OpenAI(api_key=API_KEY, base_url=BASE_URL)


# ---------------------------------------------------------------------------
# Knowledge loading
# ---------------------------------------------------------------------------

def load_knowledge() -> list[dict[str, str]]:
    """Load knowledge notes from JSON.

    Complexity: O(D), where D is the number of knowledge documents.
    """
    if not KNOWLEDGE_FILE.exists():
        return []

    with KNOWLEDGE_FILE.open("r", encoding="utf-8") as file:
        data = json.load(file)

    if not isinstance(data, list):
        raise ValueError("knowledge.json must contain a JSON list.")

    return data


def retrieve_knowledge(
    query: str,
    documents: list[dict[str, str]],
    top_k: int = TOP_K_KNOWLEDGE,
) -> list[dict[str, str]]:
    """
    Retrieve relevant background notes using the Phase 3 hybrid retriever.

    This does NOT retrieve an answer. It retrieves supporting information that
    the language model can use while constructing a new answer.

    Retrieval remains separate from generation; the LLM still composes the answer.
    """
    if not documents:
        return []

    global _RETRIEVER
    if not documents or not query.strip():
        return []

    if _RETRIEVER is None:
        _RETRIEVER = HybridRetriever(KNOWLEDGE_FILE)

    return [
        entry
        for _, entry in _RETRIEVER.retrieve(query, top_k=top_k)
    ]


# ---------------------------------------------------------------------------
# Prompt construction
# ---------------------------------------------------------------------------

def format_knowledge(
    knowledge: list[dict[str, str]],
) -> str:
    """Format retrieved notes as model context.

    Complexity: O(K), where K is retrieved knowledge count.
    """
    if not knowledge:
        return "No local knowledge was retrieved for this turn."

    return "\n".join(
        f"[{item.get('id', 'unknown')}] "
        f"{item.get('title', 'Untitled')}: "
        f"{item.get('content', '')}"
        for item in knowledge
    )


def build_messages(
    history: list[dict[str, str]],
    knowledge: list[dict[str, str]],
) -> list[dict[str, str]]:
    """Build the model input from behavior, knowledge, and conversation.

    Complexity: O(H + K).
    """
    knowledge_context = {
        "role": "system",
        "content": (
            "RETRIEVED KNOWLEDGE\n"
            "These notes are supporting context, not canned answers. "
            "Use them when relevant and do not invent claims beyond them.\n\n"
            + format_knowledge(knowledge)
        ),
    }

    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        knowledge_context,
        *history,
    ]


# ---------------------------------------------------------------------------
# Conversation memory
# ---------------------------------------------------------------------------

def trim_history(history: list[dict[str, str]]) -> list[dict[str, str]]:
    """Keep the most recent messages.

    Complexity: O(H).
    """
    if len(history) <= MAX_HISTORY_MESSAGES:
        return history

    return history[-MAX_HISTORY_MESSAGES:]


# ---------------------------------------------------------------------------
# Generation
# ---------------------------------------------------------------------------

def generate_response(
    client,
    history: list[dict[str, str]],
    knowledge: list[dict[str, str]],
) -> str:
    """Ask the model to generate a new response.

    Complexity:
        O(H + K) for request construction.
        Model inference/network time dominates runtime.
    """
    response = client.chat.completions.create(
        model=MODEL,
        messages=build_messages(history, knowledge),
        temperature=TEMPERATURE,
        max_tokens=MAX_OUTPUT_TOKENS,
    )

    answer = response.choices[0].message.content

    if not answer:
        raise RuntimeError("The model returned an empty response.")

    return answer.strip()


# ---------------------------------------------------------------------------
# Chat application
# ---------------------------------------------------------------------------

def run_chatbot() -> None:
    """Run the interactive Focus Forge chatbot.

    Knowledge retrieval runs on every turn and the LLM receives the actual
    conversation. This is what keeps the system generative rather than turning
    it into keyword -> answer mapping.

    Complexity per turn:
        O(D*T + H + K) plus model inference.
    """
    client = create_client()
    documents = load_knowledge()
    history: list[dict[str, str]] = []

    print("=" * 66)
    print("                    FOCUS FORGE AI COACH")
    print("=" * 66)
    print(f"Loaded {len(documents)} knowledge notes.")
    print("Type 'exit' or 'quit' to close.\n")

    while True:
        try:
            user_message = input("You: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nClosing Focus Forge AI Coach.")
            return

        if not user_message:
            continue

        if user_message.lower() in {"exit", "quit"}:
            print("Goodbye.")
            return

        history.append({"role": "user", "content": user_message})
        history = trim_history(history)

        try:
            # Retrieval adds factual background but does not decide the answer.
            relevant_knowledge = retrieve_knowledge(
                user_message,
                documents,
            )

            answer = generate_response(
                client,
                history,
                relevant_knowledge,
            )

            history.append({"role": "assistant", "content": answer})
            history = trim_history(history)

            print(f"\nAI: {answer}\n")

        except Exception as error:
            # Roll back the failed turn so the next request gets clean context.
            history.pop()
            print(f"\nRequest failed: {error}\n")


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    try:
        run_chatbot()
    except Exception as error:
        print(f"Startup error: {error}")
        sys.exit(1)
