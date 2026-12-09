import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {confirmAction} from '../components/ConfirmationDialogService';
import {createPortal} from 'react-dom';
import { BookOpen, CheckCircle2, Copy, Download, Eye, RefreshCw, Upload, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { supabase } from '../lib/supabase';
import { profileMissing, type RoleProfile } from '../lib/roleProfiles';
import { programmeChoices, levelChoices, subjectChoices, validSubjectSelection, type EnrolmentCatalogueRow } from '../lib/enrolmentCatalogue';
import './PaidEnrollmentPage.css';

type Subject={id:string;name:string};
type CatalogueRow=EnrolmentCatalogueRow;
type Request={id:string;student_id:string;programme_id:string;programme_name:string;subject_ids:string[];amount_ngn:number|string;
 status:'awaiting_payment'|'submitted'|'approved'|'rejected';submitted_at:string;review_note:string};
type Proof={id:string;request_id:string;student_id:string;object_path:string;submitted_at:string};
type Bank={bank_name:string;account_name:string;account_number:string;is_active:boolean};
type ProgrammeEnrolment={programme_id:string;programme_name:string;enrolled_at:string};
const statusText:Record<Request['status'],string>={
 awaiting_payment:'Awaiting bank transfer and evidence',
 submitted:'Receipt submitted · awaiting manual verification',
 approved:'Programme approved',
 rejected:'Evidence rejected · contact DLI support',
};
const money=(v:number|string)=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:2}).format(Number(v));
const managerRoles=['owner','admin'];

