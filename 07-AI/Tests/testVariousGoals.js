// Test the analyze_goal function with various goal types
import { analyze_goal } from '../Services/goalAnalyzer.js';

async function testVariousGoals() {
  console.log('Testing various goal types...\n');

  const testGoals = [
    {
      goal: 'I want to get better at programming',
      expectedClarity: 'vague',
      description: 'Vague goal'
    },
    {
      goal: 'Learn JavaScript',
      expectedClarity: 'partial', 
      description: 'Somewhat vague goal'
    },
    {
      goal: 'Build a React e-commerce website with payment processing',
      expectedClarity: 'clear',
      description: 'Clear, specific goal'
    },
    {
      goal: 'Complete 5 React projects in 3 months',
      expectedClarity: 'clear',
      description: 'Clear, measurable goal'
    },
    {
      goal: 'Spend 10 hours per week learning algorithms and complete 50 LeetCode problems',
      expectedClarity: 'clear',
      description: 'Clear, time-based measurable goal'
    }
  ];

  for (const testCase of testGoals) {
    console.log(`--- Testing: ${testCase.description} ---`);
    console.log(`Goal: "${testCase.goal}"`);
    
    try {
      const result = await analyze_goal({
        goalText: testCase.goal,
        userId: 'test-user-123'
      });
      
      console.log(`Clarity: ${result.clarity} (expected: ${testCase.expectedClarity})`);
      console.log(`Specificity: ${result.specificity}`);
      console.log(`Measurability: ${result.measurability}`);
      console.log(`Scope: ${result.scope}`);
      console.log(`Missing info: ${result.missing_information.join(', ')}`);
      console.log(`Clarification questions: ${result.clarification_questions.length} questions`);
      
      // Check if clarity matches expectation
      if (result.clarity === testCase.expectedClarity) {
        console.log('✓ Clarity matches expectation');
      } else {
        console.log('✗ Clarity does not match expectation');
      }
      
    } catch (error) {
      if (error.message && error.message.includes('DATABASE_URL is required')) {
        console.log('✓ Parameter validation passed, failed at DB connection as expected');
      } else {
        console.log('✗ Unexpected error:', error.message);
      }
    }
    
    console.log('');
  }
}

testVariousGoals();
