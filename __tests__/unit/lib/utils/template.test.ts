import { describe, it, expect } from 'vitest';
import { interpolateTemplate, extractTemplateVars } from '@/lib/utils/template';

describe('interpolateTemplate', () => {
  it('replaces all variables', () => {
    const result = interpolateTemplate('Hi {{name}}, order {{id}}', { name: 'Ahmed', id: '123' });
    expect(result).toBe('Hi Ahmed, order 123');
  });

  it('leaves unreplaced variables as-is', () => {
    const result = interpolateTemplate('Hi {{name}}, code {{missing}}', { name: 'Ahmed' });
    expect(result).toBe('Hi Ahmed, code {{missing}}');
  });

  it('handles empty template', () => {
    expect(interpolateTemplate('', { name: 'Ahmed' })).toBe('');
  });

  it('handles no variables', () => {
    expect(interpolateTemplate('Hello world', {})).toBe('Hello world');
  });

  it('handles empty vars object', () => {
    const result = interpolateTemplate('Hi {{name}}', {});
    expect(result).toBe('Hi {{name}}');
  });
});

describe('extractTemplateVars', () => {
  it('extracts unique variables in order', () => {
    const vars = extractTemplateVars('Hi {{name}}, your order {{name}} {{id}}');
    expect(vars).toEqual(['name', 'id']);
  });

  it('returns empty array for no variables', () => {
    expect(extractTemplateVars('Hello world')).toEqual([]);
  });

  it('handles repeated variables', () => {
    expect(extractTemplateVars('{{a}} and {{a}}')).toEqual(['a']);
  });

  it('returns empty array for empty string', () => {
    expect(extractTemplateVars('')).toEqual([]);
  });
});
