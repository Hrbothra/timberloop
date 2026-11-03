/**
 * Goal Analyzer Service for Timberloop AI Intelligence Engine
 *
 * Implements analyze_goal() function as specified in the requirements.
 * 
 * Takes a natural-language goal and user context, returns structured analysis
 * including clarity, specificity, measurability, scope, missing information,
 * success criteria, and clarification questions.
 * 
 * Does NOT fabricate missing information - reports what is actually missing.
 */

/**
 * Analyze a goal in natural language.
 * 
 * @param {Object} params - Input parameters
 * @param {string} params.goalText - The natural language goal to analyze
 * @param {string} params.userId - The ID of the user (for context)
 * @param {Object} [params.additionalContext] - Additional context from context builder
 * @returns {Promise<Object>} Structured goal analysis
 */
export async function analyze_goal({ goalText, userId, additionalContext = {} }) {
  // Validate inputs
  if (!goalText || typeof goalText !== 'string') {
    throw new Error('goalText must be a non-empty string');
  }
  if (!userId || typeof userId !== 'string') {
    throw new Error('userId must be a non-empty string');
  }

  // Trim and validate goal text
  const cleanedGoalText = goalText.trim();
  if (cleanedGoalText.length < 10) {
    throw new Error('goalText must be at least 10 characters long');
  }

  // Perform goal analysis
  const analysis = {
    clarity: assessClarity(cleanedGoalText),
    specificity: assessSpecificity(cleanedGoalText),
    measurability: assessMeasurability(cleanedGoalText),
    scope: assessScope(cleanedGoalText),
    missing_information: identifyMissingInformation(cleanedGoalText, additionalContext),
    success_criteria: generateSuccessCriteria(cleanedGoalText, additionalContext),
    clarification_questions: generateClarificationQuestions(cleanedGoalText, additionalContext)
  };

  return analysis;
}

/**
 * Assess goal clarity (vague, partial, clear).
 * 
 * @param {string} goalText - The goal text to assess
 * @returns {'vague'|'partial'|'clear'} Clarity level
 */
export function assessClarity(goalText) {
  const textLower = goalText.toLowerCase();
  
  // Check for vague language patterns (more sophisticated)
  const vaguePatterns = [
    /\bget better\b/, /\bimprove\b/, /\blearn\b(?!\s+(how|to|about|\w+\s+\w+))/, // learn without specific what/how
    /\bunderstand\b(?!\s+(how|to|basics|fundamentals))/, // understand without specific what
    /\bget good at\b/, /\bbecome\b(?!\s+(a\s+|an\s+|certified|licensed))/, // become without specific what
    /\bmore\b(?!\s+\d+)/, /\bless\b(?!\s+\d+)/, /\bsomewhat\b/, /\bkind of\b/, /\bsort of\b/
  ];
  
  const vagueCount = vaguePatterns.filter(pattern => pattern.test(textLower)).length;
  
  // Check for specific action language
  const specificPatterns = [
    /\b(build|create|design|implement|deploy|launch)\b/, // Creation actions
    /\b(write|code|program|develop|construct|produce)\b/, // Development actions
    /\b(achieve|reach|attain|complete|finish)\b/, // Completion actions
    /\b(pass|certify|license|graduate)\b/, // Certification actions
    /\b(get|obtain|secure|land)\s+(a\s+|an\s+)?(job|position|role|title|promotion|client|contract)\b/, // Career actions
    /\b(start|launch|found|establish)\s+(a\s+|an\s+)?(business|company|startup|organization)\b/ // Entrepreneurship actions
  ];
  
  const specificCount = specificPatterns.filter(pattern => pattern.test(textLower)).length;
  
  // Check for measurable outcomes (more precise)
  const measurablePatterns = [
    /\b\d+\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\s*(per\s+|a\s+|each\s+|every\s+)?(day|week|month|year)\b/, // Time rates
    /\b\d+\s*(days?|weeks?|months?|years?)\s*(to\s+|in\s+|within|before\s+|by\s+)\b/, // Timeframes
    /\b\d+\s*(projects?|apps?|websites?|games?|exercises?|problems?|lessons?|tutorials?|courses?|books?|chapters?)\b/, // Quantities
    /\b\d+\s*%/, // Percentages
    /\b\d+\s*(points?|score|rating|level|rank|tier)\b/, // Scores/levels
    /\btop\s*\d+\s*(percent|%)/, // Top percent
    /\b(first|second|third|\d+th)\s+(place|position|rank)\b/, // Placement
    /\b(pass|complete|finish)\s+(the\s+)?(course|exam|test|certification|program)\b/, // Completion of specific things
    /\b(build|create|deploy|launch|release|ship)\s+(an?\s+)?(app|application|website|software|product|service|platform)\b/ // Creation of specific things
  ];
  
  const hasMeasurable = measurablePatterns.some(pattern => pattern.test(textLower));
  
  // Determine clarity level
  if (vagueCount > 0 && specificCount === 0 && !hasMeasurable) {
    return 'vague';
  } else if (specificCount > 0 || hasMeasurable) {
    return 'clear';
  } else {
    return 'partial';
  }
}

