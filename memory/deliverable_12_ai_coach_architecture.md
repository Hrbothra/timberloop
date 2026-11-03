# Deliverable 12: AI Coach Architecture

## Overview
The AI Coach is TIMBERLOOP’s intelligent companion that helps users refine goals, plan roadmaps, choose focus environments, and interpret progress. This document defines the AI Coach’s architecture, responsibilities, boundaries, and interaction patterns, ensuring it assists without overstepping user authority or introducing unnecessary complexity.

## 1. Role & Principles
The AI Coach follows these guiding principles:
- **Assist, not decide**: It provides suggestions, explanations, and resources; the user makes all final choices.
- **Context‑aware**: It uses the user’s goals, roadmap, recent sessions, achievements, and stated preferences to tailor responses.
- **Transparent**: It indicates when it is drawing on its knowledge base or a generative model, and it never fabricates citations.
- **Non‑intrusive**: It does not modify goals, roadmaps, Points, Rank, or forest data without explicit user approval.
- **Privacy‑first**: Personal data stays within the system; only anonymized, aggregated data may be used for model improvement (if ever).

## 2. Core Responsibilities
The AI Coach may assist in the following areas:
1. **Goal clarification**: Suggest ways to make a goal more specific, measurable, achievable, relevant, time‑bound (SMART).
2. **Roadmap generation**: Propose a structured learning path based on the goal and user background.
3. **Session recommendations**: Recommend session length, mode (pomodoro/monk/free), and timing based on user’s rhythm and fatigue.
4. **Learning advice**: Offer study techniques, resource suggestions, and productivity tips relevant to the current goal/node.
5. **Focus environment advice**: Suggest background sounds, music types, or silence based on task type and historical effectiveness.
6. **Progress interpretation**: Help users understand trends in their session data (e.g., “Your focus duration has increased 20% this week.”).
7. **Motivational support**: Provide encouragement, celebrate milestones, and suggest ways to overcome plateaus.
8. **Error correction**: Help users interpret failed sessions and adjust their approach.

## 3. Architecture Overview
```
User (Frontend) 
   ↓ (API call)
AI Coach Service (backend)
   ↓
┌─────────────────────┐
│  Context Builder    │  ← collects goal, roadmap, session stats, achievements, prefs
└─────────────────────┘
   ↓
┌─────────────────────┐
│  Knowledge Retriever│  ← TF‑IDF + trigram over knowledge.json (70 entries)
└─────────────────────┘
   ↓
┌─────────────────────┐
│  Prompt Composer    │  ← builds system prompt + context + user message
└─────────────────────┘
   ↓
┌─────────────────────┐
│  LLM Gateway        │  ← optional OmniRoute/OpenAI‑compatible model
│                     │  └─ falls back to retrieval‑only if unavailable
└─────────────────────┘
   ↓
┌─────────────────────┐
│  Response Post‑Processor │  ← strips model hallucinations, adds citations if used
└─────────────────────┘
   ↓
(Backend) → (Frontend) → displayed in chat UI
```

## 4. Data Flow & API
The AI Coach is accessed via the chat endpoint (`/api/chat/message`). The flow is:

1. **User sends a message** (via ChatbotPage).
2. **Frontend** POSTs to `/api/chat/message` with `{ conversationId, content }`.
3. **Backend**:
   - Loads the conversation history (last N messages).
   - **Builds context**:
     - Current goal(s) (if any) – title, description, category, target date.
     - Active roadmap (if approved) – version, node titles, progress.
     - Recent session summary (last 7 days): counts, average focus time, streak.
     - Achievement list (recent unlocks).
     - User preferences (theme, focus sound, notification settings).
   - **Retrieves knowledge**: Calls the Python retriever (TF‑IDF + trigram) over `knowledge.json` to get top‑3 relevant entries (score > 0.2).
   - **Constructs prompt**:
     - System prompt: defines the AI Coach persona (warm, practical productivity mentor).
     - Knowledge context (if any): retrieved entries formatted as `[Title]\nContent\nEvidence: X`.
     - Conversation history (user/assistant turns).
     - Latest user message.
   - **Calls LLM** (if configured):
     - Sends request to OmniRoute/OpenAI‑compatible endpoint.
     - Parameters: model=`auto`, temperature=0.7, max_tokens=500, timeout=15s.
   - **Fallback**: If LLM unavailable or request fails, use the top‑1 knowledge entry as answer (with honest note about model unavailability).
   - **Post‑process**:
     - Ensure no fabricated citations; if model mentions a source, verify it came from knowledge context.
     - Append evidence/cautions from knowledge entries if used.
   - **Persists**: Saves user message and assistant message to `chat_messages`.
   - **Returns**: `{ userMessage, assistantMessage, retrieverActive, sources }`.

