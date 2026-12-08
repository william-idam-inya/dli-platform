// Stage Q3: local-only role navigation regressions. No database, login or payment activity.
// Use Node 22.18+ for built-in .ts import support.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// GitHub CI runs Node 22 with built-in TypeScript type stripping.
// Import the actual pure permissions module, with no mocks or network calls.
const { DLI_ROLES, isDliRole, canAccessPath, accountRoleLabel } = await import(
  new URL('../src/auth/permissions.ts', import.meta.url).href
);
assert.equal(new Set(DLI_ROLES).size, DLI_ROLES.length, 'unique registry roles');
for (const role of DLI_ROLES) {
  assert.ok(isDliRole(role), 'recognise ' + role);
  assert.equal(canAccessPath(role, '/profile'), true, role + ' profile');
  assert.equal(canAccessPath(role, '/change-password'), true, role + ' password change');
  assert.equal(canAccessPath(role, '/unknown-private-path'), false, role + ' unknown route denied');
}
assert.equal(isDliRole('founder'), false, 'owner is the persisted Founder role');
assert.equal(isDliRole(''), false);
assert.equal(isDliRole(null), false);
assert.equal(isDliRole('finance_officer'),false,'Retired Finance Officer role must never regain login privileges');

const matrix = [
  ['owner','/users',true], ['owner','/settings',true], ['owner','/reports/audit',true],
  ['admin','/users',true], ['admin','/payroll',true], ['admin','/reports/audit',true],
  ['assistant_admin','/settings',true], ['assistant_admin','/classes',true],
  ['assistant_admin','/tutors',true], ['assistant_admin','/users',false],
  ['assistant_admin','/reports/audit',false],
  ['assistant_admin','/payroll',false], ['assistant_admin','/finance',true],
  ['assistant_admin','/finance/reviews',false], ['assistant_admin','/enrolment',true],
  ['assistant_admin','/private-classes',true],
  ['tutor','/payroll',true], ['tutor','/my-classes',true],
  ['tutor','/users',false], ['tutor','/settings',false], ['tutor','/finance',true],
  ['finance_officer','/finance',false], ['finance_officer','/finance/reviews',false],
  ['finance_officer','/users',false],
  ['academic_coordinator','/academics',false], ['academic_coordinator','/users',false],
];
for (const [role,path,expected] of matrix) {
  assert.equal(canAccessPath(role,path),expected,role + ' ' + path);
}

const preApproval = new Set(['/profile','/change-password','/enrolment','/finance']);
const appSource = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const guardedRoutes = [...appSource.matchAll(/<AllowedArea path="([^"]+)"/g)].map(m=>m[1]);
assert.ok(guardedRoutes.length > 20, 'the app must still guard its business routes');
for (const path of guardedRoutes) {
  assert.ok(DLI_ROLES.some(r=>canAccessPath(r,path)),'gated route must be reachable: '+path);
  assert.equal(canAccessPath('student',path,false),preApproval.has(path),'Unapproved Student access: '+path);
}
for (const path of preApproval) {
  assert.equal(canAccessPath('student',path,false),true,'Student application/profile access: '+path);
}
for (const path of ['/','/people','/academics','/timetable','/classes','/my-classes',
  '/learning','/assessments','/schedule','/attendance','/communications','/study']) {
  assert.equal(canAccessPath('student',path,true),true,'Approved Student route: '+path);
  assert.equal(canAccessPath('student',path,false),false,'Unapproved Student route denied: '+path);
}
for (const path of ['/users','/finance/reviews','/payroll','/settings','/reports/audit']) {
  assert.equal(canAccessPath('student',path,true),false,'Student privileged route denied: '+path);
}
assert.equal(canAccessPath('student','/finance/overview',false),false,'Unapproved student cannot see finance overview');
assert.equal(canAccessPath('student','/study',false),false,'Unapproved student cannot see class content');
for (const role of DLI_ROLES) assert.equal(canAccessPath(role,'/communications',role==='student'),true,role+' can reach restricted direct-chat screen');
assert.equal(canAccessPath('student','/communications',false),false,'Pre-approval Student cannot reach messaging');
assert.equal(accountRoleLabel({role:'student'}),'Student');
console.log('Student access role-matrix regressions passed: '+matrix.length+' cases and '+guardedRoutes.length+' app-guarded routes.');
