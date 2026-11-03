import { describe, it, expect } from 'vitest';

describe('frontend vitest setup', () => {
  it('should pass a basic test', () => {
    expect(1 + 1).toBe(2);
  });

  it('should have jsdom environment', () => {
    expect(document).toBeDefined();
    expect(window).toBeDefined();
  });
});