## 5. Knowledge Base
- **Source**: `07-AI/knowledge.json` (70 entries across 9 domains):
  - `coach_behavior`, `focus`, `habits`, `learning`, `motivation`, `procrastination`, `sleep`, `study_planning`, `wellbeing`.
- **Structure per entry**:
  ```json
  {
    "title": "string",
    "content": "string",
    "evidence_level": "string|null", // e.g., "peer‑reviewed study", "expert opinion"
    "cautions": "string|null",
    "related_topics": ["string", ...] // optional
  }
  ```
- **Retrieval**: Hybrid scorer (TF‑IDF on words + trigram character n‑grams) returns top‑3 matches with scores.
- **Updating**: The knowledge base can be expanded via content updates; no retraining needed for the TF‑IDF retriever.

## 6. LLM Integration (Optional)
- **Endpoint**: Any OpenAI‑compatible `/v1/chat/completions` (e.g., OmniRoute, local Llama.cpp server, Azure OpenAI).
- **Authentication**: Bearer token from `OMNIROUTE_API_KEY` environment variable.
- **Model Selection**: `OMNIROUTE_MODEL` (e.g., `auto`, `mistral-small`, `gpt-3.5-turbo`).
- **Fallback Behavior**:
  - If the endpoint is unreachable, returns an error, or the model is invalid, the coach replies:  
    “I’m sorry — the AI service isn’t available right now. I store your messages and you can check back in a moment, or ask me again when retrieval is back online.”  
    and still provides retrieval‑only answer.
- **Safety**:
  - Temperature kept moderate (0.7) to balance creativity and consistency.
  - Max tokens limited to prevent verbose replies.
  - Timeout prevents hanging requests.
  - No system‑level jailbreaking; relies on the provider’s safety layers.

## 7. Boundaries & Limitations
The AI Coach **must not**:
- **Modify user data**: No direct writes to goals, roadmaps, sessions, Points, achievements, or forest.
- **Silently overwrite**: Any suggested change must be presented as a suggestion for the user to accept.
- **Claim expertise**: It does not diagnose mental health, learning disabilities, or medical conditions.
- **Predict effectiveness**: It does not assert that a specific technique will improve focus or learning; it shares general advice.
- **Access external data**: It does not browse the internet, read files, or call arbitrary APIs beyond the knowledge base and LLM endpoint.
- **Store personal data long‑term**: Conversation history is stored per‑user but can be purged per retention policy.

## 8. Interaction Patterns
### 8.1 Goal Clarification
- **User prompt**: “I want to get better at programming.”
- **AI response**: Suggests making it SMART: “Would you like to narrow this down? For example, ‘Build a personal finance web app using React and Node.js by December 2026.’”
- **Follow‑up**: User can accept the revised goal; AI does not change the goal automatically.

### 8.2 Roadmap Generation
- **User prompt**: “Suggest a roadmap for learning UX design.”
- **AI response**: Proposes nodes: “Introduction to UX”, “User Research”, “Wireframing”, “Prototyping”, “Usability Testing”, “UI Visual Design”, “Design Systems”, “Portfolio Building”.
- **User action**: User reviews, edits, then approves the roadmap.

### 8.3 Session Recommendation
- **User prompt**: “How long should my focus session be today?”
- **AI response**: Based on recent average (e.g., 25 min) and time of day: “Try a 30‑minute pomodoro session; you’ve been doing 20‑minute sessions lately, a slight increase may help build stamina.”
- **Optional**: Suggest mode (monk if user has distraction issues).

