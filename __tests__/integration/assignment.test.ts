import { beforeEach, afterEach, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import { Role } from '../../types';
import * as usersRoute from '../../app/api/users/route';
import * as assignmentsRoute from '../../app/api/assignments/route';
import * as businessesRoute from '../../app/api/businesses/route';
import * as roleGuardModule from '../../lib/utils/roleGuard';
import User from '../../models/User';
import Business from '../../models/Business';
import Assignment from '../../models/Assignment';
import AuditLog from '../../models/AuditLog';

const createLeanQuery = <T>(result: T) => {
  const query = {
    select: () => query,
    sort: () => query,
    skip: () => query,
    limit: () => query,
    populate: () => query,
    lean: async () => result,
  };
  return query;
};

const createLeanResult = <T>(result: T) => ({
  lean: async () => result,
});

const unwrapDefault = <T>(module: { default?: T } | T) =>
  (module as { default?: T }).default ?? (module as T);

beforeEach(() => {
  process.env.MONGODB_URI = 'mongodb://localhost:27017/test';
  (process.env as Record<string, string>).NODE_ENV = 'test';
  mock.method(mongoose, 'connect', async () => mongoose);
});

afterEach(() => {
  const roleGuard = unwrapDefault(roleGuardModule) as {
    clearTestAuthUser: () => void;
  };
  roleGuard.clearTestAuthUser();
  mock.restoreAll();
});

test('GET /api/users?roles=CC,COMMERCIAL returns both role types', async () => {
  const { GET: getUsers } = unwrapDefault(usersRoute) as {
    GET: (req: NextRequest) => Promise<Response>;
  };
  const roleGuard = unwrapDefault(roleGuardModule) as {
    setTestAuthUser: (user: {
      id: string;
      userId: string;
      email: string;
      role: Role;
      wilayaScope: string[];
      isActive: boolean;
    }) => void;
  };
  roleGuard.setTestAuthUser({
    id: 'admin-1',
    userId: 'ADMIN-1',
    email: 'admin@example.com',
    role: Role.ADMIN,
    wilayaScope: [],
    isActive: true,
  });

  const users = [
    { _id: 'u1', role: Role.CC, fullName: 'CC User', userId: 'CC-1' },
    { _id: 'u2', role: Role.COMMERCIAL, fullName: 'Com User', userId: 'COM-1' },
  ];

  mock.method(User, 'find', (filter: Record<string, unknown>) => {
    assert.deepEqual(filter, { role: { $in: [Role.CC, Role.COMMERCIAL] }, isActive: true });
    return createLeanQuery(users);
  });
  mock.method(User, 'countDocuments', async () => users.length);

  const req = new NextRequest(
    'http://localhost/api/users?roles=CC,COMMERCIAL&isActive=true'
  );
  const res = await getUsers(req);
  const json = await res.json();

  assert.equal(json.success, true);
  assert.equal(json.data.length, 2);
  assert.deepEqual(
    json.data.map((user: { role: Role }) => user.role).sort(),
    [Role.CC, Role.COMMERCIAL].sort()
  );
});

test('POST /api/assignments with COMMERCIAL assignee creates correct assignedRole', async () => {
  const { POST: postAssignments } = unwrapDefault(assignmentsRoute) as {
    POST: (req: NextRequest) => Promise<Response>;
  };
  const roleGuard = unwrapDefault(roleGuardModule) as {
    setTestAuthUser: (user: {
      id: string;
      userId: string;
      email: string;
      role: Role;
      wilayaScope: string[];
      isActive: boolean;
    }) => void;
  };
  roleGuard.setTestAuthUser({
    id: 'admin-1',
    userId: 'ADMIN-1',
    email: 'admin@example.com',
    role: Role.ADMIN,
    wilayaScope: [],
    isActive: true,
  });

  const targetUser = {
    _id: 'commercial-1',
    role: Role.COMMERCIAL,
    isActive: true,
    userId: 'COM-1',
  };

  mock.method(User, 'findById', () => createLeanResult(targetUser));

  let updatePayload: Record<string, unknown> | null = null;
  mock.method(Business, 'updateMany', async (_filter: unknown, update: Record<string, unknown>) => {
    updatePayload = update;
    return { modifiedCount: 2 } as never;
  });

  mock.method(Assignment, 'create', async (payload: Record<string, unknown>) => ({
    _id: 'assign-1',
    ...payload,
  }));

  mock.method(AuditLog, 'create', async () => ({ _id: 'audit-1' } as never));

  const req = new NextRequest('http://localhost/api/assignments', {
    method: 'POST',
    body: JSON.stringify({ assignedTo: targetUser._id, businessIds: ['b1', 'b2'] }),
    headers: { 'Content-Type': 'application/json' },
  });

  const res = await postAssignments(req);
  const json = await res.json();

  const assignedRole = (updatePayload as unknown as { $set?: { assignedRole?: Role } })?.$set?.assignedRole;
  assert.equal(assignedRole, Role.COMMERCIAL);
  assert.equal(json.success, true);
  assert.equal(json.data.assignedRole, Role.COMMERCIAL);
});

test('COMMERCIAL worker sees assigned businesses in GET /api/businesses', async () => {
  const { GET: getBusinesses } = unwrapDefault(businessesRoute) as {
    GET: (req: NextRequest) => Promise<Response>;
  };
  const roleGuard = unwrapDefault(roleGuardModule) as {
    setTestAuthUser: (user: {
      id: string;
      userId: string;
      email: string;
      role: Role;
      wilayaScope: string[];
      isActive: boolean;
    }) => void;
  };
  roleGuard.setTestAuthUser({
    id: 'commercial-1',
    userId: 'COM-1',
    email: 'commercial@example.com',
    role: Role.COMMERCIAL,
    wilayaScope: [],
    isActive: true,
  });

  mock.method(Business, 'find', (filter: Record<string, unknown>) => {
    assert.equal(filter.assignedTo, 'commercial-1');
    return createLeanQuery([]);
  });
  mock.method(Business, 'countDocuments', async () => 0);

  const req = new NextRequest('http://localhost/api/businesses');
  const res = await getBusinesses(req);
  const json = await res.json();

  assert.equal(json.success, true);
  assert.equal(json.data.length, 0);
});
