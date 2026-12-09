#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const shell=read('src/components/AppShell.tsx');
const dash=read('src/pages/DashboardPage.tsx');
const auth=read('src/auth/AuthPages.tsx');
const pass=read('src/auth/PasswordInput.tsx');
const profile=read('src/pages/MemberProfilePage.tsx');
const enrollment=read('src/pages/PaidEnrollmentPage.tsx');
const nav=read('src/data/navigation.ts');
const styles=read('src/design-system.css');
for(const phrase of ['navigationItems.filter','aria-label="Main navigation"','aria-modal="true"',"event.key==='Escape'",'OfficialDliLogo','{children}']){
  assert.ok(shell.includes(phrase),'Q15 missing responsive role-based shell: '+phrase);
}
for(const phrase of ['dli-dashboard-grid','Your workspace','Study resources',
 'Google Drive folder for each assigned subject','communications?tab=messages',
 'communications?tab=broadcasts',"canAccessPath(account.role,'/study',account.hasStudentAccess)"])
  assert.ok(dash.includes(phrase),'Q15 dashboard missing: '+phrase);
assert.match(shell, /<div className="redesign-topbar-actions">[\s\S]*?<WorkspaceNotificationBell[\s\S]*?<ProfileAvatar/,
 'The authenticated header groups notifications and profile picture on the right');
assert.doesNotMatch(shell, /redesign-topbar-center|redesign-profile-label/);
for(const phrase of ['id="login-email" name="username"','id="login-password" name="password"',"new FormData(event.currentTarget)",'PasswordInput'])
  assert.ok(auth.includes(phrase),'Q15 login/autofill regression: '+phrase);
for(const phrase of ["type={visible ? 'text' : 'password'}",'aria-pressed={visible}','type="button"'])
  assert.ok(pass.includes(phrase),'Q15 password reveal missing: '+phrase);
assert.ok(styles.includes('--dli-tap-size: 44px'));
assert.match(styles,/env\(safe-area-inset-bottom\)/);
assert.ok(read('src/main.tsx').includes("import './design-system.css'"));
for(const phrase of ["dli_member_profiles","dli-profile-changed",'preferred_theme'])
  assert.ok(profile.includes(phrase),'Saved profile contract missing: '+phrase);
for(const phrase of ["programmeChoices(catalogue)","levelChoices(catalogue,programme)","subjectChoices(catalogue,programme,level)","validSubjectSelection(catalogue,programme,level,selected)","dli_enrolment_catalogue","dli_apply_paid_v2"])
  assert.ok(enrollment.includes(phrase),'Q15 enrolment hierarchy missing: '+phrase);
assert.ok(nav.includes('navigationItems')&&nav.includes("path:'/academics'"));
const classSource=read('src/pages/ClassesWorkspacePage.tsx');
assert.ok(classSource.includes("label:'Group of 5 Students'"),
  'Q15 class tier must display the approved Group of 5 Students label');
assert.ok(!read('src/pages/ClassesWorkspacePage.tsx').includes('Group of 5 · Science'));
assert.ok(read('src/pages/AcademicSetupPage.tsx').includes('Choose an academic level'));
assert.ok(read('src/auth/permissions.ts').includes("role==='student'&&!hasStudentAccess"),
  'Student workspace routes must require approved access');
assert.doesNotMatch(shell,/https?:\/\/localhost/);
assert.doesNotMatch(dash,/SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY/);
console.log('Q15 safe UI parity verified: mobile navigation, role scoping, learning, profile, login, enrolment and neutral class label.');