export default function PaidEnrollmentPage({registration=false,initialProgramme=null}:{registration?:boolean;initialProgramme?:string|null}={}){
 const {account,authUserId,refresh:refreshAccess}=useAuth();
 const isManager=Boolean(account&&managerRoles.includes(account.role));
 const isStudent=account?.role==='student';
 const [subjects,setSubjects]=useState<Subject[]>([]);
 const [catalogue,setCatalogue]=useState<CatalogueRow[]>([]);
 const [programme,setProgramme]=useState(initialProgramme??'');
 const [level,setLevel]=useState('');
 const [selected,setSelected]=useState<string[]>([]);
 const [requests,setRequests]=useState<Request[]>([]);
 const [enrolments,setEnrolments]=useState<ProgrammeEnrolment[]>([]);
 const [studentNames,setStudentNames]=useState<Record<string,string>>({});
 const [proofs,setProofs]=useState<Proof[]>([]);
 const [bank,setBank]=useState<Bank|null>(null);
 const [programmeFee,setProgrammeFee]=useState<number|null>(null);
 const [programmeFeeState,setProgrammeFeeState]=useState<'idle'|'loading'|'ready'|'unavailable'>('idle');
 const [preview,setPreview]=useState<{url:string;name:string;mime:string}|null>(null);
 const previewUrl=useRef<string|null>(null);
 const [applicationsOpen,setApplicationsOpen]=useState<boolean|null>(null);
 const [studentProfileReady,setStudentProfileReady]=useState<boolean|null>(null);
 const [files,setFiles]=useState<Record<string,File|null>>({});
 const [reviewNotes,setReviewNotes]=useState<Record<string,string>>({});
 const [bankRefs,setBankRefs]=useState<Record<string,string>>({});
 const [creditDates,setCreditDates]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);

 const load=useCallback(async()=>{
  if(!supabase||!account||(!isStudent&&!isManager)){setLoading(false);return;}
  setLoading(true);
  try{
   const [s,r,p,b,control,active]=await Promise.all([
    isStudent?supabase.rpc('dli_enrolment_catalogue'):
       Promise.resolve({data:[] as CatalogueRow[],error:null}),
    supabase.from('dli_enrollment_requests')
      .select('id,student_id,programme_id,programme_name,subject_ids,amount_ngn,status,submitted_at,review_note')
      .order('submitted_at',{ascending:false}).limit(200),
    supabase.from('dli_enrollment_proofs').select('id,request_id,student_id,object_path,submitted_at').limit(200),
    isStudent?supabase.from('private_bank_details').select('bank_name,account_name,account_number,is_active').maybeSingle():
      Promise.resolve({data:null,error:null}),
    supabase.from('dli_operational_controls').select('is_enabled').eq('setting_key','paid_enrolment_open').maybeSingle(),
    isStudent&&authUserId?supabase.from('dli_programme_enrolments')
      .select('programme_id,programme_name,enrolled_at').eq('student_id',authUserId).order('enrolled_at',{ascending:false})
      :Promise.resolve({data:[],error:null}),
   ]);
   if([s,r,p,b,control,active].some(x=>x.error)||!control.data){
    setError('The enrolment data could not be verified. Refresh before continuing.');return;
   }
   const rows=(s.data??[]) as CatalogueRow[];
   setCatalogue(rows);
   setSubjects([...new Map(rows.filter(item=>item.subject_id&&item.subject_name)
     .map(item=>[item.subject_id!,{id:item.subject_id!,name:item.subject_name!}])).values()]);
   setRequests(([...(r.data??[])] as Request[]).sort((a,b)=>Number(b.status==='submitted')-Number(a.status==='submitted') || b.submitted_at.localeCompare(a.submitted_at)));
   setEnrolments((active.data??[]) as ProgrammeEnrolment[]);
   if(isManager){
     const studentIds=[...new Set((r.data??[]).map(item=>item.student_id))];
     if(studentIds.length){
       const names=await supabase.from('authorised_users')
         .select('auth_user_id,full_name').in('auth_user_id',studentIds);
       if(names.error){setError('Student names could not be loaded securely.');}
       else setStudentNames(Object.fromEntries((names.data??[])
         .filter(row=>row.auth_user_id).map(row=>[row.auth_user_id,row.full_name])));
     }else setStudentNames({});
   }
   setProofs((p.data??[]) as Proof[]);
   setBank((b.data??null) as Bank|null);
   setApplicationsOpen(Boolean(control.data.is_enabled));
   if(isStudent&&registration)setStudentProfileReady(true);
   else if(isStudent){
     const auth=await supabase.auth.getUser();
     if(auth.error||!auth.data.user){setStudentProfileReady(null);}
     else{
       const result=await supabase.from('dli_role_profiles').select('*')
        .eq('user_id',auth.data.user.id).maybeSingle();
       setStudentProfileReady(result.error?null:Boolean(result.data&&
         profileMissing(result.data as RoleProfile,'student').length===0));
     }
   }
   setError(null);
  }catch(cause){console.error('Student plan data load failed',cause);setError('Student plan information could not be loaded right now. Please try again.');}
  finally{setLoading(false);}
 },[account?.id,authUserId,isStudent,isManager,registration]);
 useEffect(()=>()=>{if(previewUrl.current)URL.revokeObjectURL(previewUrl.current);},[]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{
  if(!supabase||!isStudent||!authUserId)return;
  const client=supabase;
  const channel=client.channel('programme-enrolment-'+authUserId)
   .on('postgres_changes',{event:'*',schema:'public',table:'dli_programme_enrolments',
    filter:'student_id=eq.'+authUserId},()=>{void load();}).subscribe();
  return ()=>{void client.removeChannel(channel);};
 },[load,isStudent,authUserId]);
 useEffect(()=>{
  let active=true;
  setProgrammeFee(null);
  if(!isStudent||!programme||!supabase){setProgrammeFeeState('idle');return ()=>{active=false;};}
  setProgrammeFeeState('loading');
  void (async()=>{
   try{
    const {data,error:feeError}=await supabase.rpc('dli_enrolment_programme_fee',{p_programme:programme});
    if(!active)return;
    if(feeError){console.error('Selected programme fee could not be verified',feeError);setProgrammeFeeState('unavailable');return;}
    const amount=Number(data);
    if(data===null||!Number.isFinite(amount)||amount<=0){setProgrammeFeeState('unavailable');return;}
    setProgrammeFee(amount);setProgrammeFeeState('ready');
   }catch(cause){
    if(!active)return;
    console.error('Selected programme fee lookup failed',cause);setProgrammeFeeState('unavailable');
   }
  })();
  return ()=>{active=false;};
 },[isStudent,programme]);
 const pendingCount=requests.filter(r=>r.status==='submitted').length;
 const programmes=programmeChoices(catalogue).filter(p=>
  !requests.some(request=>request.programme_id===p.id)&&!enrolments.some(enrolment=>enrolment.programme_id===p.id));
 const selectedProgramme=programmes.find(p=>p.id===programme);
 const levels=levelChoices(catalogue,programme);
 const eligibleSubjects=subjectChoices(catalogue,programme,level);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!supabase||busy||!isStudent||applicationsOpen!==true)return;
  if(programmeFeeState!=='ready'||programmeFee===null){setError('The selected programme does not have student fee terms yet. Contact DLI administration before applying.');return;}
  if(studentProfileReady!==true){setError('Complete your school, class and location in My profile before applying.');return;}
  if(!selectedProgramme||!level||!validSubjectSelection(catalogue,programme,level,selected)){
    setError('Choose a valid programme, academic level and 1–6 matching subjects.');return;
  }
  setBusy(true);setError(null);setNotice(null);
  try{
   const res=await supabase.rpc('dli_apply_paid_v2',{
     p_plan:'dli_online_comprehensive',p_programme:programme,p_level:level,p_subjects:selected,
   });
   if(res.error||!res.data){setError('Could not create the application. Check your existing request and refresh.');return;}
   setNotice('Application created. Follow the verified DLI transfer instructions and submit payment evidence.');
   setProgramme('');setLevel('');setSelected([]);
   await load();
  }catch{setError('Application was not confirmed. Refresh before submitting again.');}
  finally{setBusy(false);}
 }
 async function upload(request:Request){
  const file=files[request.id];
  if(!supabase||!isStudent||!file||busy)return;
  const mime=file.type;
  const ext:Record<string,string>={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'};
  if(!ext[mime]||file.size===0||file.size>5*1024*1024){
   setError('Use a PDF, PNG or JPEG receipt no larger than 5 MB.');return;
  }
  setBusy(true);setError(null);setNotice(null);
  try{
   const auth=await supabase.auth.getUser();
   if(auth.error||!auth.data.user){setError('Please verify your signed-in account.');return;}
   const path=request.id+'/'+auth.data.user.id+'/'+crypto.randomUUID()+'.'+ext[mime];
   const uploaded=await supabase.storage.from('dli-enrolment-proofs').upload(path,file,{contentType:mime,upsert:false});
   if(uploaded.error){setError('Private receipt upload failed.');return;}
   const written=await supabase.from('dli_enrollment_proofs').insert({request_id:request.id,object_path:path}).select('id').maybeSingle();
   if(written.error||!written.data){
     // The database permits removal only for the uploader's unattached file.
     // A committed proof is protected from deletion, even if its response was lost.
     const cleanup=await supabase.storage.from('dli-enrolment-proofs').remove([path]);
     setError(cleanup.error
       ?'Receipt confirmation was uncertain and the file could not be cleaned up. Refresh your application status, then contact DLI support before trying again.'
       :'Receipt confirmation failed. Any still-unattached file was cleaned up where permitted. Refresh your application before retrying.');
     return;
   }
   setFiles(value=>({...value,[request.id]:null}));
   setNotice('Receipt submitted. DLI will verify your transfer before approving the programme.');
   await load();
  }catch{setError('Receipt submission was interrupted. Refresh before trying again.');}
  finally{setBusy(false);}
 }
 async function download(proof:Proof){
  if(!supabase||busy)return;setBusy(true);setError(null);
  try{
   const r=await supabase.storage.from('dli-enrolment-proofs').download(proof.object_path);
   if(r.error||!r.data){setError('Private receipt download is not permitted or the file is unavailable.');return;}
   const blob=URL.createObjectURL(r.data);const a=document.createElement('a');
   a.href=blob;a.download='dli-enrolment-receipt.'+(proof.object_path.split('.').pop()??'pdf');
   document.body.appendChild(a);a.click();a.remove();
   window.setTimeout(()=>URL.revokeObjectURL(blob),30000);
  }catch{setError('Could not confirm private receipt download.');}finally{setBusy(false);}
 }
 async function decide(request:Request,decision:'approved'|'rejected'){
  if(!supabase||!isManager||busy)return;
  if(!await confirmAction(decision==='approved'?
    'Have you independently confirmed the actual credit in DLI’s bank account? Uploaded screenshots alone are not proof.':
    'Reject this application evidence? The learner may submit a corrected application.'))return;
  const date=creditDates[request.id]??'';
  const reference=(bankRefs[request.id]??'').trim();
  if(decision==='approved'&&(!date||reference.length<6)){
   setError('To approve, enter the verified bank-credit date and transfer reference.');return;
  }
  setBusy(true);setError(null);setNotice(null);
  try{
   const res=await supabase.rpc('dli_review_paid',{
    p_request:request.id,p_decision:decision,p_note:reviewNotes[request.id]??'',
    p_credit_date:decision==='approved'?date:null,
    p_bank_reference:decision==='approved'?reference:null,
   });
   if(res.error||res.data!==true){setError('Review was not confirmed. Verify the application status and bank receipt before retrying.');return;}
   setNotice(decision==='approved'?'Programme approved. Verified tuition is recorded, and the student can now access the programme.':'Request rejected and recorded.');
   await load();
  }catch{setError('The review result could not be confirmed. Refresh before retrying.');}
  finally{setBusy(false);}
 }
 async function previewReceipt(proof:Proof){
  if(!supabase||!isManager||busy)return;
  setBusy(true);setError(null);
  try{
    const r=await supabase.storage.from('dli-enrolment-proofs').download(proof.object_path);
    if(r.error||!r.data){setError('Unable to view this private receipt. Check your authorised account and try again.');return;}
    if(previewUrl.current){URL.revokeObjectURL(previewUrl.current);previewUrl.current=null;}
    const url=URL.createObjectURL(r.data);
    previewUrl.current=url;
    const ext=proof.object_path.split('.').at(-1)?.toLowerCase();
    setPreview({url,name:'DLI payment receipt',mime:ext==='pdf'?'application/pdf':r.data.type.startsWith('image/')?r.data.type:'image/jpeg'});
  }catch{setError('The receipt preview could not be loaded. Retry or download the file.');}
  finally{setBusy(false);}
 }
 function closePreview(){
  setPreview(null);
  if(previewUrl.current){URL.revokeObjectURL(previewUrl.current);previewUrl.current=null;}
 }
 async function copyAccount(){
  if(!bank?.account_number)return;
  try{await navigator.clipboard.writeText(bank.account_number);setNotice('Bank account number copied. Confirm the recipient name in your banking app.');}
  catch{setError('Could not copy automatically. You can select the displayed bank account number.');}
 }

 function toggle(id:string){setSelected(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);}
 if(!isStudent&&!isManager)return <section className="panel">
  <h2>Programme enrolments</h2>
  <p>Only DLI’s authorised finance administrators can review enrolment payments.</p>
 </section>;
 return <div className="module-page paid-upgrade">
  {!registration&&<div data-dli-tour="enrolment" className="module-page-hero">
   <span className="module-page-icon"><Wallet size={25}/></span>
   <div className="module-page-copy">
    <h1>{isManager?'Programme enrolments':'Student plans'}</h1>
   </div>
  </div>}
  
  {error&&<p className="auth-feedback error" role="alert">{error}</p>}
  {notice&&<p className="auth-feedback success" role="status">{notice}</p>}
  <button type="button" className="user-outline-button" disabled={loading||busy}
   onClick={()=>{void load();void refreshAccess();}}><RefreshCw size={16}/> Refresh status</button>

  {isStudent&&enrolments.length>0&&<section className="panel">
   <h2><CheckCircle2 size={19}/> My programmes</h2>
   <ul>{enrolments.map(enrolment=><li key={enrolment.programme_id}>{enrolment.programme_name}</li>)}</ul>
   <Link className="user-outline-button" to="/classes">Open my classes</Link>
   <a className="user-outline-button" href="#add-programme-enrolment">Enroll in another program</a>
  </section>}

  {isStudent&&<section className="panel" id="add-programme-enrolment">
   <div className="panel-heading"><div><h2>{account?.hasStudentAccess?'Enroll in another program':'Apply for a programme'}</h2>
    <p className="user-caption">Choose your programme, level and subjects. DLI verifies your payment before activating that programme.</p>
   </div></div>
   <form className="upgrade-form" onSubmit={e=>void submit(e)}>
    {studentProfileReady!==true&&<p className="auth-feedback error" role="status">
       Complete your school, class and city-level location in <Link to="/profile">My profile</Link> before applying.
     </p>}
    {applicationsOpen!==true&&<p className="auth-feedback error" role="status">
      {applicationsOpen===false
       ?'New student applications are temporarily paused by DLI administration. Current requests are unaffected.'
       :'Application status cannot be verified. Refresh before submitting.'}
    </p>}
    <label htmlFor="upgrade-programme">Programme</label>
    <select id="upgrade-programme" required value={selectedProgramme?.id??''} onChange={e=>{
      setProgramme(e.target.value);setLevel('');setSelected([]);
    }}>
      <option value="">Select a programme</option>
      {programmes.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
    <strong>Monthly learner fee: {selectedProgramme&&programmeFeeState==='ready'&&programmeFee!==null?money(programmeFee):selectedProgramme&&programmeFeeState==='loading'?'Checking selected programme…':'Shown after you select a programme'}</strong>
    {selectedProgramme&&programmeFeeState==='unavailable'&&<p className="auth-feedback error" role="status">The fee for this programme is unavailable. Contact DLI before applying.</p>}
    {selectedProgramme?.code==='dli-online'&&<div className="upgrade-programme-details">
     <h3>Programme timetable</h3>
     <ul>
      <li><strong>Schedule Window:</strong> Classes begin 1 December 2026. The schedule is Tuesday, Wednesday and Friday, 7–10 PM WAT. Friday includes a one-hour assessment.</li>
      <li><strong>Subject Tracks:</strong> English Language, Physics and Chemistry use shared classes. Mathematics and Biology are proposed simultaneous breakout tracks with separate class links. Each subject is planned for two hours weekly.</li>
      <li><strong>Daily Structure:</strong> One past-question video and a five-question quiz, with subject rotation. Tutor selection includes theory and practical LIVEBOARD assessment. Lessons, quizzes and assignment instructions are provided through each class's authorised Google Drive folder.</li>
      <li><strong>Review Policy:</strong> The two-hour subject allocation is a proposed, configurable timetable and remains subject to DLI administration review.</li>
     </ul>
    </div>}
    <label htmlFor="upgrade-academic-level">Academic level</label>
    <select id="upgrade-academic-level" required value={level} disabled={!selectedProgramme}
      onChange={e=>{setLevel(e.target.value);setSelected([]);}}>
      <option value="">Select an academic level</option>
      {levels.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
    </select>
    <label>Subjects within selected programme and level (1–6)</label>
    <div className="upgrade-subjects">{eligibleSubjects.map(s=><label key={s.id}>
       <input type="checkbox" checked={selected.includes(s.id)} onChange={()=>toggle(s.id)}/>{s.name}
    </label>)}</div>
    {!programmes.length&&!loading&&<p className="academic-empty" role="status">There are no additional programmes available for you to apply for right now.</p>}
    {Boolean(programme&&level&&!eligibleSubjects.length)&&<p className="academic-empty">No active subjects are configured for this academic level.</p>}
    <button className="academic-submit" type="submit" disabled={busy||loading||studentProfileReady!==true||applicationsOpen!==true||programmeFeeState!=='ready'||programmeFee===null||!selectedProgramme||!level||!selected.length}>
      <BookOpen size={16}/> Submit enrolment application
    </button>
   </form>
  </section>}

  {isStudent&&requests.map(current=><section className="panel" key={current.id}>
   <div className="panel-heading"><div>
    <h2>{current.programme_name}</h2>
    <p className="user-caption">{statusText[current.status]}</p>
   </div></div>
   <p className="upgrade-amount">{money(current.amount_ngn)} / month</p>
   <p>Subjects: {current.subject_ids.map(id=>subjects.find(s=>s.id===id)?.name??'Selected subject').join(' · ')}</p>
   {current.review_note&&<p>Admin note: {current.review_note}</p>}
   {(current.status==='awaiting_payment'||current.status==='rejected')&&<div className="upgrade-bank">
    {bank?.is_active?<><h3>{current.status==='rejected'?'Resubmit payment evidence':'Verified DLI transfer instructions'}</h3>
      {current.status==='rejected'&&<p>Your previous proof was rejected. Check the Admin note, then upload a corrected receipt for this same application.</p>}
      <p>Bank: <strong>{bank.bank_name}</strong></p><p>Name: <strong>{bank.account_name}</strong></p>
      <p>Account number: <strong>{bank.account_number}</strong> <button type="button" className="user-outline-button" onClick={()=>void copyAccount()}><Copy size={14}/> Copy</button></p>
      <label htmlFor={'upgrade-proof-'+current.id}>Upload payment evidence · PDF, JPEG or PNG (max 5 MB)</label>
      <input id={'upgrade-proof-'+current.id} type="file" accept=".pdf,.jpg,.jpeg,.png"
       onChange={e=>setFiles(value=>({...value,[current.id]:e.target.files?.[0]??null}))}/>
      <button className="academic-submit" type="button" disabled={busy||!files[current.id]}
       onClick={()=>void upload(current)}><Upload size={16}/> Submit receipt for review</button>
      </>:<p className="academic-empty">DLI has not activated its verified institutional bank details. Do not make a transfer yet.</p>}
   </div>}
  </section>)}


  {isManager&&<section className="panel">
   <div className="panel-heading"><div>
    <h2>Pending Enrolments</h2>
    <p className="user-caption">{pendingCount} receipt{pendingCount===1?'':'s'} awaiting your review. Confirm the bank credit before approving a programme.</p>
    <Link className="user-outline-button" to="/people?tab=students#manual-student-onboarding">Add Student Manually</Link>
   </div></div>
   {!requests.length&&!loading&&<p className="academic-empty">No paid-enrolment applications have been received.</p>}
   <div className="upgrade-requests">{requests.map(req=><article key={req.id}>
     <div><strong>{req.programme_name} · {money(req.amount_ngn)}</strong>
     <small>Status: {statusText[req.status]}</small>
     <small>Student: <strong>{studentNames[req.student_id]||'Name unavailable'}</strong></small>
     <Link className="user-outline-button" to={'/members/'+encodeURIComponent(req.student_id)}>
       View student profile
     </Link>
     <small>Requested subjects: {req.subject_ids.length}</small>
    </div>
    {proofs.filter(p=>p.request_id===req.id).map(p=><div className="upgrade-proof-actions" key={p.id}>
      <button type="button" className="user-outline-button" disabled={busy} onClick={()=>void previewReceipt(p)}><Eye size={14}/> View receipt</button>
      <button type="button" className="user-outline-button" disabled={busy} onClick={()=>void download(p)}><Download size={14}/> Download receipt</button>
     </div>)}
    {req.status==='submitted'&&<div className="upgrade-review-form">
     <label>Review note<input maxLength={500} value={reviewNotes[req.id]??''}
       onChange={e=>setReviewNotes(v=>({...v,[req.id]:e.target.value}))}/></label>
     <label>Confirmed bank credit date<input type="date" max={new Date().toISOString().slice(0,10)}
       value={creditDates[req.id]??''} onChange={e=>setCreditDates(v=>({...v,[req.id]:e.target.value}))}/></label>
     <label>Bank transfer reference<input maxLength={120} value={bankRefs[req.id]??''}
       onChange={e=>setBankRefs(v=>({...v,[req.id]:e.target.value}))}/></label>
     <div><button type="button" disabled={busy} onClick={()=>void decide(req,'approved')}>Approve enrolment</button>
      <button type="button" disabled={busy} onClick={()=>void decide(req,'rejected')}>Reject evidence</button></div>
    </div>}
   </article>)}</div>
  </section>}
  {preview&&createPortal(<div className="upgrade-receipt-overlay" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)closePreview();}}>
    <div className="upgrade-receipt-modal" role="dialog" aria-modal="true" aria-label="Review private payment receipt">
      <div className="upgrade-receipt-heading"><strong>{preview.name}</strong>
        <button type="button" className="user-outline-button" onClick={closePreview}>Close</button></div>
      <p>Review the document, then independently confirm the matching bank credit. An uploaded screenshot is not proof of payment.</p>
      {preview.mime==='application/pdf'
        ?<iframe title="Private DLI receipt PDF" src={preview.url}/>
        :<img src={preview.url} alt="Uploaded private transfer receipt"/>}
      <a className="user-outline-button" href={preview.url} download={preview.name+(preview.mime==='application/pdf'?'.pdf':'.jpg')}>
       <Download size={14}/> Save receipt</a>
    </div>
  </div>,document.body)}
 </div>;
}
