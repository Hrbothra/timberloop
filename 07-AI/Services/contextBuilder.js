/**
 * Context Builder Service for Timberloop AI Intelligence Engine
 *
 * Responsibilities:
 * - Build canonical, versioned contexts for AI consumption
 * - Extract only relevant, minimal, structured data
 * - Apply permission filtering (current user only)
 * - Ensure deterministic output for caching and reproducibility
 * - Provide focused builders for different AI tasks
 *
 * Design Principles:
 * - Context must be relevant, minimal, structured, permission-filtered, deterministic
 * - Never send entire database to LLM
 * - Schema versioning prevents prompt logic drift
 * - All data accessed through authorized service layers
 */

import { pool } from '../../06-DATABASE/Seed-Data/db.js';
import {
  sessionQueries,
  taskQueries,
  forestQueries,
  economyQueries,
  statsQueries,
  chatQueries,
  syncQueries,
  integrityQueries,
  monkQueries,
  rankedMatchQueries
} from '../../06-DATABASE/Queries/index.js';

/**
 * Schema version for context structures.
 * Increment when context structure changes in a backward-incompatible way.
 */
export const CONTEXT_SCHEMA_VERSION = "1.0";

/**
 * Build a canonical context for goal analysis.
 * 
 * @param {Object} params - Input parameters
 * @param {string} params.goalText - The natural language goal to analyze
 * @param {string} params.userId - The ID of the user whose context to build
 * @returns {Promise<Object>} Structured context for goal analysis
 */
export async function buildGoalAnalysisContext({ goalText, userId }) {
  // Validate inputs
  if (!goalText || typeof goalText !== 'string') {
    throw new Error('goalText must be a non-empty string');
  }
  if (!userId || typeof userId !== 'string') {
    throw new Error('userId must be a non-empty string');
  }

  // Get current user profile and preferences
  const [user, preferences, recentActivity] = await Promise.all([
    getUserProfile(userId),
    getUserPreferences(userId),
    getRecentUserActivity(userId, { days: 7 })
  ]);

  return {
    schema_version: CONTEXT_SCHEMA_VERSION,
    timestamp: new Date().toISOString(),
    goal: {
      text: goalText,
      word_count: goalText.trim().split(/\s+/).length
    },
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      joinedAt: user.joinedAt,
      preferences: preferences || {}
    },
    activity: {
      recent_sessions: recentActivity.sessions || [],
      completed_tasks: recentActivity.tasks || [],
      focus_streak: recentActivity.focusStreak || 0,
      total_focus_hours: recentActivity.totalFocusHours || 0
    },
    learning_evidence: {
      sessions: recentActivity.sessions || [],
      tasks: recentActivity.tasks || [],
      assessments: [], // Placeholder for future assessment system
      resource_usage: [] // Placeholder for resource tracking
    },
    history: {
      previous_recommendations: [], // Would come from ai_recommendations table
      accepted_proposals: [],       // Would come from ai_proposals table
      rejected_proposals: []        // Would come from ai_proposals table
    }
  };
}

/**
 * Build a canonical context for roadmap generation.
 * 
 * @param {Object} params - Input parameters
 * @param {string} params.goalId - The ID of the goal to build roadmap for
 * @param {string} params.userId - The ID of the user
 * @returns {Promise<Object>} Structured context for roadmap generation
 */
export async function buildRoadmapGenerationContext({ goalId, userId }) {
  // Validate inputs
  if (!goalId || typeof goalId !== 'string') {
    throw new Error('goalId must be a non-empty string');
  }
  if (!userId || typeof userId !== 'string') {
    throw new Error('userId must be a non-empty string');
  }

  // Get goal details, user profile, preferences, and activity
  const [goal, user, preferences, recentActivity, existingRoadmap] = await Promise.all([
    getGoalById(goalId, userId), // Ensures user owns the goal
    getUserProfile(userId),
    getUserPreferences(userId),
    getRecentUserActivity(userId, { days: 14 }), // Longer lookback for roadmap planning
    getExistingRoadmap(goalId, userId) // For improvement context
  ]);

  return {
    schema_version: CONTEXT_SCHEMA_VERSION,
    timestamp: new Date().toISOString(),
    goal: {
      id: goal.id,
      title: goal.title,
      description: goal.description,
      status: goal.status,
      target_completion_date: goal.target_completion_date,
      priority: goal.priority
    },
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      joinedAt: user.joinedAt,
      preferences: preferences || {}
    },
    activity: {
      recent_sessions: recentActivity.sessions || [],
      completed_tasks: recentActivity.tasks || [],
      focus_streak: recentActivity.focusStreak || 0,
      total_focus_hours: recentActivity.totalFocusHours || 0,
      skill_evidence: extractSkillEvidence(recentActivity) // Derived skill levels
    },
    existing_roadmap: existingRoadmap || null,
    learning_evidence: {
      sessions: recentActivity.sessions || [],
      tasks: recentActivity.tasks || [],
      assessments: [],
      resource_usage: []
    },
    constraints: {
      available_time_weekly: preferences?.available_time_weekly || 0,
      preferred_session_length: preferences?.preferred_session_length || 25
    }
  };
}

