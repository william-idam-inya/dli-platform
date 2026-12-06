#!/usr/bin/env node
// Q42: unified desktop sidebar, mobile drawer and focus handling contracts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const shell=read('src/components/AppShell.tsx');
const css=read('src/editorial-platform.css');
for(const part of ['PanelLeftOpen','PanelLeftClose',"localStorage.getItem('dli-redesign-sidebar')",
 'id="dli-desktop-sidebar"','title={collapsed?item.label:undefined}','aria-label={item.label}',
 'aria-expanded={!collapsed}','redesign-mobile-drawer',
 'input:not([disabled])',
 'aria-modal="true"',"event.key==='Escape'","event.key!=='Tab'",'{children}'])
 assert.ok(shell.includes(part),'Unified shell navigation/focus behavior missing '+part);
for(const part of ['--rd-sidebar-width: 232px','--rd-header-height: 62px',
 '.dli-redesign.dli-sidebar-collapsed { --rd-sidebar-width:72px; }',
 '.dli-redesign.dli-sidebar-collapsed .desktop-sidebar { transform:none; visibility:visible; pointer-events:auto; }',
 '.dli-redesign.dli-sidebar-collapsed .main-area { margin-left:var(--rd-sidebar-width); }',
 '.dli-redesign .main-area { margin-left:var(--rd-sidebar-width); }',
 '@media(max-width:767px)','@media(max-width:390px)', '.redesign-mobile-drawer'])
 assert.ok(css.includes(part),'Unified desktop/mobile layout rule missing '+part);
assert.ok(!shell.includes('WorkspaceFocus')&&!shell.includes('dli-workspace-trigger-row'),
 'Avoid a global secondary navigation row that hides page content');
assert.ok(!shell.includes('GuidedTour'),'Do not restore the retired Replay tour');
console.log('Q42 unified desktop sidebar, responsive drawer and focus management verified.');
