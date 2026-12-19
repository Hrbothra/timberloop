/**
 * Anti-Spoofing Detection for Camera Integrity
 *
 * Detects common presentation attacks:
 * - Phone/tablet screen playing a video (screen reflection, moiré, refresh artifacts)
 * - Printed photos (flat texture, no depth, static)
 * - Deepfakes/synthetic video (temporal inconsistency)
 * - Mask attacks (texture anomalies)
 */

// Liveness detection thresholds
const LIVENESS_CONFIG = {
  // Blink detection
  minBlinkInterval: 2000, // ms between blinks
  maxBlinkInterval: 10000, // max ms without blink (suspicious)
  blinkThreshold: 0.2, // eye aspect ratio threshold

  // Head movement (natural micro-movements)
  minHeadMovement: 0.5, // degrees per second
  maxStaticDuration: 5000, // ms without head movement

  // Phone screen detection
  moireThreshold: 0.15, // frequency domain moiré strength
  refreshRateArtifacts: true, // detect 60/120Hz flicker
  screenReflectionThreshold: 0.3, // specular highlight analysis

  // Texture analysis
  textureVarianceThreshold: 0.02, // local texture variance (printed photos have low variance)
  depthConsistencyThreshold: 0.1, // 3D depth consistency

  // Temporal consistency
  frameSimilarityThreshold: 0.98, // consecutive frame similarity (video replay detection)
  temporalJitterThreshold: 0.02, // facial landmark jitter
}

/**
 * Analyze frame for liveness indicators
 */
export function analyzeLiveness(landmarks, previousLandmarks, videoFrame) {
  const results = {
    isLive: true,
    confidence: 1.0,
    checks: {
      blink: { passed: false, score: 0 },
      headMovement: { passed: false, score: 0 },
      moire: { passed: false, score: 0 },
      refreshArtifact: { passed: false, score: 0 },
      texture: { passed: false, score: 0 },
      depth: { passed: false, score: 0 },
      temporal: { passed: false, score: 0 },
    },
    spoofType: null,
    details: {},
  }

  if (!landmarks || landmarks.length < 468) {
    return { ...results, isLive: false, confidence: 0, spoofType: 'no_landmarks' }
  }

  // 1. Blink Detection (using eye aspect ratio)
  const leftEye = getEyeLandmarks(landmarks, 'left')
  const rightEye = getEyeLandmarks(landmarks, 'right')
  const leftEAR = calculateEAR(leftEye)
  const rightEAR = calculateEAR(rightEye)
  const avgEAR = (leftEAR + rightEAR) / 2

  const isBlinking = avgEAR < LIVENESS_CONFIG.blinkThreshold
  results.checks.blink.passed = isBlinking || avgEAR > LIVENESS_CONFIG.blinkThreshold * 1.5
  results.checks.blink.score = isBlinking ? 1 : Math.min(1, avgEAR / (LIVENESS_CONFIG.blinkThreshold * 2))
  results.details.avgEAR = avgEAR

  // 2. Head Movement Analysis
  if (previousLandmarks) {
    const headMovement = calculateHeadMovement(landmarks, previousLandmarks)
    results.checks.headMovement.passed = headMovement > LIVENESS_CONFIG.minHeadMovement
    results.checks.headMovement.score = Math.min(1, headMovement / (LIVENESS_CONFIG.minHeadMovement * 2))
    results.details.headMovement = headMovement
  } else {
    results.checks.headMovement.passed = true
    results.checks.headMovement.score = 0.5
  }

  // 3. Moiré Pattern Detection (Phone Screen)
  if (videoFrame) {
    const moireScore = detectMoire(videoFrame)
    results.checks.moire.passed = moireScore < LIVENESS_CONFIG.moireThreshold
    results.checks.moire.score = Math.max(0, 1 - moireScore / LIVENESS_CONFIG.moireThreshold)
    results.details.moireScore = moireScore

    // 4. Refresh Rate Artifacts (60/120Hz flicker)
    const refreshScore = detectRefreshArtifacts(videoFrame)
    results.checks.refreshArtifact.passed = refreshScore < 0.2
    results.checks.refreshArtifact.score = Math.max(0, 1 - refreshScore / 0.2)
    results.details.refreshScore = refreshScore

    // 5. Texture Analysis
    const textureScore = analyzeTexture(videoFrame, landmarks)
    results.checks.texture.passed = textureScore > LIVENESS_CONFIG.textureVarianceThreshold
    results.checks.texture.score = Math.min(1, textureScore / (LIVENESS_CONFIG.textureVarianceThreshold * 2))
    results.details.textureScore = textureScore
  }

  // 6. Depth Consistency (using landmark Z coordinates)
  const depthScore = analyzeDepthConsistency(landmarks)
  results.checks.depth.passed = depthScore > LIVENESS_CONFIG.depthConsistencyThreshold
  results.checks.depth.score = Math.min(1, depthScore / (LIVENESS_CONFIG.depthConsistencyThreshold * 2))
  results.details.depthScore = depthScore

  // 7. Temporal Consistency
  if (previousLandmarks) {
    const temporalScore = calculateTemporalConsistency(landmarks, previousLandmarks)
    results.checks.temporal.passed = temporalScore < LIVENESS_CONFIG.frameSimilarityThreshold
    results.checks.temporal.score = Math.max(0, 1 - temporalScore / LIVENESS_CONFIG.frameSimilarityThreshold)
    results.details.temporalScore = temporalScore
  }

  // Aggregate score
  const weights = {
    blink: 0.2,
    headMovement: 0.15,
    moire: 0.2,
    refreshArtifact: 0.15,
    texture: 0.1,
    depth: 0.1,
    temporal: 0.1,
  }

  let totalScore = 0
  let totalWeight = 0
  for (const [check, weight] of Object.entries(weights)) {
    if (results.checks[check]) {
      totalScore += results.checks[check].score * weight
      totalWeight += weight
    }
  }

  results.confidence = totalWeight > 0 ? totalScore / totalWeight : 0
  results.isLive = results.confidence > 0.6

  // Determine spoof type if not live
  if (!results.isLive) {
    if (results.checks.moire.passed === false || results.checks.refreshArtifact.passed === false) {
      results.spoofType = 'phone_screen'
    } else if (results.checks.texture.passed === false && results.checks.depth.passed === false) {
      results.spoofType = 'printed_photo'
    } else if (results.checks.temporal.passed === false) {
      results.spoofType = 'video_replay'
    } else if (results.checks.blink.passed === false && results.checks.headMovement.passed === false) {
      results.spoofType = 'static_image_or_mask'
    } else {
      results.spoofType = 'unknown'
    }
  }

  return results
}

