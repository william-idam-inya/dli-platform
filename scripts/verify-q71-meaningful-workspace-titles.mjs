#!/usr/bin/env node
// Q71: Keep titles in the single topbar and page sections in normal document flow.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const finance=read('src/pages/FinancePage.tsx');
const payroll=read('src/pages/TutorPayrollPage.tsx');
const shell=read('src/components/AppShell.tsx');
assert.ok(!existsSync(new URL('../src/components/WorkspaceFocus.tsx',import.meta.url))&&
 !existsSync(new URL('../src/components/WorkspaceFocus.css',import.meta.url))&&
 !shell.includes('WorkspaceFocus')&&shell.includes('<h1 className="redesign-page-title">')&&
 shell.includes('{children}'),
 'Retire the global panel shortcut layer and keep one page title with inline content');
assert.ok(payroll.includes("<h2>{isTutor?'My transfer status':'Manual tutor transfer records'}</h2>")&&
 payroll.includes('Only actual transfer amount, transfer date and tutor response are shown.'),
 'Keep the current actual-transfer history heading and avoid generated payout schedules');
assert.ok(finance.includes('if(isTutor)return <TutorPayrollPage/>')&&
 finance.includes('Individual private-class fee assignments and manual transfer verification are managed separately.'),
 'Keep the current role-specific finance routes and assigned-fee workflow');
assert.ok(!read('src/editorial-platform.css').includes('data-dli-focus-panel')&&
 !read('src/mobile-overlay-resilience.css').includes('data-dli-focus-panel'),
 'Retired focus selectors must not continue hiding sections');
console.log('Q71: one topbar title, inline panels and actual tutor transfer history verified.');
