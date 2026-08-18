import { test } from 'node:test';
import assert from 'node:assert/strict';

function shouldShowUnassignedDot(
  assignedRole: string | null | undefined,
  assignedTo: string | null | undefined,
): boolean {
  // Mirrors the logic in UnassignedCommercialDot.tsx
  if (assignedRole === 'COMMERCIAL' && assignedTo != null) return false;
  return true;
}

test('shows dot when assignedRole is null', () => {
  assert.equal(shouldShowUnassignedDot(null, null), true);
});

test('shows dot when assignedRole is CC', () => {
  assert.equal(shouldShowUnassignedDot('CC', 'worker-id-123'), true);
});

test('shows dot when assignedRole is undefined', () => {
  assert.equal(shouldShowUnassignedDot(undefined, undefined), true);
});

test('hides dot when assignedRole is COMMERCIAL and assignedTo is set', () => {
  assert.equal(shouldShowUnassignedDot('COMMERCIAL', 'commercial-id-456'), false);
});

test('shows dot when assignedRole is COMMERCIAL but assignedTo is null', () => {
  assert.equal(shouldShowUnassignedDot('COMMERCIAL', null), true);
});

test('shows dot when assignedTo is undefined even with COMMERCIAL role', () => {
  assert.equal(shouldShowUnassignedDot('COMMERCIAL', undefined), true);
});

test('empty string assignedTo is treated as assigned (MongoDB ObjectId would be null)', () => {
  // In MongoDB, assignedTo is either an ObjectId or null — never empty string.
  // The JS != null check treats '' as non-null, which is fine for real data.
  assert.equal(shouldShowUnassignedDot('COMMERCIAL', ''), false);
});
