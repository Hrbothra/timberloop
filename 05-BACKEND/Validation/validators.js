/**
 * Focus Forge — Request Validation Helpers
 */

export function assertString(value, fieldName, min = 1, max = 255) {
  if (typeof value !== "string") {
    throw createValidationError(fieldName, `${fieldName} must be a string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw createValidationError(
      fieldName,
      `${fieldName} must be between ${min} and ${max} characters.`
    );
  }
  return trimmed;
}

export function assertInteger(value, fieldName, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw createValidationError(
      fieldName,
      `${fieldName} must be an integer between ${min} and ${max}.`
    );
  }
  return num;
}

export function assertPositiveInteger(value, fieldName) {
  return assertInteger(value, fieldName, 1);
}

export function assertEnum(value, fieldName, allowedValues) {
  if (!allowedValues.includes(value)) {
    throw createValidationError(fieldName, `${fieldName} has an unsupported value.`);
  }
  return value;
}

export function assertNonNegativeInteger(value, fieldName) {
  return assertInteger(value, fieldName, 0);
}

export function assertTimestamp(value, fieldName) {
  if (!value) {
    throw createValidationError(fieldName, `${fieldName} timestamp is required.`);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw createValidationError(fieldName, `${fieldName} must be a valid ISO timestamp.`);
  }
  return parsed.toISOString();
}

export function assertTimezone(value, fieldName = "timezone") {
  const timezone = assertString(value, fieldName, 1, 100);
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
  } catch {
    throw createValidationError(fieldName, `${fieldName} must be a valid IANA timezone.`);
  }
  return timezone;
}

export function normalizeDomain(value, fieldName = "domain") {
  const domain = assertString(value, fieldName, 1, 253)
    .toLowerCase()
    .replace(/^\*\./, "")
    .replace(/\.$/, "");
  if (
    domain.includes("://") ||
    domain.includes("/") ||
    domain.includes("\\") ||
    domain.includes("@") ||
    !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)
  ) {
    throw createValidationError(fieldName, `${fieldName} must be a normalized domain name.`);
  }
  return domain;
}

export function assertDomainList(value, fieldName = "blockedDomains") {
  if (!Array.isArray(value)) {
    throw createValidationError(fieldName, `${fieldName} must be an array.`);
  }
  if (value.length > 100) {
    throw createValidationError(fieldName, `${fieldName} cannot contain more than 100 domains.`);
  }
  return [
    ...new Set(value.map((domain, index) => normalizeDomain(domain, `${fieldName}[${index}]`)))
  ];
}

export function parsePagination(query = {}) {
  const limit = Math.max(1, Math.min(100, Number.parseInt(query.limit, 10) || 20));
  const offset = Math.max(0, Number.parseInt(query.offset, 10) || 0);
  return { limit, offset };
}

function createValidationError(field, message) {
  const error = new Error(message);
  error.code = "VALIDATION_ERROR";
  error.statusCode = 400;
  error.field = field;
  return error;
}
