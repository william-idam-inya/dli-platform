#!/usr/bin/env node
// Source-level shell geometry contract; authenticated browser measurements remain separate.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const shell=read('src/components/AppShell.tsx');
const css=read('src/redesign.css')+'\n'+read('src/editorial-platform.css');
const nav=read('src/data/navigation.ts');
const search=read('src/components/SearchBarWithMediaScope.tsx');
assert.equal((shell.match(/<GlobalSearch\/>/g)||[]).length,2,'Global search has desktop and mobile placements');
assert.ok(shell.includes("{!mobileOpen&&<GlobalSearch/>}")&&
 shell.includes('<div className="redesign-mobile-search"><GlobalSearch/></div>'),
 'Only one global search placement mounts at a time to avoid duplicate realtime subscriptions');
assert.equal((shell.match(/<header className="redesign-topbar">/g)||[]).length,1,'One compact app header required');
assert.ok(!shell.slice(shell.indexOf('<header className="redesign-topbar">'),shell.indexOf('<AnnouncementTicker/>')).includes('GlobalSearch'),
 'Global search stays outside the compact title/profile/notification header');
assert.ok(search.includes('useId()')&&search.includes('id={queryId}')&&search.includes('id={scopeMenuId}')&&
 search.includes('id={resultsId}'),'Each global search mount requires unique accessible ids');
for(const token of ['redesign-page-title','redesign-profile-label','WorkspaceNotificationBell','AnnouncementTicker','ClassReminderBanner'])
 assert.ok(shell.includes(token),'Compact header or shell alert is missing '+token);
assert.ok(!shell.includes('redesign-search')&&!shell.includes('DliMessageBadge'),'Search and message shortcuts are not duplicated in the header');
assert.ok(!shell.includes('dli-primary-tabs')&&!shell.includes('mobile-bottom-nav'),'Duplicate navigation bars removed');
for(const token of ['height:var(--rd-header-height)','--rd-header-height:56px','--rd-sidebar-width:220px',
 '@media(max-width:767px)','display:flex; justify-content:space-between',
 'position:sticky;top:0','text-overflow:ellipsis'])
 assert.ok(css.includes(token),'Header/sidebar layout contract missing '+token);
assert.equal((nav.match(/label:'Overview'/g)||[]).length,1,'Only one overview navigation destination');
assert.ok(shell.includes('redesign-sidebar-search'),'Media scope dropdown belongs to the sidebar utility area');
console.log('Q48 compact title/profile/notification header, persistent ticker, single navigation, and mobile geometry verified at source level.');
