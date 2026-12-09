#!/usr/bin/env node
// Source-level mobile and overlay contract; not a browser viewport test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const shell=read('src/components/AppShell.tsx');
const css=read('src/redesign.css')+'\n'+read('src/editorial-platform.css');
const main=read('src/main.tsx');
const forward=read('src/pages/DirectMessagesPage.tsx');
const profile=read('src/components/ChatMemberProfileOverlay.tsx');
const paid=read('src/pages/PaidEnrollmentPage.tsx');
const payroll=read('src/pages/TutorPayrollPage.tsx');
assert.ok(main.includes("import './redesign.css'"),'Redesign stylesheet must load');
for(const token of ['role="dialog"','aria-modal="true"','closeRef.current?.focus()',
 'event.key===\'Escape\'','event.key!==\'Tab\'','document.body.style.overflow=\'hidden\'',
 'triggerRef.current?.focus()'])assert.ok(shell.includes(token),'Accessible mobile drawer missing '+token);
for(const token of ['@media(max-width:767px)','display:flex; justify-content:space-between;',
 '.mobile-backdrop','.redesign-mobile-drawer','overflow:visible',
 'table tbody tr{','flex-wrap:wrap'])assert.ok(css.includes(token),'Mobile layout safeguard missing '+token);
assert.ok(!shell.includes('CallProvider')&&!shell.includes('dli-primary-tabs'),'Retired call and duplicate nav shells');
assert.ok(forward.includes('forwardTarget&&createPortal('),'Message forward dialog is safely portalled');
assert.ok(profile.includes('createPortal('),'Member profile dialog remains portalled');
assert.ok(paid.includes("import {createPortal} from 'react-dom'")&&paid.includes('{preview&&createPortal(<div'),
 'Student payment evidence preview remains in a viewport layer');
assert.ok(payroll.includes("storage.from('dli-tutor-payout-proofs').download(payment.receipt_path)")&&
 payroll.includes('onClick={() => void download(payment)}'),
 'Tutor transfer evidence remains available through the private download workflow');
console.log('Q49 mobile drawer focus handling, responsive tables and current payment evidence workflows verified at source level.');
