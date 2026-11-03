# Deliverable 11: Goals/Roadmap Specification

## Overview
Goals and Roadmaps form the planning layer of TIMBERLOOP, translating aspirations into actionable steps. This specification defines the structure, behavior, and rules governing goals, roadmaps, and their interaction with the core focus loop. The design emphasizes user agency, AI‑assisted suggestions (never silent overrides), and a clear progression from goal definition to session execution.

## 1. Goals

### 1.1 Definition
A **Goal** is a user‑defined objective that provides direction and motivation. Examples:
- “Become a full‑stack developer.”
- “Prepare for the networking certification exam.”
- “Learn C++ programming.”

### 1.2 Attributes
| Attribute | Type | Description |
|-----------|------|-------------|
| `id` | UUID | Unique identifier |
| `user_id` | UUID | FK to user |
| `title` | string (1‑200 chars) | Short, descriptive name |
| `description` | text (optional) | Elaboration on the goal |
| `category` | string (optional) | Broad area (e.g., “Career”, “Learning”, “Health”, “Finance”) |
| `target_date` | date (optional) | Desired completion date |
| `priority` | integer (1‑3) | 1 = low, 2 = medium, 3 = high |
| `status` | enum | `not_started`, `in_progress`, `completed`, `paused`, `abandoned` |
| `created_at` | timestamp | When goal was created |
| `updated_at` timestamp | When goal was last modified |
| `metadata` | JSONB | Optional arbitrary context (e.g., interests, prerequisites) |

### 1.3 Goals Lifecycle & Rules
- **Creation**: User provides title; other fields optional. Goal starts with `status = 'not_started'`.
- **Updates**: User may modify any field at any time. Changing `title` or `description` does not affect linked roadmap or sessions.
- **Completion**: Goal is marked `completed` by the user (manual) or automatically when all roadmap nodes are completed (configurable). We'll allow both:
  - Manual completion: user can set `status = 'completed'` regardless of roadmap progress.
  - Auto‑completion: if `auto_complete_on_roadmap_done = true` (user preference), status updates to `completed` when the roadmap reaches 100% node completion.
- **Pausing / Abandoning**: User can set `status = 'paused'` or `abandoned` to indicate temporary halt or permanent discontinuation.
- **Deletion**: Only allowed if the goal has no active sessions (no sessions in `running` or `paused` state). Deletion cascades to roadmap and associated data (or soft‑delete with audit).
- **Immutability of past sessions**: Sessions linked to a goal (via `goal_id`) remain unchanged even if the goal is later edited or deleted.

### 1.4 User Authority & AI Role
- **User is the authority**: Goals are created, edited, and completed by the user.
- **AI may suggest**:
  - Title refinements (e.g., make more specific).
  - Category suggestions.
  - Target date recommendations based on typical effort.
  - Priority advice.
- **AI must NOT silently change** a goal. Any AI‑generated suggestion must be presented to the user for explicit approval before being applied.
- **AI may ask clarifying questions** to better understand the user’s intent.

### 1.5 Relationships
- One‑to‑Many: Roadmap (a goal may have zero or one roadmap; if present, it is the active plan for that goal).
- One‑to‑Many: Sessions (via `goal_id` denormalization for quick lookup).
- Many‑to‑Many: Learning resources (via junction table `goal_resources`).

## 2. Roadmap

### 2.1 Definition
A **Roadmap** is a structured, hierarchical plan that breaks a goal into manageable components (milestones, topics, tasks). It answers: “What do I need to learn or do to achieve this goal?”

### 2.2 Attributes
| Attribute | Type | Description |
|-----------|------|-------------|
| `id` | UUID | Unique identifier |
| `goal_id` | UUID | FK to goal (unique – one roadmap per goal) |
| `version` | integer | Incremental number; starts at 1, increases on each regeneration or manual edit |
| `generated_by` | enum | `user` or `ai` – indicates who created/last updated the roadmap |
| `is_approved` | boolean | `true` if the user has explicitly approved the current version (required for it to be considered active) |
| `created_at` | timestamp | When the roadmap was first created |
| `updated_at` timestamp | When the roadmap was last modified |

### 2.3 Roadmap Nodes
Each roadmap consists of nodes arranged in a tree (forest) hierarchy.

| Attribute | Type | Description |
|-----------|------|-------------|
| `id` | UUID | Unique identifier |
| `roadmap_id` | UUID | FK to roadmap |
| `title` | string (1‑200 chars) | Node name (e.g., “HTML & CSS”, “JavaScript Fundamentals”) |
| `description` | text (optional) | Details about what the node covers |
| `order` | integer | Position among siblings (for sorting) |
| `parent_id` | UUID (nullable) | FK to another node in the same roadmap for hierarchy; `null` for top‑level nodes |
| `status` | enum | `not_started`, `in_progress`, `completed`, `blocked` |
| `estimated_effort_minutes` | integer (optional) | Rough estimate of time needed |
| `actual_effort_minutes` | integer | Sum of focused time from sessions linked to this node |
| `prerequisite_ids` | array of UUIDs (optional) | IDs of nodes that must be completed before this node can be started (enforced via UI/logic) |
| `created_at` | timestamp | |
| `updated_at` timestamp | |

