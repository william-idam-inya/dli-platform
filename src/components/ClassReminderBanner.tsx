import {useCallback,useEffect,useState} from 'react';
import {CalendarClock,ExternalLink} from 'lucide-react';
import {useAuth} from '../auth/AuthProvider';
import {supabase} from '../lib/supabase';

type Meeting={id:string;title:string;meet_url:string;starts_at:string;ends_at:string};
function reminderLabel(startsAt:string,endsAt:string,now:number){
 const start=new Date(startsAt).getTime(),end=new Date(endsAt).getTime();
 if(start<=now&&end>now)return 'Happening now';
 const minutes=Math.max(1,Math.ceil((start-now)/60000));
 return minutes===1?'Starts in 1 minute':`Starts in ${minutes} minutes`;
}
export default function ClassReminderBanner(){
 const {account}=useAuth();const [meeting,setMeeting]=useState<Meeting|null>(null);const [now,setNow]=useState(Date.now());
 const refresh=useCallback(async()=>{
  if(!supabase||!account){setMeeting(null);return;}
  const current=Date.now();setNow(current);
  const result=await supabase.from('dli_external_meetings')
   .select('id,title,meet_url,starts_at,ends_at').eq('status','scheduled')
   .gte('ends_at',new Date(current).toISOString()).order('starts_at').limit(20);
  const next=((result.data??[]) as Meeting[]).find(item=>{
   const start=new Date(item.starts_at).getTime(),end=new Date(item.ends_at).getTime();
   return end>current&&start-current<=30*60*1000;
  });
  setMeeting(result.error?null:next??null);
 },[account?.id]);
 useEffect(()=>{void refresh();const timer=window.setInterval(()=>void refresh(),60000);return()=>window.clearInterval(timer);},[refresh]);
 if(!meeting)return null;
 return <aside className="dli-class-reminder" aria-label="Upcoming class reminder">
  <span className="dli-reminder-icon"><CalendarClock size={16}/></span>
  <span className="dli-reminder-copy"><strong>{reminderLabel(meeting.starts_at,meeting.ends_at,now)}</strong><span>{meeting.title}</span></span>
  <a href={meeting.meet_url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/> Join Meet</a>
 </aside>;
}
