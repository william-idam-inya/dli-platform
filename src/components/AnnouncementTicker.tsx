import {useCallback,useEffect,useState} from 'react';
import {BellRing,X} from 'lucide-react';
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
 const current=visible[0];
 function dismiss(id:string){
  setDismissed(old=>{const next=new Set(old);next.add(id);try{localStorage.setItem(DISMISSED_KEY,JSON.stringify([...next]));}catch{/* The ticker remains dismissible for this session. */}return next;});
 }
 return <aside className="dli-announcement-ticker" aria-label="Platform updates">
  <span className="dli-ticker-mark" aria-hidden="true"><BellRing size={14}/></span>
  <strong className="dli-ticker-label">Platform updates</strong>
  <div className="dli-ticker-viewport">
   {loading?<span className="dli-ticker-empty">Checking for updates…</span>:
    visible.length>0?<div className="dli-ticker-track">
     <div className="dli-ticker-run">
      {visible.map(item=><Link key={item.id} className="dli-ticker-message"
        to="/communications?tab=broadcasts" title={item.body}>{item.title}</Link>)}
     </div>
     <div className="dli-ticker-run" aria-hidden="true">
      {visible.map(item=><span key={item.id} className="dli-ticker-message">{item.title}</span>)}
     </div>
    </div>:<span className="dli-ticker-empty">No urgent updates at this time.</span>}
  </div>
  {current&&<button className="dli-ticker-dismiss" type="button" aria-label="Dismiss current update"
    onClick={()=>dismiss(current.id)}><X size={14}/></button>}
  <Link className="dli-ticker-all" to="/communications?tab=broadcasts">All updates</Link>
  <span className="sr-only" aria-live="polite">{loading?'Checking for platform updates.':
   visible.length?`${visible.length} urgent platform update${visible.length===1?'':'s'} available.`:
   'No urgent platform updates are available.'}</span>
 </aside>;
}
