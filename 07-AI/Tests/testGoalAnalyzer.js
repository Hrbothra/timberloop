// Test the pure functions in goalAnalyzer.js without database dependency
import { 
  assessClarity, 
  assessSpecificity, 
  assessMeasurability, 
  assessScope,
  identifyMissingInformation,
  generateSuccessCriteria,
  generateClarificationQuestions
} from '../Services/goalAnalyzer.js';

console.log('Testing goal analyzer pure functions...');

// Test assessClarity
console.log('\n--- assessClarity ---');
console.log('Vague goal:', assessClarity('I want to get better at programming'));
console.log('Clear goal:', assessClarity('Build a React e-commerce website with payment processing'));
console.log('Partial goal:', assessClarity('Learn JavaScript'));

// Test assessSpecificity
console.log('\n--- assessSpecificity ---');
console.log('Low specificity:', assessSpecificity('I want to learn coding'));
console.log('Medium specificity:', assessSpecificity('I want to learn React'));
console.log('High specificity:', assessSpecificity('Build a React e-commerce website with Stripe payment integration, user authentication, and product catalog'));

// Test assessMeasurability
console.log('\n--- assessMeasurability ---');
console.log('Low measurability:', assessMeasurability('I want to understand machine learning'));
console.log('Medium measurability:', assessMeasurability('I want to build 3 React projects'));
console.log('High measurability:', assessMeasurability('Spend 10 hours per week practicing algorithms and complete 50 LeetCode problems'));

// Test assessScope
console.log('\n--- assessScope ---');
console.log('Broad scope:', assessScope('I want to become an expert in everything related to web development'));
console.log('Narrow scope:', assessScope('I want to learn the basics of HTML tags'));
console.log('Medium scope:', assessScope('I want to build a personal portfolio website'));

// Test identifyMissingInformation
console.log('\n--- identifyMissingInformation ---');
console.log('Missing info for vague goal:', identifyMissingInformation('I want to learn programming'));
console.log('Missing info for somewhat clear goal:', identifyMissingInformation('I want to build a website'));

// Test generateSuccessCriteria
console.log('\n--- generateSuccessCriteria ---');
console.log('Success criteria for time-based goal:', generateSuccessCriteria('Spend 10 hours per week learning React'));
console.log('Success criteria for quantity-based goal:', generateSuccessCriteria('Build 5 React projects'));
console.log('Success criteria for vague goal:', generateSuccessCriteria('I want to get better at JavaScript'));

// Test generateClarificationQuestions
console.log('\n--- generateClarificationQuestions ---');
console.log('Clarification questions for vague goal:', generateClarificationQuestions('I want to learn programming'));
console.log('Clarification questions for missing tech:', generateClarificationQuestions('I want to build a website'));
console.log('Clarification questions for missing timeframe:', generateClarificationQuestions('I want to learn React'));

console.log('\nAll pure function tests completed successfully!');