/**
 * Build a canonical context for next action suggestion.
 * 
 * @param {Object} params - Input parameters
 * @param {string} params.userId - The ID of the user
 * @returns {Promise<Object>} Structured context for next action suggestion
 */
export async function buildNextActionContext({ userId }) {
  // Validate input
  if (!userId || typeof userId !== 'string') {
    throw new Error('userId must be a non-empty string');
  }

  // Get user's active goals, current roadmap, preferences, and recent activity
  const [user, preferences, activeGoals, currentRoadmap, recentActivity] = await Promise.all([
    getUserProfile(userId),
    getUserPreferences(userId),
    getActiveGoals(userId),
    getUserActiveRoadmap(userId),
    getRecentUserActivity(userId, { days: 3 }) // Short lookback for immediacy
  ]);

  // Determine which goal/roadmap to focus on
  const focusGoal = activeGoals[0] || null;
  const focusRoadmap = currentRoadmap || (focusGoal ? await getLatestRoadmapForGoal(focusGoal.id, userId) : null);

  return {
    schema_version: CONTEXT_SCHEMA_VERSION,
    timestamp: new Date().toISOString(),
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      joinedAt: user.joinedAt,
      preferences: preferences || {}
    },
    focus_goal: focusGoal ? {
      id: focusGoal.id,
      title: focusGoal.title,
      status: focusGoal.status,
      progress: calculateGoalProgress(focusGoal, recentActivity) || 0
    } : null,
    focus_roadmap: focusRoadmap ? {
      id: focusRoadmap.id,
      version: focusRoadmap.version,
      status: focusRoadmap.status,
      nodes: focusRoadmap.nodes || [],
      health: assessRoadmapHealth(focusRoadmap, recentActivity) || {}
    } : null,
    activity: {
      recent_sessions: recentActivity.sessions || [],
      completed_tasks: recentActivity.tasks || [],
      focus_streak: recentActivity.focusStreak || 0,
      total_focus_hours: recentActivity.totalFocusHours || 0,
      time_since_last_session: calculateTimeSinceLastSession(recentActivity.sessions || [])
    },
    learning_evidence: {
      sessions: recentActivity.sessions || [],
      tasks: recentActivity.tasks || [],
      assessments: [],
      resource_usage: []
    },
    constraints: {
      available_time_now: estimateAvailableTimeNow(), // Simplified - would integrate with calendar
      available_time_weekly: preferences?.available_time_weekly || 0,
      preferred_session_length: preferences?.preferred_session_length || 25
    },
    history: {
      recent_recommendations: [], // Last 5 recommendations
      recent_outcomes: []         // Outcomes of recent actions
    }
  };
}

/**
 * Build a canonical context for roadmap analysis/health check.
 * 
 * @param {Object} params - Input parameters
 * @param {string} params.roadmapId - The ID of the roadmap to analyze
 * @param {string} params.userId - The ID of the user (for permission check)
 * @returns {Promise<Object>} Structured context for roadmap analysis
 */
export async function buildRoadmapAnalysisContext({ roadmapId, userId }) {
  // Validate inputs
  if (!roadmapId || typeof roadmapId !== 'string') {
    throw new Error('roadmapId must be a non-empty string');
  }
  if (!userId || typeof userId !== 'string') {
    throw new Error('userId must be a non-empty string');
  }

  // Get roadmap with ownership verification, plus recent activity
  const [roadmap, user, recentActivity] = await Promise.all([
    getRoadmapById(roadmapId, userId), // Ensures user owns the roadmap
    getUserProfile(userId),
    getRecentUserActivity(userId, { days: 7 })
  ]);

  return {
    schema_version: CONTEXT_SCHEMA_VERSION,
    timestamp: new Date().toISOString(),
    roadmap: {
      id: roadmap.id,
      goal_id: roadmap.goal_id,
      version: roadmap.version,
      status: roadmap.status,
      nodes: roadmap.nodes || [],
      created_at: roadmap.created_at,
      updated_at: roadmap.updated_at
    },
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      joinedAt: user.joinedAt
    },
    activity: {
      recent_sessions: recentActivity.sessions || [],
      completed_tasks: recentActivity.tasks || [],
      focus_streak: recentActivity.focusStreak || 0,
      total_focus_hours: recentActivity.totalFocusHours || 0
    },
    learning_evidence: {
      sessions: recentActivity.sessions || [],
      tasks: recentActivity.tasks || [],
      assessments: [],
      resource_usage: []
    }
  };
}

/**
 * Helper: Get user profile with basic info.
 */
async function getUserProfile(userId) {
  const user = await pool.queryOne(
    `SELECT id, email, display_name as displayName, created_at as joinedAt
     FROM users WHERE id = $1`,
    [userId]
  );

  if (!user) {
    throw new Error(`User not found: ${userId}`);
  }

  return user;
}

