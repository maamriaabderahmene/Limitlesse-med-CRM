import { test } from 'node:test';
import assert from 'node:assert/strict';

function resolveWilaya(selectedWilaya: string | null, rowCity: string): string {
  if (selectedWilaya) return selectedWilaya;
  const city = (rowCity ?? '').trim();
  return city || 'UNKNOWN';
}

function buildFullAddress(street: string, city: string): string {
  const parts = [street, city].map(s => s.trim()).filter(Boolean);
  return parts.join(', ');
}

function extractCategories(
  categoryColIndexes: number[],
  row: unknown[],
): string[] {
  const seen: Record<string, boolean> = {};
  const results: string[] = [];
  for (const idx of categoryColIndexes) {
    const raw = String(row[idx] ?? '').trim();
    if (!raw || raw === 'null' || raw === 'undefined') continue;
    const parts = raw.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
    for (const part of parts) {
      if (!seen[part]) {
        seen[part] = true;
        if (results.length < 10) results.push(part);
      }
    }
  }
  return results;
}

test('resolveWilaya uses global wilaya when Admin selected one', () => {
  assert.equal(resolveWilaya('16', "Sidi M'Hamed"), '16');
});

test('resolveWilaya falls back to city when no global wilaya', () => {
  assert.equal(resolveWilaya(null, "Sidi M'Hamed"), "Sidi M'Hamed");
});

test('resolveWilaya returns UNKNOWN when both are absent', () => {
  assert.equal(resolveWilaya(null, ''), 'UNKNOWN');
});

test('resolveWilaya returns UNKNOWN when city is whitespace', () => {
  assert.equal(resolveWilaya(null, '   '), 'UNKNOWN');
});

test('extractCategories collects non-null values from categories/N columns', () => {
  const indexes = [2, 3, 4];
  const row = ['Biz', 'tel', 'Radiologue', "Centre d'IRM", null];
  assert.deepEqual(extractCategories(indexes, row), ['Radiologue', "Centre d'IRM"]);
});

test('extractCategories deduplicates repeated values', () => {
  const indexes = [2, 3, 4];
  const row = ['B', 't', 'Radiologue', 'Radiologue', 'Clinique'];
  assert.deepEqual(extractCategories(indexes, row), ['Radiologue', 'Clinique']);
});

test('extractCategories enforces max 10', () => {
  const indexes = Array.from({ length: 12 }, (_, i) => i);
  const row = Array.from({ length: 12 }, (_, i) => `Cat${i}`);
  assert.equal(extractCategories(indexes, row).length, 10);
});

test('extractCategories returns [] when all category cells are null', () => {
  const indexes = [2, 3, 4];
  const row = ['B', 't', null, null, null];
  assert.deepEqual(extractCategories(indexes, row), []);
});

test('extractCategories handles legacy comma-separated category column', () => {
  const indexes = [2];
  const row = ['B', 't', 'Restaurant, Café, Bakery'];
  assert.deepEqual(extractCategories(indexes, row), ['Restaurant', 'Café', 'Bakery']);
});

test('extractCategories handles pipe-separated values', () => {
  const indexes = [2];
  const row = ['B', 't', 'A|B|C'];
  assert.deepEqual(extractCategories(indexes, row), ['A', 'B', 'C']);
});

test('extractCategories handles semicolon-separated values', () => {
  const indexes = [2];
  const row = ['B', 't', 'X; Y; Z'];
  assert.deepEqual(extractCategories(indexes, row), ['X', 'Y', 'Z']);
});

test('buildFullAddress joins street and city', () => {
  assert.equal(
    buildFullAddress('27 Rue Alfred', "Sidi M'Hamed"),
    "27 Rue Alfred, Sidi M'Hamed",
  );
});

test('buildFullAddress uses only city when street is blank', () => {
  assert.equal(buildFullAddress('', 'Hydra'), 'Hydra');
});

test('buildFullAddress uses only street when city is blank', () => {
  assert.equal(buildFullAddress('27 Rue Alfred', ''), '27 Rue Alfred');
});

test('buildFullAddress returns empty string when both blank', () => {
  assert.equal(buildFullAddress('', ''), '');
});