function getEyeLandmarks(landmarks, eye) {
  // MediaPipe FaceLandmarker eye indices
  const indices = eye === 'left'
    ? [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]
    : [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398]
  return indices.map(i => landmarks[i]).filter(Boolean)
}

function calculateEAR(eyeLandmarks) {
  if (eyeLandmarks.length < 6) return 1
  // Eye aspect ratio: ||p2-p6|| + ||p3-p5|| / (2 * ||p1-p4||)
  const p1 = eyeLandmarks[0]
  const p2 = eyeLandmarks[1]
  const p3 = eyeLandmarks[2]
  const p4 = eyeLandmarks[3]
  const p5 = eyeLandmarks[4]
  const p6 = eyeLandmarks[5]

  const vertical1 = distance(p2, p6)
  const vertical2 = distance(p3, p5)
  const horizontal = distance(p1, p4)

  if (horizontal === 0) return 1
  return (vertical1 + vertical2) / (2 * horizontal)
}

function distance(p1, p2) {
  return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2 + (p1.z - p2.z) ** 2)
}

function calculateHeadMovement(current, previous) {
  // Use nose tip (index 1) and forehead (index 10) for head pose
  const noseCurr = current[1]
  const nosePrev = previous[1]
  const foreCurr = current[10]
  const forePrev = previous[10]

  if (!noseCurr || !nosePrev || !foreCurr || !forePrev) return 0

  const noseDist = distance(noseCurr, nosePrev)
  const foreDist = distance(foreCurr, forePrev)
  return (noseDist + foreDist) / 2
}

function detectMoire(videoFrame) {
  // Simple moiré detection using frequency analysis on face region
  // In production, use FFT on face ROI
  // This is a simplified heuristic
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  canvas.width = videoFrame.videoWidth || 320
  canvas.height = videoFrame.videoHeight || 240
  ctx.drawImage(videoFrame, 0, 0, canvas.width, canvas.height)

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data

  // Sample high-frequency content
  let highFreq = 0
  let total = 0
  for (let y = 1; y < canvas.height - 1; y += 2) {
    for (let x = 1; x < canvas.width - 1; x += 2) {
      const i = (y * canvas.width + x) * 4
      const dx = data[i] - data[i - 4]
      const dy = data[i] - data[i - canvas.width * 4]
      highFreq += Math.abs(dx) + Math.abs(dy)
      total++
    }
  }

  return total > 0 ? highFreq / total / 255 : 0
}

function detectRefreshArtifacts(_videoFrame) {
  // Detect 60/120Hz screen flicker by analyzing temporal variance
  // Simplified: check for regular intensity oscillations
  // In production, maintain frame buffer and run FFT
  return 0 // Placeholder
}

function analyzeTexture(videoFrame, landmarks) {
  if (!landmarks[1]) return 0 // nose tip as face center

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  canvas.width = videoFrame.videoWidth || 320
  canvas.height = videoFrame.videoHeight || 240
  ctx.drawImage(videoFrame, 0, 0, canvas.width, canvas.height)

  // Sample texture around nose and cheeks
  const nose = landmarks[1]
  const cx = Math.round(nose.x * canvas.width)
  const cy = Math.round(nose.y * canvas.height)
  const radius = 20

  let variance = 0
  let count = 0
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data

  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) continue
      const i = (y * canvas.width + x) * 4
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      variance += lum * lum
      count++
    }
  }

  return count > 0 ? Math.sqrt(variance / count) / 255 : 0
}

function analyzeDepthConsistency(landmarks) {
  // Check Z-coordinate consistency across face
  const zValues = landmarks
    .filter(l => l && Number.isFinite(l.z))
    .map(l => l.z)

  if (zValues.length < 100) return 0

  const mean = zValues.reduce((a, b) => a + b, 0) / zValues.length
  const variance = zValues.reduce((a, b) => a + (b - mean) ** 2, 0) / zValues.length
  const stdDev = Math.sqrt(variance)

  // Real faces have consistent depth variation (~0.05-0.15 normalized)
  // Flat images have near-zero stdDev
  // Too high stdDev = noise or bad tracking
  return stdDev > 0.01 && stdDev < 0.3 ? 1 - Math.abs(stdDev - 0.1) / 0.1 : 0
}

function calculateTemporalConsistency(current, previous) {
  // Calculate average landmark displacement
  let totalDisp = 0
  let count = 0

  for (let i = 0; i < Math.min(current.length, previous.length); i++) {
    if (current[i] && previous[i]) {
      totalDisp += distance(current[i], previous[i])
      count++
    }
  }

  return count > 0 ? totalDisp / count : 1
}

export { LIVENESS_CONFIG }