/**
 * Helper: Get user preferences.
 */
async function getUserPreferences(userId) {
  const prefs = await pool.queryOne(
    `SELECT available_time_weekly, preferred_session_length, learning_style
     FROM user_preferences WHERE user_id = $1`,
    [userId]
  );

  return prefs || null;
}

/**
 * Helper: Get recent user activity (sessions, tasks).
 */
async function getRecentUserActivity(userId, { days = 7 } = {}) {
  const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const [sessions, tasks] = await Promise.all([
    pool.queryMany(
      `SELECT id, outcome, focus_minutes, started_at, ended_at, created_at
       FROM focus_sessions 
       WHERE user_id = $1 AND started_at >= $2
       ORDER BY started_at DESC`,
      [userId, sinceDate]
    ),
    pool.queryMany(
      `SELECT id, title, status, completed_at, tracked_minutes, labels
       FROM tasks 
       WHERE user_id = $1 AND completed_at >= $2
       ORDER BY completed_at DESC`,
      [userId, sinceDate]
    )
  ]);

  // Calculate derived metrics
  const focusStreak = calculateFocusStreak(sessions);
  const totalFocusHours = sessions.reduce((sum, s) => sum + (s.focus_minutes || 0), 0) / 60;

  return {
    sessions: sessions.map(s => ({
      id: s.id,
      outcome: s.outcome,
      focus_minutes: s.focus_minutes,
      started_at: s.started_at,
      ended_at: s.ended_at,
      created_at: s.created_at
    })),
    tasks: tasks.map(t => ({
      id: t.id,
      title: t.title,
      status: t.status,
      completed_at: t.completed_at,
      tracked_minutes: t.tracked_minutes,
      labels: t.labels || []
    })),
    focusStreak,
    totalFocusHours
  };
}

/**
 * Helper: Calculate focus streak from sessions.
 */
function calculateFocusStreak(sessions) {
  if (!sessions || sessions.length === 0) return 0;

  // Sort by date descending (most recent first)
  const sorted = [...sessions].sort((a, b) => 
    new Date(b.started_at) - new Date(a.started_at)
  );

  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (const session of sorted) {
    const sessionDate = new Date(session.started_at);
    sessionDate.setHours(0, 0, 0, 0);
    
    const diffTime = Math.abs(today - sessionDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays <= streak + 1 && session.outcome !== 'failed') {
      streak++;
    } else {
      break; // Streak broken
    }
  }

  return streak;
}

/**
 * Helper: Get user's active goals.
 */
async function getActiveGoals(userId) {
  // This would query a goals table - placeholder for now
  // In implementation, this would query the goals table
  return [];
}

/**
 * Helper: Get user's active roadmap.
 */
async function getUserActiveRoadmap(userId) {
  // This would query roadmaps table - placeholder for now
  return null;
}

/**
 * Helper: Get goal by ID with ownership verification.
 */
async function getGoalById(goalId, userId) {
  // This would query goals table - placeholder for now
  // Would include WHERE user_id = $1 for ownership check
  return null;
}

/**
 * Helper: Get existing roadmap for a goal.
 */
async function getExistingRoadmap(goalId, userId) {
  // This would query roadmaps table - placeholder for now
  return null;
}

/**
 * Helper: Get latest roadmap for a goal.
 */
async function getLatestRoadmapForGoal(goalId, userId) {
  // This would query roadmaps table - placeholder for now
  return null;
}

/**
 * Helper: Get roadmap by ID with ownership verification.
 */
async function getRoadmapById(roadmapId, userId) {
  // This would query roadmaps table - placeholder for now
  return null;
}

/**
 * Helper: Extract skill evidence from recent activity.
 * This would analyze sessions/tasks to infer skill levels.
 */
function extractSkillEvidence(recentActivity) {
  // Placeholder implementation - would be more sophisticated
  return {
    focus_ability: recentActivity.focusStreak > 5 ? 'strong' : 
                   recentActivity.focusStreak > 2 ? 'developing' : 'beginning',
    consistency: recentActivity.totalFocusHours > 10 ? 'consistent' : 'inconsistent'
  };
}

/**
 * Helper: Calculate goal progress based on goal and recent activity.
 */
function calculateGoalProgress(goal, recentActivity) {
  // Placeholder - would be more sophisticated in implementation
  // Could look at completion of related tasks, session outcomes, etc.
  return 0;
}

/**
 * Helper: Assess roadmap health based on roadmap and recent activity.
 */
function assessRoadmapHealth(roadmap, recentActivity) {
  // Placeholder - would be more sophisticated
  return {
    progress_rate: 'unknown',
    bottleneck_nodes: [],
    strengths: [],
    risks: []
  };
}

/**
 * Helper: Estimate available time right now (simplified).
 * In reality, this would integrate with calendar API or user input.
 */
function estimateAvailableTimeNow() {
  // Simplified - returns a default value
  // Real implementation would check calendar, time of day, etc.
  return 25; // minutes
}