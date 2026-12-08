import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {confirmAction} from '../components/ConfirmationDialogService';
import {BellRing,Check,ChevronRight,Megaphone,Plus,Radio,Send,Trash2} from 'lucide-react';
import {useAuth} from '../auth/AuthProvider';
import {supabase} from '../lib/supabase';
import {permanentlyDeleteAdminRecord} from '../lib/adminRecordDeletion';

type Role='owner'|'admin'|'assistant_admin'|'tutor'|'student';
type Announcement={id:string;title:string;body:string;audience_role:Role;status:'draft'|'published';is_urgent:boolean;author_id:string;published_at:string|null;created_at:string};
const roleNames:Record<Role,string>={owner:'DLI Founder',admin:'Admin',assistant_admin:'Assistant Admin',tutor:'Tutors',student:'Students'};
const roleOrder:Role[]=['student','tutor','assistant_admin','admin','owner'];
const asRole=(value:string):Role=>(value in roleNames?value:'student') as Role;
const dateLabel=(value:string|null)=>value?new Intl.DateTimeFormat('en-NG',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'Draft';

export default function BroadcastChannelsPage(){
 const {account}=useAuth();
 const [items,setItems]=useState<Announcement[]>([]);const [selectedChannel,setSelectedChannel]=useState<Role>('student');
 const [selectedId,setSelectedId]=useState('');const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);
 const [error,setError]=useState('');const [notice,setNotice]=useState('');
 const [title,setTitle]=useState('');const [body,setBody]=useState('');const [audience,setAudience]=useState<Role>('student');const [urgent,setUrgent]=useState(false);
 const role=account?.role as Role|undefined;
 const canCreate=['owner','admin','assistant_admin','tutor'].includes(role??'');
 const canReview=role==='owner';
 const canDelete=role==='owner'||role==='admin';
 const refresh=useCallback(async()=>{
  if(!supabase||!account){setItems([]);setLoading(false);return;}
  setLoading(true);
  const result=await supabase.from('in_app_announcements').select('id,title,body,audience_role,status,is_urgent,author_id,published_at,created_at').order('created_at',{ascending:false}).limit(100);
  setItems(result.error?[]:(result.data??[]) as Announcement[]);
  setError(result.error?'Broadcasts could not be loaded for this account.': '');setLoading(false);
 },[account?.id,account?.role]);
 useEffect(()=>{void refresh();},[refresh]);
 const channels=useMemo(()=>{
  const allowed=role==='owner'||role==='admin'?roleOrder:roleOrder.filter(item=>item===role||items.some(a=>a.audience_role===item&&a.author_id===account?.id&&a.status==='draft'));
  return allowed.length?allowed:[asRole(role??'student')];
 },[account?.id,items,role]);
 useEffect(()=>{if(!channels.includes(selectedChannel))setSelectedChannel(channels[0]);},[channels,selectedChannel]);
 const visible=useMemo(()=>items.filter(item=>item.audience_role===selectedChannel),[items,selectedChannel]);
 const selected=visible.find(item=>item.id===selectedId)??visible[0]??null;
 useEffect(()=>{if(selected&&selected.id!==selectedId)setSelectedId(selected.id);},[selected?.id,selectedId]);
 async function createDraft(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!supabase||!canCreate||saving)return;
  const cleanTitle=title.trim(),cleanBody=body.trim();
  if(cleanTitle.length<3||cleanTitle.length>160||cleanBody.length<10||cleanBody.length>5000){setError('Use a title of 3–160 characters and a message of 10–5,000 characters.');return;}
  setSaving(true);setError('');setNotice('');
  const result=await supabase.from('in_app_announcements').insert({title:cleanTitle,body:cleanBody,audience_role:audience,is_urgent:urgent}).select('id').maybeSingle();
  if(result.error||!result.data)setError('Draft was not saved. Confirm the account can create broadcasts and retry.');
  else{setTitle('');setBody('');setUrgent(false);setSelectedChannel(audience);setSelectedId(result.data.id);setNotice('Draft saved. The DLI Founder must publish it before recipients can see it.');await refresh();}
  setSaving(false);
 }
 async function publish(item:Announcement){
  if(!supabase||!canReview||item.status!=='draft'||item.author_id===account?.id||saving)return;
  if(!await confirmAction(`Publish “${item.title}” to ${roleNames[item.audience_role]}? Published broadcasts cannot be edited.`))return;
  setSaving(true);setError('');setNotice('');
  const result=await supabase.from('in_app_announcements').update({status:'published'}).eq('id',item.id).select('id').maybeSingle();
  if(result.error||!result.data)setError('The Founder approval could not be recorded. The draft is unchanged.');
  else{setNotice('Broadcast published.');await refresh();}
  setSaving(false);
 }
 async function deleteDraft(item:Announcement){
  if(!canDelete||item.status!=='draft'||saving)return;
  setSaving(true);setError('');setNotice('');
  const result=await permanentlyDeleteAdminRecord('broadcast_draft',item.id,item.title);
  if(result.state==='deleted'){
   setSelectedId('');setNotice(`“${item.title}” was permanently deleted.`);await refresh();
  }else if(result.state==='failed')setError(result.message);
  setSaving(false);
 }
 return <main className="dli-broadcast-page">
  <header className="dli-broadcast-intro"><div className="dli-broadcast-symbol"><Radio size={21}/></div><div><p className="dli-eyebrow">DLI communications</p><h2>Broadcast channels</h2><p>Published updates are read-only and reach only their selected DLI role.</p></div></header>
  {error&&<p className="auth-feedback error" role="alert">{error}</p>}{notice&&<p className="auth-feedback success" role="status">{notice}</p>}
  {canCreate&&<details className="dli-broadcast-composer"><summary><Plus size={16}/> Create a broadcast draft</summary>
   <form onSubmit={event=>void createDraft(event)}>
    <label>Audience<select value={audience} onChange={event=>setAudience(asRole(event.target.value))}>{roleOrder.map(item=><option key={item} value={item}>{roleNames[item]}</option>)}</select></label>
    <label>Headline<input required minLength={3} maxLength={160} value={title} onChange={event=>setTitle(event.target.value)} placeholder="A clear, specific update"/></label>
    <label>Message<textarea required minLength={10} maxLength={5000} rows={4} value={body} onChange={event=>setBody(event.target.value)} placeholder="Write the message for this audience."/></label>
    <label className="dli-broadcast-urgent"><input type="checkbox" checked={urgent} onChange={event=>setUrgent(event.target.checked)}/><BellRing size={15}/> Mark as urgent for the platform ticker</label>
    <p className="dli-broadcast-approval">A draft is visible only to permitted staff. The Founder publishes it in a separate approval step.</p>
    <button className="academic-submit" type="submit" disabled={saving}>{saving?'Saving…':<><Send size={15}/> Save draft</>}</button>
   </form>
  </details>}
  <section className="dli-broadcast-workspace" aria-label="Broadcast channels">
   <aside className="dli-broadcast-channels"><div className="dli-broadcast-list-heading"><h3>Channels</h3><span>{channels.length}</span></div>
    {channels.map(channel=>{const count=items.filter(item=>item.audience_role===channel&&item.status==='published').length;return <button type="button" key={channel} className={selectedChannel===channel?'selected':''} onClick={()=>{setSelectedChannel(channel);setSelectedId('');}}><span className="dli-channel-avatar"><Megaphone size={16}/></span><span><strong>{roleNames[channel]}</strong><small>{count} published update{count===1?'':'s'}</small></span><ChevronRight size={15}/></button>;})}
   </aside>
   <div className="dli-broadcast-stream"><header><div><p className="dli-eyebrow">Role channel</p><h3>{roleNames[selectedChannel]}</h3></div><span className="dli-channel-count">{visible.length} post{visible.length===1?'':'s'}</span></header>
    {loading?<p className="dli-broadcast-empty">Loading role-authorised broadcasts…</p>:!selected?<p className="dli-broadcast-empty">No updates in this channel yet.</p>:<article className="dli-broadcast-post" key={selected.id}>
     <div className="dli-broadcast-post-meta"><span>{selected.status==='published'?<><Check size={14}/> Published</>:'Draft awaiting approval'}</span>{selected.is_urgent&&<span className="dli-urgent-badge"><BellRing size={13}/> Urgent</span>}<time>{dateLabel(selected.published_at??selected.created_at)}</time></div>
     <h4>{selected.title}</h4><p className="dli-broadcast-post-body">{selected.body}</p>
     {selected.status==='draft'&&canReview&&selected.author_id!==account?.id&&<button className="academic-submit" type="button" disabled={saving} onClick={()=>void publish(selected)}><Check size={15}/> Publish broadcast</button>}
     {selected.status==='draft'&&canDelete&&<button className="user-outline-button user-danger" type="button" disabled={saving} onClick={()=>void deleteDraft(selected)}><Trash2 size={15}/> Delete draft permanently</button>}
     {selected.status==='draft'&&canReview&&selected.author_id===account?.id&&<p className="dli-broadcast-approval">You created this draft. Another authorised staff member must prepare a draft for Founder publication.</p>}
    </article>}
    <nav className="dli-broadcast-post-list" aria-label="Channel updates">{visible.map(item=><button key={item.id} type="button" className={selected?.id===item.id?'selected':''} onClick={()=>setSelectedId(item.id)}><span className="dli-post-status" data-status={item.status}/><span><strong>{item.title}</strong><small>{item.status==='draft'?'Draft · ':''}{dateLabel(item.published_at??item.created_at)}</small></span></button>)}</nav>
   </div>
  </section>
 </main>;
}
