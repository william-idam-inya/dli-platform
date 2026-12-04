import {useCallback,useEffect,useState} from 'react';
import {BellRing,ChevronRight,X} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useAuth} from '../auth/AuthProvider';
import {supabase} from '../lib/supabase';

type Announcement={id:string;title:string;body:string;published_at:string|null};
const DISMISSED_KEY='dli-dismissed-urgent-announcements';
function dismissedIds(){try{return new Set<string>(JSON.parse(localStorage.getItem(DISMISSED_KEY)||'[]'));}catch{return new Set<string>();}}

export default function AnnouncementTicker(){
 const {account}=useAuth();
 const [items,setItems]=useState<Announcement[]>([]);
 const [loading,setLoading]=useState(true);
 const [dismissed,setDismissed]=useState<Set<string>>(()=>dismissedIds());
 const refresh=useCallback(async()=>{
  if(!supabase||!account){setItems([]);setLoading(false);return;}
  let query=supabase.from('in_app_announcements')
   .select('id,title,body,published_at').eq('status','published')
   .eq('is_urgent',true);
  if(account.role!=='owner'&&account.role!=='admin')query=query.eq('audience_role',account.role);
  const result=await query.order('published_at',{ascending:false}).limit(5);
  setItems(result.error?[]:(result.data??[]) as Announcement[]);setLoading(false);
 },[account?.id,account?.role]);
 useEffect(()=>{void refresh();const timer=window.setInterval(()=>void refresh(),60000);return()=>window.clearInterval(timer);},[refresh]);
 const visible=items.filter(item=>!dismissed.has(item.id));
 function dismiss(id:string){
  setDismissed(old=>{const next=new Set(old);next.add(id);try{localStorage.setItem(DISMISSED_KEY,JSON.stringify([...next]));}catch{/* The ticker remains dismissible for this session. */}return next;});
 }
 const current=visible[0];
 return <aside className={'dli-announcement-ticker'+(current?' has-update':'')} aria-label="Platform announcements" aria-live={current?'polite':'off'}>
  <span className="dli-ticker-mark" aria-hidden="true"><BellRing size={15}/></span>
  <strong>{current?'Urgent update':'Platform updates'}</strong>
  {loading?<span className="dli-ticker-message">Checking for updates…</span>:
   current?<Link className="dli-ticker-message" to="/communications?tab=broadcasts" title={current.body}>{current.title}<ChevronRight size={14}/></Link>:
   <span className="dli-ticker-message">No urgent updates at this time.</span>}
  {current&&<button className="dli-ticker-dismiss" type="button" aria-label="Dismiss this announcement" onClick={()=>dismiss(current.id)}><X size={15}/></button>}
  <Link className="dli-ticker-all" to="/communications?tab=broadcasts">All updates</Link>
 </aside>;
}