### 2.4 Roadmap Lifecycle & Rules
- **Creation**:
  - User creates a goal → optionally requests an AI‑generated roadmap.
  - AI generates a proposal (`generated_by = 'ai'`, `is_approved = false`).
  - User reviews the proposal; can edit nodes, reorder, change titles, etc.
  - User approves the roadmap → sets `is_approved = true`. At this point the roadmap becomes the active plan for the goal.
- **Updates**:
  - User may edit any node or roadmap property at any time.
  - Edits increment `version`.
  - If the user edits an AI‑generated roadmap, `generated_by` remains `ai` (since the origin is still AI) unless the user replaces it entirely with a manual roadmap (then `generated_by = 'user'`).
  - AI may later propose a new version (e.g., after user completes nodes) → new roadmap entry with incremented version, `generated_by = 'ai'`, `is_approved = false`. User must approve again.
- **Approval**:
  - Only an approved roadmap (`is_approved = true`) is considered active for linking sessions and tracking progress.
  - Unapproved roadmaps are stored for reference or future approval.
- **Node Completion**:
  - A node is marked `completed` when the user decides (manual) or automatically when its `actual_effort_minutes` >= `estimated_effort_minutes` (if estimate provided) AND all prerequisite nodes are completed.
  - Completion can be triggered by:
    - User explicitly setting node status to `completed` via UI.
    - System detecting that a session linked to the node has accumulated sufficient focus time (configurable threshold).
  - When a node completes, we may emit `ROADMAP_NODE_COMPLETED` event.
- **Roadmap Progress**:
  - Progress = (number of completed nodes) / (total nodes) * 100%.
  - Alternative: weighted by estimated effort.
- **Blocking**:
  - A node can be `blocked` if its prerequisites are not met or if the user manually sets it to blocked.
  - Blocked nodes cannot be started.

### 2.5 AI‑Assisted Roadmap Generation
- **Trigger**:
  - User requests “Suggest roadmap” for a goal.
  - System may also proactively suggest a roadmap after goal creation (optional).
- **Input to AI**:
  - Goal title, description, category, target date, user metadata (interests, background).
  - Existing roadmap (if any) to see what’s already covered.
  - User’s recent session history (topics focused on) to avoid repetition.
  - General knowledge base (learning paths, prerequisites).
- **Output**:
  - A hierarchical list of nodes with titles, descriptions, optional effort estimates, and suggested order.
  - AI does **not** assign IDs; those are generated server‑side.
  - AI may include notes like “Prerequisite: Node X” but the prerequisite relationship is encoded in `prerequisite_ids`.
- **User Review**:
  - The AI proposal is presented as a editable preview.
  - User can accept, reject, or modify any part.
  - Upon acceptance, the system creates a new roadmap version with `generated_by = 'ai'` and `is_approved = false` (pending approval). The user then clicks “Approve Roadmap” to set `is_approved = true`.
- **Guidelines for AI**:
  - Must not suggest nodes that are unrelated to the goal.
  - Should aim for a logical progression (foundations → advanced).
  - Should avoid overly granular nodes (aim for 5‑15 top‑level nodes).
  - Must not claim to know the user’s exact skill level; provide a starting point that the user can adjust.

### 2.6 Linking Sessions to Roadmap Nodes
- When starting a session, the user may optionally select a roadmap node (or goal) to associate the focus time with.
- The session’s `roadmap_node_id` is set accordingly (nullable).
- This enables:
  - Tracking actual effort per node.
  - Determining when a node is completed based on accumulated focus.
  - Providing context to the AI Coach for more relevant suggestions.

### 2.7 Roadmap & Goal Completion Policies
- **Goal Completion**:
  - Manual: user sets goal status to `completed`.
  - Automatic (optional): when roadmap progress reaches 100% **and** all nodes are `completed`, goal status auto‑advances to `completed` (if user preference `auto_complete_goal_on_roadmap_done` enabled).
- **Roadmap Completion**:
  - Considered complete when all nodes are `completed`.
  - No further action required; user may start a new goal or deepen the current one.

### 2.8 Data Integrity & UI
- **Editing while in progress**: Users can edit node titles, descriptions, estimates, and reorder nodes even if some nodes are already completed. Completed nodes retain their completion status.
- **Prerequisite enforcement**: UI prevents starting a node if its prerequisites are incomplete (grayed out, tooltip).
- **Effort tracking**: `actual_effort_minutes` is updated when a session linked to the node reaches a terminal state (adds `floor(active_focus_seconds / 60)` minutes).
- **Soft delete**: Deleting a roadmap does not delete completed sessions; sessions retain `roadmap_node_id` (set to `null` on delete if we want to preserve history) or we keep the FK with `ON DELETE SET NULL`.

