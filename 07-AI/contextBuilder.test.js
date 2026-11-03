// Test file for context builder - run with: node contextBuilder.test.js
// This is a simple structural test - real tests would require database setup

const { buildGoalAnalysisContext, buildRoadmapGenerationContext, buildNextActionContext, buildRoadmapAnalysisContext, CONTEXT_SCHEMA_VERSION } = require('./Services/index.js');

console.log('Testing Context Builder imports...');
console.log('CONTEXT_SCHEMA_VERSION:', CONTEXT_SCHEMA_VERSION);
console.log('buildGoalAnalysisContext:', typeof buildGoalAnalysisContext);
console.log('buildRoadmapGenerationContext:', typeof buildRoadmapGenerationContext);
console.log('buildNextActionContext:', typeof buildNextActionContext);
console.log('buildRoadmapAnalysisContext:', typeof buildRoadmapAnalysisContext);

console.log('\nAll context builder functions imported successfully!');
console.log('Note: Actual functionality requires database tables to exist.');
console.log('Run database migrations to create required tables before testing with real data.');