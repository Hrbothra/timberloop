// Tests for the goal analyzer — run with: node Retrieval/goalAnalyzer.test.js
import assert from 'node:assert/strict'
import {
  analyze_goal,
  assessClarity,
  assessSpecificity,
  assessMeasurability,
  assessScope,
  identifyMissingInformation,
  generateSuccessCriteria,
  generateClarificationQuestions,
} from '../Services/goalAnalyzer.js'

// Clarity levels
assert.equal(assessClarity('I want to get better at programming'), 'vague')
assert.equal(assessClarity('Read JavaScript documentation'), 'partial')
assert.equal(assessClarity('Build a React e-commerce website with payment processing'), 'clear')

// Pure helpers return values
assert.ok(assessSpecificity('I want to learn coding'))
assert.ok(assessMeasurability('Spend 10 hours per week practicing algorithms'))
assert.ok(assessScope('Learn JavaScript'))
assert.ok(Array.isArray(identifyMissingInformation('I want to get better at programming', {})))
assert.ok(Array.isArray(generateSuccessCriteria('Build a React e-commerce website with payment processing', {})))
assert.ok(Array.isArray(generateClarificationQuestions('I want to get better at programming', {})))

// Full analysis of a clear goal
const analysis = await analyze_goal({
  goalText: 'Build a React e-commerce website with payment processing',
  userId: 'test-user-123',
})
assert.equal(analysis.clarity, 'clear')
assert.ok(analysis.specificity)
assert.ok(analysis.measurability)
assert.ok(analysis.scope)
assert.ok(Array.isArray(analysis.missing_information))
assert.ok(Array.isArray(analysis.success_criteria))
assert.ok(Array.isArray(analysis.clarification_questions))

// Input validation
await assert.rejects(
  () => analyze_goal({ goalText: 'short', userId: 'test-user-123' }),
  /at least 10 characters/,
)
await assert.rejects(
  () => analyze_goal({ goalText: 'A valid goal statement', userId: '' }),
  /userId must be a non-empty string/,
)

console.log('goalAnalyzer.test.js: all checks passed')
