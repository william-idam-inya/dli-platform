import {lazy,Suspense,useCallback,useEffect,useMemo,useState, type FormEvent} from 'react';
import {ExternalLink,FolderOpen,RefreshCw,Save} from 'lucide-react';
import {Navigate,useSearchParams} from 'react-router-dom';
import {useAuth} from '../auth/AuthProvider';
import {supabase} from '../lib/supabase';

type ClassRow={id:string;class_group_id:string;subject_name:string;tutor_name:string;weekday:number;starts_at:string;ends_at:string;state:'draft'|'published'|'archived';class_group_name:string;class_type:string};
type FolderRow={class_id:string;folder_url:string};
const AttendancePage=lazy(()=>import('./AttendancePage'));
const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const validFolderUrl=(value:string)=>/^https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/[A-Za-z0-9_-]+(?:[/?#][A-Za-z0-9_=&%-]*)?$/i.test(value);

export default function LearningHubPage(){
 const [params]=useSearchParams();
 const {account}=useAuth();const canEdit=Boolean(account&&['owner','admin','assistant_admin','tutor'].includes(account.role));
 const [classes,setClasses]=useState<ClassRow[]>([]);const [folders,setFolders]=useState<Record<string,string>>({});
 const [drafts,setDrafts]=useState<Record<string,string>>({});const [saving,setSaving]=useState('');const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');const [notice,setNotice]=useState('');
 const refresh=useCallback(async()=>{
  if(!supabase||!account){setLoading(false);setClasses([]);setFolders({});return;}
  setLoading(true);
  const [classResult,folderResult]=await Promise.all([
   supabase.from('teaching_classes').select('id,class_group_id,subject_name,tutor_name,weekday,starts_at,ends_at,state,class_group_name,class_type').order('weekday').order('starts_at').limit(500),
   supabase.from('dli_class_drive_folders').select('class_id,folder_url').limit(1000),
  ]);
  if(classResult.error){setError('Your authorised subject cards could not be loaded. Refresh or contact DLI administration.');setClasses([]);setFolders({});}
  else{
   setError('');setClasses((classResult.data??[]) as ClassRow[]);
   if(folderResult.error){setError('Drive folder links could not be loaded. The class list is available, but links are temporarily hidden.');setFolders({});}
   else setFolders(Object.fromEntries(((folderResult.data??[]) as FolderRow[]).map(item=>[item.class_id,item.folder_url])));
  }
  setLoading(false);
 },[account?.id,account?.role]);
 useEffect(()=>{void refresh();},[refresh]);
 const classesByGroup=useMemo(()=>{
  const groups=new Map<string,{key:string;label:string;rows:ClassRow[]}>();
  const wanted=params.get('class');
  for(const row of classes.filter(item=>!wanted||item.id===wanted||item.class_group_id===wanted)){
   const key=row.class_group_id||row.id;
   const group=groups.get(key)??{key,label:row.class_group_name||`${row.subject_name} classes`,rows:[]};
   group.rows.push(row);groups.set(key,group);
  }
  return [...groups.values()];
 },[classes,params]);
 async function saveFolder(event:FormEvent<HTMLFormElement>,row:ClassRow){
  event.preventDefault();if(!supabase||!canEdit||saving)return;
  const url=(drafts[row.id]??folders[row.id]??'').trim();
  if(url&&!validFolderUrl(url)){setError('Use a secure Google Drive folder URL, such as https://drive.google.com/drive/folders/…');return;}
  setSaving(row.id);setError('');setNotice('');
  const result=await supabase.from('dli_class_drive_folders').upsert({class_id:row.id,folder_url:url},{onConflict:'class_id'}).select('class_id').maybeSingle();
  if(result.error||!result.data)setError('The Drive folder link was not saved. Confirm this class is in your authorised scope and retry.');
  else{setFolders(current=>({...current,[row.id]:url}));setDrafts(current=>({...current,[row.id]:url}));setNotice(`${row.subject_name} Drive folder saved.`);}
  setSaving('');
 }
 const roleTitle=account?.role==='student'?(account.studentTier==='paid'?'Paid student resources':'Free student resources'):account?.role==='tutor'?'Tutor resources':'Class resources';
 const classTypeLabel=(value:string)=>({
  free_demo:'Free Demo',group_5_science:'Group of 5 students',group_10:'Group of 10 students',private_1_to_1:'One-to-one class',
 } as Record<string,string>)[value]??'DLI class';
 const classStateLabel=(value:string)=>value==='published'?'Published':value==='archived'?'Archived':'Draft';
 if(account?.role==='assistant_admin'&&params.get('tab')==='attendance')return <Navigate to="/study" replace/>;
 if(params.get('tab')==='quizzes'){
  const classId=params.get('class');
  return <Navigate to={classId?`/study?class=${encodeURIComponent(classId)}`:'/study'} replace/>;
 }
 if(params.get('tab')==='attendance')return <Suspense fallback={<p role="status">Loading attendance…</p>}><AttendancePage/></Suspense>;
 return <main className="dli-study-page">
  <header className="dli-study-intro"><div><p className="dli-eyebrow">Learning resources</p><h2>{roleTitle}</h2><p>Each subject opens its authorised Google Drive folder. DLI does not copy files or change Drive sharing permissions.</p></div>
   <button className="user-outline-button" type="button" disabled={loading} onClick={()=>void refresh()}><RefreshCw size={15}/>Refresh</button>
  </header>
  {error&&<p role="alert" className="auth-feedback error">{error}</p>}{notice&&<p role="status" className="auth-feedback success">{notice}</p>}
  {loading?<p className="dli-resource-empty" role="status">Loading your authorised subjects…</p>:classesByGroup.length===0?<section className="dli-resource-empty"><FolderOpen size={24}/><h3>No subject folders are assigned yet</h3><p>When DLI assigns you to a published class, its subject card and Google Drive folder will appear here.</p></section>:classesByGroup.map(({key,label,rows})=><section className="dli-resource-group" key={key}>
   <header><div><p className="dli-eyebrow">{classTypeLabel(rows[0].class_type)}</p><h3>{label}</h3></div><span>{rows.length} subject{rows.length===1?'':'s'}</span></header>
   <div className="dli-resource-grid">{rows.map(row=>{
    const current=drafts[row.id]??folders[row.id]??'';const isEditable=canEdit&&row.state!=='archived';const hasLink=Boolean(folders[row.id]);
    return <article className="dli-resource-card" key={row.id}>
     <div className="dli-resource-card-heading"><span className="dli-resource-folder-icon"><FolderOpen size={18}/></span><span className={'dli-resource-state '+row.state}>{classStateLabel(row.state)}</span></div>
     <p className="dli-eyebrow">Subject</p><h4>{row.subject_name}</h4>
     <p className="dli-resource-meta">{weekdays[row.weekday]} · {row.starts_at.slice(0,5)}–{row.ends_at.slice(0,5)} WAT</p>
     <p className="dli-resource-meta">Tutor · {row.tutor_name}</p>
     {isEditable&&<form className="dli-drive-link-form" onSubmit={event=>void saveFolder(event,row)}>
      <label htmlFor={'drive-folder-'+row.id}>Google Drive folder URL</label>
      <input id={'drive-folder-'+row.id} type="url" maxLength={2048} inputMode="url" placeholder="https://drive.google.com/drive/folders/…" value={current}
       onChange={event=>setDrafts(value=>({...value,[row.id]:event.target.value}))}/>
      <button className="user-outline-button" type="submit" disabled={saving===row.id||current===(folders[row.id]??'')}>
       <Save size={14}/>{saving===row.id?'Saving…':hasLink?'Save folder':'Add folder'}
      </button>
     </form>}
     {row.state==='published'&&hasLink?<a className="dli-drive-open" href={folders[row.id]} target="_blank" rel="noopener noreferrer"><FolderOpen size={16}/>Open Google Drive folder<ExternalLink size={14}/></a>:
      <p className="dli-drive-empty">{row.state==='published'?'A folder has not been linked to this subject yet.':'This draft subject is not visible to students yet.'}</p>}
    </article>;
   })}</div>
  </section>)}
 </main>;
}
