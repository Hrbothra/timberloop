// Tier 1 Security Middleware — session invalidation, generic errors, ownership checks
export function genericAuthError() {
  return { error: 'Authentication required', code: 'AUTH_REQUIRED' }
}
export function sessionInvalid() {
  return { error: 'Session invalid or expired', code: 'SESSION_INVALID' }
}
export function ownershipCheck(resource, userId) {
  return resource.owner === userId || resource.userId === userId
}