### 8.4 Learning Advice
- **User prompt**: “I’m stuck on understanding callbacks in JavaScript.”
- **AI response**: Offers analogy, suggests a short video, recommends drawing the call stack, and links to a relevant knowledge entry if available.

### 8.5 Focus Environment Advice
- **User prompt**: “What should I listen to while studying organic chemistry?”
- **AI response**: Suggests instrumental lo‑fi or brown noise, notes that lyrical music can interfere with language‑based tasks, and asks if they’d like to try a specific playlist.

### 8.6 Progress Interpretation
- **User prompt**: “Why do I feel like I’m not improving?”
- **AI response**: Shows trend: “Your average session length has risen from 15 min to 22 min over the past month, and your success rate is 80%. You are improving; maybe celebrate small wins.”
- **Uses**: Recent session stats from the Stats Service.

### 8.7 Motivational Support
- **User prompt**: “I’m feeling discouraged.”
- **AI response**: Acknowledges feeling, highlights recent achievement (“You just unlocked the ‘Consistent Learner’ achievement!”), and suggests a short break or change of scenery.

### 8.8 Error Correction
- **User prompt**: “Why did my session fail?”
- **AI response**: Reviews possible reasons (violation, insufficient focus) and suggests concrete adjustments (turn off notifications, try monk mode, shorter session).

## 9. Configuration & Feature Toggles
- `AI_COACH_ENABLED`: boolean (default true)
- `AI_COACH_USE_LLM`: boolean (default true if OmniRoute configured)
- `AI_COACH_CONTEXT_LIMIT`: integer (default 6) – number of recent chat turns to include
- `AI_COACH_KNOWLEDGE_TOP_K`: integer (default 3) – retrieval results to consider
- `AI_COACH_MAX_RESPONSE_TOKENS`: integer (default 500)
- `AI_COACH_TEMPERATURE`: float (default 0.7)
- `AI_COACH_TIMEOUT_SECONDS`: integer (default 15)
- `AI_COACH_ALLOWED_DOMAINS`: list (for knowledge retrieval, not applicable)
- `AI_COACH_PROMPT_VERSION`: integer (to track prompt schema changes)

## 10. Security & Privacy
- **Input validation**: User message sanitized for length (max 2000 chars) and basic XSS prevention (though output is plain text).
- **No data leakage**: The knowledge base and LLM only see the context we explicitly provide; no session IDs or raw timestamps are sent unless needed for context (we send aggregated stats, not raw data).
- **Rate limiting**: The `/api/chat/message` endpoint is rate‑limited (e.g., 30 requests/minute per user) to prevent abuse.
- **Audit**: AI interactions are logged in `ai_coach_interactions` table (user ID, context hash, suggestion type, text, timestamp) for review and improvement.

## 11. Future Enhancements (Out of Scope for V1)
- **Fine‑tuned model**: Deploy a smaller, task‑specific model for lower latency and cost.
- **Multimodal input**: Accept voice input or screen‑share context (with explicit consent).
- **Active learning**: Adjust knowledge weights based on which entries users find helpful (via feedback).
- **Integration with external calendars**: Suggest optimal session times based on user schedule.
- **Group coaching**: Anonymous peer comparison (opt‑in) for motivation.
- **Explainable AI**: Show which knowledge entries influenced the recommendation.

## 12. Summary of Guarantees
- The AI Coach will **never** automatically change a user’s goal, roadmap, session, Points, Rank, or forest.
- All AI‑provided information is **grounded** in the system’s knowledge base or a generative model with clear attribution.
- The user remains the **sole authority** over all personal data and decisions.
- The service is **resilient**: if the LLM is unavailable, it falls back to retrieval‑only answers with an honest message.

---
*This architecture ensures the AI Coach is a helpful, bounded, and trustworthy assistant that enhances the TIMBERLOOP experience without compromising its core philosophy of user agency and simplicity.*