### 2.9 Example Roadmap (Full‑Stack Developer)
```
Full‑Stack Developer (goal)
├── Foundations
│   ├── How the Internet Works
│   ├── HTTP & REST
│   └── Basic Command Line
├── Frontend
│   ├── HTML & Semantics
│   ├── CSS Layout (Flexbox, Grid)
│   ├── JavaScript Fundamentals
│   └── Frontend Frameworks (React/Vue)
├── Backend
│   ├── Node.js / Express
│   ├── API Design
│   ├── Authentication & Security
│   └── Databases (SQL & NoSQL)
├── Databases
│   ├── Relational Modeling
│   ├── Query Optimization
│   └── Migrations
├── Deployment
│   ├── Cloud Providers (AWS, Azure)
│   ├── CI/CD Pipelines
│   └── Containerization (Docker, Kubernetes)
└── Projects
    ├── Project Planning
    ├── Building a Portfolio Site
    └── Capstone: Full‑Stack Application
```

## 3. Interaction with Core Loop
- **Goal → Roadmap**: User defines goal, optionally generates/approves roadmap.
- **Roadmap → Session**: When starting a session, user selects a roadmap node (or just the goal). This links the session to a specific learning target.
- **Session → Roadmap**: Completed sessions add focus time to the node’s `actual_effort_minutes`, potentially triggering node completion.
- **Roadmap → Goal**: Node completion updates roadmap progress; roadmap completion may trigger goal completion.
- **Goal → AI Coach**: Goal context helps AI provide relevant suggestions (e.g., “Based on your goal to learn C++, here’s a debugging tip.”).
- **Roadmap → AI Coach**: Roadmap node context allows AI to suggest next steps or resources.
- **Session → AI Coach**: Recent session outcomes inform AI advice (e.g., “You’ve been struggling with focus; try a shorter Pomodoro.”).

## 4. Rules Summary
| Entity | Rule | Details |
|--------|------|---------|
| Goal | User authority | Only user can create/edit/complete/abandon goals. |
| Goal | AI suggestions | AI may propose changes; user must approve explicitly. |
| Goal | Status transitions | `not_started` ↔ `in_progress` ↔ `completed` (user‑driven); `paused` and `abandoned` optional. |
| Goal | Deletion | Allowed only if no active sessions; soft delete preferred. |
| Roadmap | One per goal | At most one active roadmap per goal. |
| Roadmap | Versioning | Edits increment `version`; AI proposals create new version. |
| Roadmap | Approval | Only `is_approved = true` roadmaps are active for linking sessions. |
| Roadmap | AI generation | Input: goal context, user history; output: hierarchical node list. |
| Roadmap | Node completion | Manual or auto when accumulated focus >= estimate (if set) and prerequisites met. |
| Roadmap | Prerequisites | Enforced UI/logic; node cannot be started if prerequisites incomplete. |
| Roadmap | Progress | Calculated from completed nodes; optional weighting. |
| Session linking | Optional | Session can be linked to goal, roadmap node, or neither. |
| Effort tracking | per node | `actual_effort_minutes` accumulates from linked session focus time. |
| Auto‑completion | configurable | User preference to auto‑complete goal when roadmap 100% done. |

## 5. Configuration Parameters
- `GOAL_AUTO_COMPLETE_ON_ROADMAP_DONE`: boolean (default false)
- `NODE_AUTO_COMPLETE_ON_EFFORT_THRESHOLD`: boolean (default true)
- `ROADMAP_MAX_NODES`: integer (default 20) – UI sanity limit
- `GOAL_TITLE_MAX_LENGTH`: integer (default 200)
- `GOAL_DESCRIPTION_MAX_LENGTH`: integer (default 2000)

## 6. Implications for Architecture
- **Goals Service**: CRUD for goals, status transitions, metadata.
- **Roadmap Service**: CRUD for roadmaps and nodes, versioning, approval workflow, AI generation hook.
- **AI Coach Service**: Receives goal/roadmap context to generate suggestions; never mutates goal/roadmap directly.
- **Session Service**: When starting a session, accepts optional `goal_id` and `roadmap_node_id`; stores them denormally.
- **Stats / Achievement Services**: Listen to goal/roadmap events (creation, completion) to update progress and unlock achievements.
- **Event Flow**:
  - `GOAL_CREATED` → possibly triggers AI roadmap suggestion (via Roadmap Service).
  - `ROADMAP_GENERATED` (AI) → user approval → `ROADMAP_APPROVED`.
  - `ROADMAP_NODE_COMPLETED` → may trigger `ACHIEVEMENT_UNLOCKED` if milestone achievement.
  - `GOAL_COMPLETED` → may trigger streak update, etc.

---
*This specification ensures that goals and roadmaps are lightweight, user‑driven, and tightly integrated with the focus loop while providing AI assistance that respects user autonomy.*