/**
 * Assess goal specificity (low, medium, high).
 * 
 * @param {string} goalText - The goal text to assess
 * @returns {'low'|'medium'|'high'} Specificity level
 */
export function assessSpecificity(goalText) {
  const textLower = goalText.toLowerCase();
  
  // Check for domain/technology specificity with context
  const domainPatterns = [
    /\b(javascript|typescript|node\.?js|react|angular|vue|svelte)\b/, // JS ecosystem
    /\b(python|django|flask|fastapi|pytorch|tensorflow)\b/, // Python ecosystem
    /\b(java|spring|spring\s+boot|maven|gradle)\b/, // Java ecosystem
    /\b(c#|\.net|asp\.net|entity\s+framework)\b/, // .NET ecosystem
    /\b(c\+\+|cmake|boost|qt)\b/, // C++ ecosystem
    /\b(ruby|rails|sinatra)\b/, // Ruby ecosystem
    /\b(php|laravel|symfony|wordpress)\b/, // PHP ecosystem
    /\b(swift|objective\-c|cocoapods)\b/, // iOS/Mac ecosystem
    /\b(kotlin|android\s+studio|jetpack)\b/, // Android ecosystem
    /\b(html5?|css3?|sass|scss|tailwind|bootstrap)\b/, // Web fundamentals
    /\b(sql|nosql|mongodb|postgresql|mysql|redis|elasticsearch)\b/, // Databases
    /\b(aws|azure|gcp|cloud\s+computing)\b/, // Cloud platforms
    /\b(docker|kubernetes|devops|ci\/cd)\b/, // DevOps
    /\b(machine\s+learning|deep\s+learning|ai|data\s+science|analytics)\b/, // ML/AI
    /\b(cybersecurity|network\s+security|information\s+security)\b/, // Security
    /\b(game\s+development|unity|unreal\s+engine|godot)\b/, // Game dev
    /\b(mobile\s+development|ios|android|react\s+native|flutter)\b/ // Mobile dev
  ];
  
  const domainMatches = domainPatterns.filter(pattern => pattern.test(textLower));
  
  // Check for specific outcomes or targets with context
  const outcomePatterns = [
    /\b(job|position|role|title|promotion|raise|salary|bonus|equity)\s+(at|in|for|with)\s+\w+/, // Specific job context
    /\b(freelance|consulting|contract|business|startup|company|llc|inc\.?)\s+(for|as|in|building)\s+\w+/, // Business context
    /\b(app|website|software|product|service|platform|api|sdk|library|framework|tool)\s+(for|that\s+does|that\s+helps|that\s+enables)\s+\w+/, // Product context
    /\b(certification|license|degree|diploma|badge|credential)\s+(in|for|from|of)\s+\w+/, // Credential context
    /\b(competition|contest|hackathon|olympiad|championship)\s+(for|in|about|on)\s+\w+/, // Event context
    /\b(open\s+source|github|npm|pypi|maven|nuget)\s+(project|repository|package|library)\s+(for|about|in)\s+\w+/ // OSS context
  ];
  
  const outcomeMatches = outcomePatterns.filter(pattern => pattern.test(textLower));
  
  // Check for specific metrics or targets with context
  const metricPatterns = [
    /\b\d+\s*(hours?|hrs?)\s*(per\s+|a\s+|each\s+|every\s+)?(day|week|month)\s+(to\s+|for\s+|in\s+|learning|practicing|studying|coding)\b/, // Time commitment with context
    /\b\d+\s*(days?|weeks?|months?)\s*(to\s+|in\s+|within|before\s+|by\s+)\s+(learn|master|build|create|achieve|complete)\b/, // Duration with action
    /\b\d+\s*(projects?|apps?|websites?|games?)\s+(to\s+|in\s+|within|before\s+|by\s+)\s+(build|create|develop|launch|deploy)\b/, // Quantity with action
    /\b\d+\s*%\s*(improvement|increase|growth|reduction|savings|efficiency|accuracy|precision|recall)\b/, // Percentage with context
    /\b\d+\s*(points?|score|rating|level|rank|tier)\s+(in|on|for|of|achieved|earned|reached)\b/, // Score with context
    /\btop\s*\d+\s*(percent|%)\s+(in|of|for|on)\s+\w+/, // Top percent with context
    /\b(first|second|third|\d+th)\s+(place|position|rank)\s+(in|at|for|of)\s+\w+/, // Placement with context
    /\b(build|create|deploy|launch|release|ship)\s+(an?\s+)?(app|application|website|software|product|service|platform)\s+(that\s+|which\s+|with\s+|for\s+|used\s+by)\s+\w+/ // Creation with context
  ];
  
  const metricMatches = metricPatterns.filter(pattern => pattern.test(textLower));
  
  // Count total specificity indicators
  const totalMatches = domainMatches.length + outcomeMatches.length + metricMatches.length;
  
  // Determine specificity level
  if (totalMatches >= 3) {
    return 'high';
  } else if (totalMatches >= 1) {
    return 'medium';
  } else {
    return 'low';
  }
}

/**
 * Assess goal measurability (low, medium, high).
 * 
 * @param {string} goalText - The goal text to assess
 * @returns {'low'|'medium'|'high'} Measurability level
 */
export function assessMeasurability(goalText) {
  const textLower = goalText.toLowerCase();
  
  // Direct measurement indicators with context
  const directPatterns = [
    /\b(measure|track|monitor|log|record)\s+(progress|metrics|kpis|data|results|outcomes)\b/,
    /\b(quantify|calculate|compute|tabulate|summarize)\s+(results|data|metrics|outcomes)\b/,
    /\b(analyze|review|examine|evaluate|assess)\s+(performance|progress|results|metrics)\b/,
    /\b(average|mean|median|mode|sum|total|count|frequency|rate|ratio|percentage)\s+(of|for|in)\s+\w+/,
    /\b(trend|pattern|correlation|regression|forecast|predict|project)\s+(data|metrics|results)\b/
  ];
  
  const directCount = directPatterns.filter(pattern => pattern.test(textLower)).length;
  
  // Time-based measurement with context
  const timePatterns = [
    /\b\d+\s*(hours?|hrs?)\s*(per\s+|a\s+|each\s+|every\s+)?(day|week|month|year)\s+(spent|dedicated|allocated|invested)\b/,
    /\b\d+\s*(days?|weeks?|months?|years?)\s*(to\s+|in\s+|within|before\s+|by\s+|until)\s+(learn|master|complete|finish|achieve|build|create)\b/,
    /\b\d+\s*(minutes?|mins?)\s*(per\s+|a\s+|each\s+|every\s+)?(session|day|week)\s+(practice|study|code|review)\b/
  ];
  
  const timeMatches = timePatterns.filter(pattern => pattern.test(textLower));
  
  // Quantity-based measurement with context
  const quantityPatterns = [
    /\b\d+\s*(projects?|apps?|websites?|games?|exercises?|problems?|lessons?|tutorials?|courses?|books?|chapters?|modules?|units?)\s+(completed|finished|built|created|deployed|launched|shipped|finished|mastered)\b/,
    /\b\d+\s*(lines?\s+of\s+code|functions?|classes?|modules?|components?)\s+(written|created|added|modified|deleted)\b/,
    /\b\d+\s*(pull\s+requests?|commits?|pushes?|merges?|deployments?|releases?)\b/,
    /\b\d+\s*(tests?|test\s+cases?|assertions?)\s+(written|created|added|passed|failed)\b/,
    /\b\d+\s*(bugs?|issues?|tickets?|defects?)\s+(fixed|resolved|closed|addressed)\b/
  ];
  
  const quantityMatches = quantityPatterns.filter(pattern => pattern.test(textLower));
  
  // Achievement-based measurement with context
  const achievementPatterns = [
    /\b(pass|complete|finish|graduate|certify|license)\s+(the\s+)?(course|exam|test|certification|program|degree|diploma|badge|credential)\s+(in|for|on|with)\s+\w+/,
    /\b(achieve|reach|attain|earn|win|secure|obtain)\s+(level\s+)?\d+\s*(in|on|for|of)\s+\w+/,
    /\b(build|create|design|develop|deploy|launch|release|ship)\s+(an?\s+)?(app|application|website|software|product|service|platform|api|sdk|library|framework|tool)\s+(that\s+|which\s+|with\s+|for\s+|used\s+by|serving)\s+\w+/,
    /\b(write|publish|author|create)\s+(an?\s+)?(article|blog\s+post|paper|research\s+study|case\s+study|whitepaper|ebook|book|chapter)\s+(about|on|for|in)\s+\w+/,
    /\b(speak|present|talk|demo|showcase)\s+(at|in|for|during)\s+(conference|meetup|webinar|workshop|seminar|event)\s+(about|on|for|in)\s+\w+/,
    /\b(teach|mentor|train|coach|instruct)\s+(others?|peers?|colleagues?|students?|junior\s+developers?)\s+(in|on|for|about)\s+\w+/
  ];
  
  const achievementMatches = achievementPatterns.filter(pattern => pattern.test(textLower));
  
  // Calculate total measurability indicators
  const totalMatches = directCount + timeMatches.length + quantityMatches.length + achievementMatches.length;
  
  // Determine measurability level
  if (totalMatches >= 3) {
    return 'high';
  } else if (totalMatches >= 1) {
    return 'medium';
  } else {
    return 'low';
  }
}

/**
 * Assess goal scope (narrow, medium, broad).
 * 
 * @param {string} goalText - The goal text to assess
 * @returns {'narrow'|'medium'|'broad'} Scope level
 */
export function assessScope(goalText) {
  const textLower = goalText.toLowerCase();
  
  // Broad scope indicators
  const broadPatterns = [
    /\b(everything|all|comprehensive|complete|mastery|expert|guru|ninja|rockstar|professional)\b/i,
    /\b(career|lifelong|forever|always|never|ongoing|continuous)\b/i,
    /\b(full\s+stack|end.to.end|whole\s+process|entire\s+lifecycle)\b/i,
    /\b(learn|understand|master)\s+(everything|all|the\s+entire\s+|the\s+whole\s+)\s+\w+/i
  ];
  
  const broadCount = broadPatterns.filter(pattern => pattern.test(textLower)).length;
  
  // Narrow scope indicators
  const narrowPatterns = [
    /\b(basics|fundamentals|introduction|getting\s+started|beginner|starter|first|initial|entry\s+level)\b/i,
    /\b(specific|particular|just|only|simply|merely)\b/i,
    /\b(one|single|a\s+)\s+(concept|topic|feature|function|module|component)\b/i
  ];
  
  const narrowCount = narrowPatterns.filter(pattern => pattern.test(textLower)).length;
  
  // Check for time-bound scope (often indicates narrower scope)
  const timeBoundPatterns = [
    /\b\d+\s*(days?|weeks?|months?|years?)\s*(to\s+|in\s+|within|before\s+|by\s+|until)\b/i,
    /\bby\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    /\bby\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
    /\bbefore\s+(the\s+)?end\s+of\s+(the\s+)?(month|year|quarter)\b/i,
    /\b\d+\s*(hours?|hrs?)\s*(per\s+|a\s+|each\s+|every\s+)?(day|week|month|year)\s+(to\s+|in\s+|within|before\s+|by\s+)\b/i
  ];
  
  const timeBoundMatches = timeBoundPatterns.filter(pattern => pattern.test(textLower));
  
  // Determine scope
  if (broadCount > 0 && narrowCount === 0 && timeBoundMatches.length === 0) {
    return 'broad';
  } else if (narrowCount > 0 || timeBoundMatches.length > 0) {
    return 'narrow';
  } else {
    return 'medium';
  }
}

/**
 * Identify missing information in the goal.
 * 
 * @param {string} goalText - The goal text to analyze
 * @param {Object} additionalContext - Additional context from context builder
 * @returns {string[]} Array of missing information items
 */
export function identifyMissingInformation(goalText, additionalContext = {}) {
  const missing = [];
  const textLower = goalText.toLowerCase();
  
  // Check for missing technology/domain
  const techPatterns = [
    /\b(javascript|typescript|node\.?js|react|angular|vue|svelte)\b/,
    /\b(python|django|flask|fastapi|pytorch|tensorflow)\b/,
    /\b(java|spring|spring\s+boot|maven|gradle)\b/,
    /\b(c#|\.net|asp\.net|entity\s+framework)\b/,
    /\b(c\+\+|cmake|boost|qt)\b/,
    /\b(ruby|rails|sinatra)\b/,
    /\b(php|laravel|symfony|wordpress)\b/,
    /\b(swift|objective\-c|cocoapods)\b/,
    /\b(kotlin|android\s+studio|jetpack)\b/,
    /\b(html5?|css3?|sass|scss|tailwind|bootstrap)\b/,
    /\b(sql|nosql|mongodb|postgresql|mysql|redis|elasticsearch)\b/,
    /\b(aws|azure|gcp|cloud\s+computing)\b/,
    /\b(docker|kubernetes|devops|ci\/cd)\b/,
    /\b(machine\s+learning|deep\s+learning|ai|data\s+science|analytics)\b/,
    /\b(cybersecurity|network\s+security|information\s+security)\b/,
    /\b(game\s+development|unity|unreal\s+engine|godot)\b/,
    /\b(mobile\s+development|ios|android|react\s+native|flutter)\b/
  ];
  
  const hasTech = techPatterns.some(pattern => pattern.test(textLower));
  if (!hasTech) {
    missing.push('target technology stack or domain');
  }
  
  // Check for missing deadline or timeframe
  const timePatterns = [
    /\b\d+\s*(days?|weeks?|months?|years?)\b/,
    /\bby\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/,
    /\bby\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/,
    /\bbefore\s+(the\s+)?end\s+of\s+(the\s+)?(month|year|quarter)/,
    /\bwithin\s+\d+\s*(days?|weeks?|months?)\b/,
    /\bin\s+\d+\s*(days?|weeks?|months?)\b/,
    /\b\d+\s*(hours?|hrs?)\s*(per\s+|a\s+|each\s+|every\s+)?(day|week|month|year)\b/,
    /\b(daily|weekly|monthly)\s+(practice|study|work|learning|training)\b/
  ];
  
  const hasTimeframe = timePatterns.some(pattern => pattern.test(goalText));
  if (!hasTimeframe) {
    missing.push('deadline or timeframe');
  }
  
  // Check for missing current skill level
  const skillPatterns = [
    /\bbeginner\b/, /\bintermediate\b/, /\badvanced\b/, /\bexpert\b/, /\bnovice\b/,
    /\bfamiliar\s+with\b/, /\bknow\b(?!\s+(how|to|what|why))/i, // know without what/how/why
    /\bexperience\s+with\b/, /\bused\b/, /\bworked\s+with\b/, /\btaught\b/,
    /\b\d+\s*(years?|months?)\s*(of\s+|with\s+|in)\s+\w+/ // X years experience
  ];
  
  const hasSkillLevel = skillPatterns.some(pattern => pattern.test(textLower));
  if (!hasSkillLevel) {
    missing.push('current skill level');
  }
  
  // Check for missing success criteria or outcome
  const outcomePatterns = [
    /\b(job|position|role|title|promotion|raise|salary|bonus|equity)\b/i,
    /\b(freelance|consulting|contract|client|project|work)\b/i,
    /\b(app|website|software|product|service|platform|api|sdk|library|framework|tool)\b/i,
    /\b(certification|license|degree|diploma|badge|credential)\b/i,
    /\b(build|create|design|develop|deploy|launch|release|ship|make|construct|produce)\b/i,
    /\b(pass|complete|finish|achieve|reach|attain|earn|win|secure|obtain)\b/i,
    /\b(solve|fix|address|resolve|handle|manage|improve|optimize|enhance)\b/i
  ];
  
  const hasOutcome = outcomePatterns.some(pattern => pattern.test(textLower));
  if (!hasOutcome) {
    missing.push('clear success criteria or outcome');
  }
  
  // Check for missing motivation or purpose (sometimes helpful)
  const purposePatterns = [
    /\bbecause\b/, /\bso\s+that\b/, /\bin\s+order\s+to\b/, /\bto\b(?!\s+(build|create|learn|understand|master|achieve|obtain|secure|get|find))\b/i, // 'to' not followed by action verb
    /\bfor\s+the\s+purpose\s+of\b/, /\bto\s+be\s+able\s+to\b/, /\bto\s+enable\b/, /\bto\s+allow\b/, /\bwith\s+the\s+goal\s+of\b/
  ];
  
  const hasPurpose = purposePatterns.some(pattern => pattern.test(textLower));
  // Not required, so don't add to missing
  
  return missing;
}

/**
 * Generate success criteria based on the goal.
 * 
 * @param {string} goalText - The goal text
 * @param {Object} additionalContext - Additional context
 * @returns {string[]} Array of success criteria
 */
export function generateSuccessCriteria(goalText, additionalContext = {}) {
  const criteria = [];
  const textLower = goalText.toLowerCase();
  
  // If goal already has measurable outcomes, derive criteria from them
  // Otherwise, suggest generic measurable outcomes
  
  // Check for time-based goals
  const timeMatch = goalText.match(/\b(\d+)\s*(hours?|hrs?|days?|weeks?|months?)\s*(per\s+|a\s+|each\s+|every\s+)?(day|week|month|year|to\s+|in\s+|within|before\s+|by\s+)/i);
  if (timeMatch) {
    const [, amount, unit] = timeMatch;
    if (amount !== undefined && unit !== undefined) {
      criteria.push(`Spend ${amount} ${unit} per week focused on goal-related activities`);
    } else {
      // Fallback if regex didn't capture as expected
      criteria.push('Allocate regular time each week for goal-related activities');
    }
  }
  
  // Check for quantity-based goals
  const quantityMatch = goalText.match(/\b(\d+)\s*(projects?|apps?|websites?|games?|exercises?|problems?|lessons?|tutorials?|courses?|books?|chapters?)\s*(to\s+|within\s+|in\s+|by\s+|before\s+|after\s+|per\s+|a\s+|each\s+|every\s+)?(day|week|month|year)?/i);
  if (quantityMatch) {
    const [, amount, item] = quantityMatch;
    if (amount !== undefined && item !== undefined) {
      criteria.push(`Complete ${amount} ${item} related to the goal`);
    } else {
      criteria.push('Complete specific, measurable deliverables related to the goal');
    }
  }
  
  // Check for proficiency-based goals
  const proficiencyMatch = goalText.match(/\b(level\s+)?(\d+)\s*(proficiency|skill|ability|expertise|mastery)\b/i);
  if (proficiencyMatch) {
    const [, level] = proficiencyMatch;
    if (level !== undefined) {
      criteria.push(`Achieve level ${level} proficiency in the target skill area`);
    } else {
      criteria.push('Demonstrate measurable skill improvement through assessments or projects');
    }
  }
  
  // Check for job/career goals
  const careerPatterns = [
    /\b(job|position|role|title|promotion|raise|salary|bonus|equity)\s+(at|in|for|with|at\s+a\s+|at\s+an\s+)\s+\w+/i,
    /\b(freelance|consulting|contract|business|startup|company|llc|inc\.?)\s+(for|as|in|building|starting|launching)\s+\w+/i
  ];
  
  const hasCareerGoal = careerPatterns.some(pattern => pattern.test(goalText));
  if (hasCareerGoal) {
    criteria.push('Obtain a job, promotion, or freelance opportunity in the target field');
    criteria.push('Receive positive feedback or performance review related to goal skills');
  }
  
  // Check for project/product goals
  const productPatterns = [
    /\b(app|website|software|product|service|platform|api|sdk|library|framework|tool)\s+(that\s+|which\s+|with\s+|for\s+|used\s+by|serving|helping|solving)\s+\w+/i,
    /\b(build|create|design|implement|deploy|launch|release|ship|make|construct|produce)\s+(an?\s+)?(app|application|website|software|product|service|platform|api|sdk|library|framework|tool)\b/i
  ];
  
  const hasProductGoal = productPatterns.some(pattern => pattern.test(goalText));
  if (hasProductGoal) {
    criteria.push('Build and deploy a working product or project related to the goal');
    criteria.push('Receive user feedback or validation on the created work');
  }
  
  // Check for learning/education goals
  const learningPatterns = [
    /\b(course|tutorial|lesson|book|guide|resource|training|program|certification|license|degree|diploma|badge|credential)\s+(in|on|for|of|about|related\s+to)\s+\w+/i,
    /\b(learn|study|master|understand|become\s+proficient\s+in|gain\s+expertise\s+in|develop\s+skills\s+in)\s+\w+/i,
    /\b(pass|complete|finish|achieve|earn|obtain|secure)\s+(certification|license|degree|diploma|badge|credential)\s+(in|for|on|from)\s+\w+/i
  ];
  
  const hasLearningGoal = learningPatterns.some(pattern => pattern.test(goalText));
  if (hasLearningGoal) {
    criteria.push('Complete a structured learning program or course related to the goal');
    criteria.push('Demonstrate practical application of learned concepts');
  }
  
  // If no specific criteria were identified, add generic ones
  if (criteria.length === 0) {
    criteria.push('Define specific, measurable outcomes related to the goal');
    criteria.push('Create a plan to achieve the goal with milestones and deadlines');
    criteria.push('Demonstrate progress through tangible results or achievements');
  }
  
  // Limit to 3-5 most relevant criteria
  return criteria.slice(0, 5);
}

/**
 * Generate clarification questions based on missing information.
 * 
 * @param {string} goalText - The goal text
 * @param {Object} additionalContext - Additional context
 * @returns {string[]} Array of clarification questions (minimum useful set)
 */
export function generateClarificationQuestions(goalText, additionalContext = {}) {
  const questions = [];
  const textLower = goalText.toLowerCase();
  
  // Only ask questions that would materially change the roadmap
  // Follow the principle: ask MINIMUM useful questions
  
  // Check for missing technology/domain - this often changes the roadmap significantly
  const techPatterns = [
    /\b(javascript|typescript|node\.?js|react|angular|vue|svelte)\b/,
    /\b(python|django|flask|fastapi|pytorch|tensorflow)\b/,
    /\b(java|spring|spring\s+boot|maven|gradle)\b/,
    /\b(c#|\.net|asp\.net|entity\s+framework)\b/,
    /\b(c\+\+|cmake|boost|qt)\b/,
    /\b(ruby|rails|sinatra)\b/,
    /\b(php|laravel|symfony|wordpress)\b/,
    /\b(swift|objective\-c|cocoapods)\b/,
    /\b(kotlin|android\s+studio|jetpack)\b/,
    /\b(html5?|css3?|sass|scss|tailwind|bootstrap)\b/,
    /\b(sql|nosql|mongodb|postgresql|mysql|redis|elasticsearch)\b/,
    /\b(aws|azure|gcp|cloud\s+computing)\b/,
    /\b(docker|kubernetes|devops|ci\/cd)\b/,
    /\b(machine\s+learning|deep\s+learning|ai|data\s+science|analytics)\b/,
    /\b(cybersecurity|network\s+security|information\s+security)\b/,
    /\b(game\s+development|unity|unreal\s+engine|godot)\b/,
    /\b(mobile\s+development|ios|android|react\s+native|flutter)\b/
  ];
  
  const hasTech = techPatterns.some(pattern => pattern.test(textLower));
  if (!hasTech) {
    questions.push('What specific technology stack or domain are you targeting?');
    // Only ask one question about tech - if they answer, we can proceed
    return questions; // Early return - this is often the most important question
  }
  
  // Check for missing deadline/timeframe - affects pacing and scope
  const timePatterns = [
    /\b\d+\s*(days?|weeks?|months?|years?)\b/,
    /\bby\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/,
    /\bby\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/,
    /\bbefore\s+(the\s+)?end\s+of\s+(the\s+)?(month|year|quarter)/,
    /\bwithin\s+\d+\s*(days?|weeks?|months?)\b/,
    /\bin\s+\d+\s*(days?|weeks?|months?)\b/,
    /\b\d+\s*(hours?|hrs?)\s*(per\s+|a\s+|each\s+|every\s+)?(day|week|month|year)\b/,
    /\b(daily|weekly|monthly)\s+(practice|study|work|learning|training)\b/
  ];
  
  const hasTimeframe = timePatterns.some(pattern => pattern.test(goalText));
  if (!hasTimeframe && questions.length === 0) { // Only ask if we haven't already asked a question
    questions.push('What is your target deadline or timeframe for achieving this goal?');
    return questions; // Early return
  }
  
  // Check for missing current skill level - affects starting point and prerequisites
  const skillPatterns = [
    /\bbeginner\b/, /\bintermediate\b/, /\badvanced\b/, /\bexpert\b/, /\bnovice\b/,
    /\bfamiliar\s+with\b/, /\bknow\b(?!\s+(how|to|what|why))/i, // know without what/how/why
    /\bexperience\s+with\b/, /\bused\b/, /\bworked\s+with\b/, /\btaught\b/,
    /\b\d+\s*(years?|months?)\s*(of\s+|with\s+|in)\s+\w+/ // X years experience
  ];
  
  const hasSkillLevel = skillPatterns.some(pattern => pattern.test(textLower));
  if (!hasSkillLevel && questions.length === 0) {
    questions.push('What is your current experience level with this topic?');
    return questions; // Early return
  }
  
  // Check for missing success criteria/outcome - affects what we're building toward
  const outcomePatterns = [
    /\b(job|position|role|title|promotion|raise|salary|bonus|equity)\b/i,
    /\b(freelance|consulting|contract|client|project|work)\b/i,
    /\b(app|website|software|product|service|platform|api|sdk|library|framework|tool)\b/i,
    /\b(certification|license|degree|diploma|badge|credential)\b/i,
    /\b(build|create|design|develop|deploy|launch|release|ship|make|construct|produce)\b/i,
    /\b(pass|complete|finish|achieve|reach|attain|earn|win|secure|obtain)\b/i,
    /\b(solve|fix|address|resolve|handle|manage|improve|optimize|enhance)\b/i
  ];
  
  const hasOutcome = outcomePatterns.some(pattern => pattern.test(textLower));
  if (!hasOutcome && questions.length === 0) {
    questions.push('What specific outcome or achievement would indicate you\'ve successfully reached this goal?');
    return questions; // Early return
  }
  
  // If we still haven't asked a question but have multiple missing items,
  // ask the most impactful one (usually outcome or timeframe)
  if (questions.length === 0) {
    // Check what's missing from context
    const missingInfo = identifyMissingInformation(goalText, additionalContext);
    
    // Prioritize questions that most affect roadmap structure
    const priorityOrder = [
      'clear success criteria or outcome',
      'deadline or timeframe', 
      'target technology stack or domain',
      'current skill level'
    ];
    
    for (const priority of priorityOrder) {
      if (missingInfo.includes(priority)) {
        let question;
        switch (priority) {
          case 'clear success criteria or outcome':
            question = 'What specific outcome or achievement would indicate you\'ve successfully reached this goal?';
            break;
          case 'deadline or timeframe':
            question = 'What is your target deadline or timeframe for achieving this goal?';
            break;
          case 'target technology stack or domain':
            question = 'What specific technology stack or domain are you targeting?';
            break;
          case 'current skill level':
            question = 'What is your current experience level with this topic?';
            break;
          default:
            question = `Can you clarify: ${priority.toLowerCase()}?`;
        }
        questions.push(question);
        break;
      }
    }
  }
  
  // Limit to maximum 2 questions to avoid overwhelming user
  return questions.slice(0, 2);
}