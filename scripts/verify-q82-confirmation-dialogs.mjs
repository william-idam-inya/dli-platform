#!/usr/bin/env node
// Q82 accessible confirmation regression guard. Source-only; no user data or actions.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

function auditTsx(directory){
 for(const entry of readdirSync(new URL('../'+directory,import.meta.url),{withFileTypes:true})){
  const path=directory+entry.name;
  if(entry.isDirectory())auditTsx(path+'/');
  else if(entry.name.endsWith('.tsx'))
   assert.doesNotMatch(read(path),/window\.(?:confirm|prompt)\s*\(/,
    'Use the shared accessible dialog in '+path);
 }
}

const shell=read('src/components/AppShell.tsx');
const service=read('src/components/ConfirmationDialogService.tsx');
const modal=read('src/components/ModalDialog.tsx');
assert.ok(shell.includes("import {ConfirmationDialogHost} from './ConfirmationDialogService';")&&
 shell.includes('<ConfirmationDialogHost/>'),'The shared dialog host must be mounted once in the app shell');
assert.ok(service.includes('if(!dispatchRequest){resolve(null);return;}')&&
 service.includes('export async function confirmAction')&&
 service.includes('export function promptAction')&&
 service.includes('waiting.current.splice(0).forEach(item=>item.resolve(null))'),
 'Confirmation and prompt requests must fail closed and resolve if the host unmounts');
assert.ok(modal.includes('role="dialog" aria-modal="true"')&&
 modal.includes("if(event.key==='Escape')")&&modal.includes("if(event.key!=='Tab'||!panel.current)return"),
 'The shared dialog must expose modal semantics and keyboard focus handling');
auditTsx('src/');
console.log('Q82 shared accessible confirmation, cancellation and native-dialog retirement verified.');
