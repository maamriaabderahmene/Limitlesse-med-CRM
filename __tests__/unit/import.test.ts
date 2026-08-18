import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importRowSchema } from '../../lib/validators/import';

const parseImportRow = (data: Record<string, unknown>) => {
  return importRowSchema.parse(data);
};

const normalizeHeaders = (headers: string[]) =>
  headers.map(h => String(h).replace(/^\uFEFF/, '').toLowerCase().trim());

test('parses comma-separated category string into array', () => {
  const result = parseImportRow({
    businessName: 'Test Biz',
    phoneNumber: '0555000001',
    categories: 'Restaurant, Café, Bakery',
    wilayaCode: '16',
  });
  assert.deepEqual(result.categories, ['Restaurant', 'Café', 'Bakery']);
});

test('truncates categories to max 10', () => {
  const cats = Array.from({ length: 15 }, (_, i) => `Cat${i}`).join(', ');
  const result = parseImportRow({
    businessName: 'Test Biz',
    phoneNumber: '0555000001',
    categories: cats,
    wilayaCode: '16',
  });
  assert.equal(result.categories.length, 10);
});

test('stores empty array when category cell is empty', () => {
  const result = parseImportRow({
    businessName: 'Test Biz',
    phoneNumber: '0555000001',
    categories: '',
    wilayaCode: '16',
  });
  assert.deepEqual(result.categories, []);
});

test('handles pipe-separated categories', () => {
  const result = parseImportRow({
    businessName: 'Test Biz',
    phoneNumber: '0555000001',
    categories: 'A|B|C',
    wilayaCode: '16',
  });
  assert.deepEqual(result.categories, ['A', 'B', 'C']);
});

test('handles semicolon-separated categories', () => {
  const result = parseImportRow({
    businessName: 'Test Biz',
    phoneNumber: '0555000001',
    categories: 'X; Y; Z',
    wilayaCode: '16',
  });
  assert.deepEqual(result.categories, ['X', 'Y', 'Z']);
});

test('handles mixed delimiters', () => {
  const result = parseImportRow({
    businessName: 'Test Biz',
    phoneNumber: '0555000001',
    categories: 'A, B; C|D',
    wilayaCode: '16',
  });
  assert.deepEqual(result.categories, ['A', 'B', 'C', 'D']);
});

test('categories defaults to empty array when field is missing', () => {
  const result = parseImportRow({
    businessName: 'Test Biz',
    phoneNumber: '0555000001',
    wilayaCode: '16',
  });
  assert.deepEqual(result.categories, []);
});

test('handles BOM in header row', () => {
  const headers = ['\uFEFFtitle', 'phone', 'totalScore', 'address', 'category'];
  const normalized = normalizeHeaders(headers);
  assert.equal(normalized[0], 'title');
  assert.equal(normalized[4], 'category');
});

test('strips extra whitespace from category items', () => {
  const result = parseImportRow({
    businessName: 'Test Biz',
    phoneNumber: '0555000001',
    categories: '  Cat1  ,  Cat2  ,  Cat3  ',
    wilayaCode: '16',
  });
  assert.deepEqual(result.categories, ['Cat1', 'Cat2', 'Cat3']);
});
