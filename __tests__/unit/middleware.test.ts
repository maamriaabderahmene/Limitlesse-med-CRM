import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Role } from '../../types';
import { resolvePostLoginRedirect } from '../../lib/auth.config';
import { getRouteAccess } from '../../middleware';

test('redirects roles to /businesses after login', () => {
  const baseUrl = 'https://crm.example.com';
  const url = `${baseUrl}/signin`;

  assert.equal(
    resolvePostLoginRedirect({ url, baseUrl, role: Role.ADMIN }),
    `${baseUrl}/businesses`
  );
  assert.equal(
    resolvePostLoginRedirect({ url, baseUrl, role: Role.CC }),
    `${baseUrl}/businesses`
  );
  assert.equal(
    resolvePostLoginRedirect({ url, baseUrl, role: Role.COMMERCIAL }),
    `${baseUrl}/businesses`
  );
});

test('commercial cannot access /workers', () => {
  const access = getRouteAccess('/workers', Role.COMMERCIAL);
  assert.equal(access.allowed, false);
  assert.equal(access.status, 403);
});
