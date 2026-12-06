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
assert.ok(payroll.includes('<section className="payroll-cycles" aria-label="Tutor payout schedule">'),
 'Finance payout schedule needs a real accessible label');
assert.ok(finance.includes('<TutorPayrollPage/>')&&
 finance.includes('<PaidPlanSettings/>'),
 'Finance functionality must remain unchanged');
assert.ok(!read('src/editorial-platform.css').includes('data-dli-focus-panel')&&
 !read('src/mobile-overlay-resilience.css').includes('data-dli-focus-panel'),
 'Retired focus selectors must not continue hiding sections');
console.log('Q71: one topbar title, inline panels and labelled finance payout schedule verified.');
