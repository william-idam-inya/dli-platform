import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Pencil, Save, ShieldCheck, UserRound, X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { displayRoleLabel, type DliRole } from '../auth/permissions';
import { supabase } from '../lib/supabase';
import { profileRoleLabel, type RoleProfile } from '../lib/roleProfiles';
import '../components/RoleProfileFields.css';
type Basic={id:string;auth_user_id:string;full_name:string;email:string;role:DliRole;status:string};
type Private={personal_name:string;date_of_birth:string;avatar_path:string;updated_at:string};
type StudentDraft={full_name:string;school_name:string;school_class:string;academic_interest:string;country:string;state_name:string;city:string};
const emptyStudentDraft:StudentDraft={full_name:'',school_name:'',school_class:'',academic_interest:'',country:'',state_name:'',city:''};
const WAT_DATE=new Intl.DateTimeFormat('en-NG',{timeZone:'Africa/Lagos',day:'numeric',month:'short',year:'numeric'});
function humanDate(value:string|null|undefined){
 if(!value)return null;
 const parsed=new Date(value.length===10?value+'T12:00:00+01:00':value);
 return Number.isNaN(parsed.getTime())?null:WAT_DATE.format(parsed);
}
function statusLabel(value:string){
 const labels:Record<string,string>={active:'Active',inactive:'Inactive',archived:'Archived',suspended:'Suspended',pending:'Pending'};
 return labels[value]??'Status unavailable';
}
export default function MemberDetailPage(){
 const {userId}=useParams<{userId:string}>();
 const {account}=useAuth();
 const [member,setMember]=useState<Basic|null>(null);
 const [personal,setPersonal]=useState<Private|null>(null);
 const [detail,setDetail]=useState<RoleProfile|null>(null);
 const [photo,setPhoto]=useState<string|null>(null);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [loading,setLoading]=useState(true);
 const [editing,setEditing]=useState(false);
 const [saving,setSaving]=useState(false);
 const [studentDraft,setStudentDraft]=useState<StudentDraft>(emptyStudentDraft);
 const mayView=account?.role==='admin'||account?.role==='owner';
 useEffect(()=>{
  if(!supabase||!mayView||!userId||!/^[0-9a-f-]{36}$/i.test(userId)){setLoading(false);return;}
  const client=supabase;let active=true;let url:string|null=null;
  async function load(){
   setLoading(true);setError('');
   try{
    // Audit server-side before any sensitive profile fetch. Deny on audit failure.
    const log=await client.rpc('dli_log_profile_view',{p_user_id:userId});
    if(log.error||log.data!==true)throw new Error('You are not authorised to view this member profile.');
    const [a,p,d]=await Promise.all([
     client.from('authorised_users').select('id,auth_user_id,full_name,email,role,status').eq('auth_user_id',userId).maybeSingle(),
     client.from('dli_member_profiles').select('personal_name,date_of_birth,avatar_path,updated_at').eq('user_id',userId).maybeSingle(),
     client.from('dli_role_profiles').select('*').eq('user_id',userId).maybeSingle(),
    ]);
    if(a.error||!a.data)throw new Error('This registered member could not be viewed.');
    if(p.error||d.error)throw new Error('The private profile could not be loaded securely.');
    if(!active)return;
    setMember(a.data as Basic);setPersonal(p.data as Private|null);setDetail(d.data as RoleProfile|null);
    setStudentDraft({full_name:a.data.full_name,school_name:d.data?.school_name??'',
      school_class:d.data?.school_class??'',academic_interest:d.data?.academic_interest??'',
      country:d.data?.country??'',state_name:d.data?.state_name??'',city:d.data?.city??''});
    if(p.data?.avatar_path){
      const img=await client.storage.from('dli-member-avatars').download(p.data.avatar_path);
      if(!active)return;
      if(!img.error&&img.data){url=URL.createObjectURL(img.data);setPhoto(url);}
    }
   }catch(cause){
    console.error('Member profile load failed',cause);
    if(active)setError('This member profile could not be loaded. Refresh and try again.');
   }
   finally{if(active)setLoading(false);}
  }
  void load();
  return()=>{active=false;if(url)URL.revokeObjectURL(url);};
 },[userId,mayView]);
 async function saveStudentProfile(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!supabase||!member||member.role!=='student'||saving)return;
  const draft={full_name:studentDraft.full_name.trim(),school_name:studentDraft.school_name.trim(),
   school_class:studentDraft.school_class.trim(),academic_interest:studentDraft.academic_interest.trim(),
   country:studentDraft.country.trim(),state_name:studentDraft.state_name.trim(),city:studentDraft.city.trim()};
  if(draft.full_name.length<2||draft.full_name.length>160||draft.school_name.length>180||
     draft.school_class.length>80||draft.academic_interest.length>220||draft.country.length>100||
     draft.state_name.length>120||draft.city.length>120||
     (!draft.country&&draft.state_name.length>0)||(!draft.state_name&&draft.city.length>0)){
   setError('Check the student name, school and location fields, then try again.');return;
  }
  setSaving(true);setError('');setNotice('');
  try{
   const result=await supabase.rpc('dli_admin_update_student_profile',{
    p_user_id:member.auth_user_id,p_full_name:draft.full_name,p_school_name:draft.school_name,
    p_school_class:draft.school_class,p_academic_interest:draft.academic_interest,
    p_country:draft.country,p_state_name:draft.state_name,p_city:draft.city,
   });
   if(result.error||result.data!==true){console.error('Student profile update failed',result.error);setError('Student details were not saved. Check your access and try again.');return;}
   setMember({...member,full_name:draft.full_name});
   setDetail(current=>({...current,...draft,user_id:member.auth_user_id,
    qualification:current?.qualification??'',specializations:current?.specializations??[],
    experience_years:current?.experience_years??null,institution:current?.institution??'',
    professional_title:current?.professional_title??'',department:current?.department??'',
    role_responsibilities:current?.role_responsibilities??''}));
   setStudentDraft(draft);setEditing(false);setNotice('Student details saved and recorded in the audit history.');
  }catch(cause){console.error('Student profile update failed',cause);setError('Student details could not be saved. Refresh and try again.');}
  finally{setSaving(false);}
 }
 const field=(label:string,value:string|number|null|undefined)=>value===null||value===undefined||value===''?null:
  <div className="dli-detail-field" key={label}><dt>{label}</dt><dd>{value}</dd></div>;
 if(!mayView)return <div className="module-page"><h1>Profile restricted</h1><p>Only the DLI Owner and Admin can open members' full private profiles.</p></div>;
 return <div className="module-page dli-member-detail">
  <Link className="back-link" to={member?.role==='student'?'/people?tab=students':'/people?tab=staff'}><ArrowLeft size={16}/> {member?.role==='student'?'Student records':'People directory'}</Link>
  <div className="module-page-hero"><span className="module-page-icon"><UserRound size={25}/></span>
    <div className="module-page-copy">
      <h1>Member profile</h1>
    </div></div>
  {loading&&<p role="status">Checking role permissions and loading profile…</p>}
  {error&&<p className="auth-feedback error" role="alert">{error}</p>}
  {!loading&&member&&<section className="panel">
    <div className="dli-member-detail-header">
      <div className="dli-member-detail-avatar">{photo?<img src={photo} alt="Member profile photograph"/>:<UserRound size={35}/>}</div>
      <div><h2>{personal?.personal_name||member.full_name}</h2>
       <p>{displayRoleLabel(member.role)} · {statusLabel(member.status)}</p>
       <small>{member.email}</small></div>
    </div>
    {member.role==='student'&&<div className="academic-top-actions">
      <button className="user-outline-button" type="button" disabled={saving} onClick={()=>{setEditing(value=>!value);setError('');}}>
        <Pencil size={15}/>{editing?'Close editor':'Edit student details'}
      </button>
      <Link className="user-outline-button" to={'/classes?registry='+encodeURIComponent(member.id)}>
        Manage assigned subjects &amp; fees
      </Link>
    </div>}
    {notice&&<p className="auth-feedback success" role="status">{notice}</p>}
    {editing&&member.role==='student'&&<form className="panel academic-form" onSubmit={event=>void saveStudentProfile(event)}>
      <h3>Edit student details</h3>
      <label htmlFor="student-full-name">Registered name</label>
      <input id="student-full-name" required minLength={2} maxLength={160} value={studentDraft.full_name}
        onChange={event=>setStudentDraft(current=>({...current,full_name:event.target.value}))}/>
      <label htmlFor="student-school-name">School</label>
      <input id="student-school-name" maxLength={180} value={studentDraft.school_name}
        onChange={event=>setStudentDraft(current=>({...current,school_name:event.target.value}))}/>
      <label htmlFor="student-school-class">School class</label>
      <input id="student-school-class" maxLength={80} value={studentDraft.school_class}
        onChange={event=>setStudentDraft(current=>({...current,school_class:event.target.value}))}/>
      <label htmlFor="student-academic-interest">Academic track or goal</label>
      <input id="student-academic-interest" maxLength={220} value={studentDraft.academic_interest}
        onChange={event=>setStudentDraft(current=>({...current,academic_interest:event.target.value}))}/>
      <label htmlFor="student-country">Country</label>
      <input id="student-country" maxLength={100} value={studentDraft.country}
        onChange={event=>setStudentDraft(current=>({...current,country:event.target.value}))}/>
      <label htmlFor="student-state">State or province</label>
      <input id="student-state" maxLength={120} value={studentDraft.state_name}
        onChange={event=>setStudentDraft(current=>({...current,state_name:event.target.value}))}/>
      <label htmlFor="student-city">City</label>
      <input id="student-city" maxLength={120} value={studentDraft.city}
        onChange={event=>setStudentDraft(current=>({...current,city:event.target.value}))}/>
      <p className="user-caption">Students share one access role. Assigned subjects, programme and fees are managed through the class workflow.</p>
      <div className="user-modal-actions">
        <button className="user-outline-button" type="button" disabled={saving} onClick={()=>setEditing(false)}><X size={15}/> Cancel</button>
        <button className="academic-submit" type="submit" disabled={saving}><Save size={15}/>{saving?'Saving…':'Save student details'}</button>
      </div>
    </form>}
    <h3>Institutional and personal details</h3>
    <dl className="dli-detail-grid">
      {field('Registered name',member.full_name)}
      {field('Personal name',personal?.personal_name)}
      {field('Date of birth',humanDate(personal?.date_of_birth))}
      {field('Role',displayRoleLabel(member.role))}
      {field('Account status',statusLabel(member.status))}
      {field('Last profile update',humanDate(personal?.updated_at))}
    </dl>
    <h3>{profileRoleLabel(member.role)}</h3>
    {detail?<dl className="dli-detail-grid">
      {field('School',detail.school_name)}
      {field('School class',detail.school_class)}
      {field('Academic track / goal',detail.academic_interest)}
      {field('Qualifications',detail.qualification)}
      {field('Teaching subjects',detail.specializations?.join(', '))}
      {field('Teaching experience',detail.experience_years===null?null:detail.experience_years+' years')}
      {field('Professional institution',detail.institution)}
      {field('Position',detail.professional_title)}
      {field('Department',detail.department)}
      {field('Responsibilities',detail.role_responsibilities)}
      {field('City',detail.city)}
      {field('State / province',detail.state_name)}
      {field('Country',detail.country)}
    </dl>:<p className="academic-empty">This member has not completed their extended role profile yet.</p>}
    <p className="dli-detail-privacy"><ShieldCheck size={16}/> City-level location only. Exact map pins and home coordinates are not stored.</p>
  </section>}
 </div>;
}
