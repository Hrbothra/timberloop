// Test the analyze_goal function (will fail on DB but we can see if it gets past parameter validation)
import { analyze_goal } from '../Services/goalAnalyzer.js';

async function testAnalyzeGoal() {
  console.log('Testing analyze_goal function...');

  // Test with valid parameters
  try {
    const result = await analyze_goal({
      goalText: 'I want to learn React to build web applications',
      userId: 'test-user-123'
    });
    console.log('Success:', result);
  } catch (error) {
    // Expected to fail due to DB connection, but we can see if it got past validation
    if (error.message && error.message.includes('DATABASE_URL is required')) {
      console.log('✓ Parameter validation passed, failed at DB connection as expected');
    } else if (error.message && error.message.includes('goalText must be')) {
      console.log('✗ Parameter validation failed:', error.message);
    } else {
      console.log('? Unexpected error:', error.message);
    }
  }

  // Test with invalid parameters
  try {
    await analyze_goal({
      goalText: 'short', // Too short
      userId: 'test-user-123'
    });
    console.log('✗ Should have failed validation for short goalText');
  } catch (error) {
    if (error.message && error.message.includes('goalText must be at least 10 characters')) {
      console.log('✓ Correctly rejected short goalText');
    } else {
      console.log('? Unexpected error for short goalText:', error.message);
    }
  }

  try {
    await analyze_goal({
      goalText: 'I want to learn React to build web applications',
      userId: '' // Empty userId
    });
    console.log('✗ Should have failed validation for empty userId');
  } catch (error) {
    if (error.message && error.message.includes('userId must be a non-empty string')) {
      console.log('✓ Correctly rejected empty userId');
    } else {
      console.log('? Unexpected error for empty userId:', error.message);
    }
  }

  console.log('\nanalyze_goal function tests completed!');
}

testAnalyzeGoal();
