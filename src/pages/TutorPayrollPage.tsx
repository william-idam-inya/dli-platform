import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {confirmAction} from '../components/ConfirmationDialogService';
import {CheckCircle2,Download,RefreshCw,Upload,Wallet} from 'lucide-react';
import {useAuth} from '../auth/AuthProvider';
import {supabase} from '../lib/supabase';
import './AcademicSetupPage.css';
import './TutorPayrollPage.css';
import '../components/TutorPayoutWorkflow.css';

type FinanceRate={
 audience_role:'student'|'tutor';plan_label:string|null;
 student_monthly_ngn:number|string|null;tutor_per_class_ngn:number|string|null;
 tutor_data_allowance_monthly_ngn:number|string|null;
};
type ProgrammeCompensation={
 programme_id:string;programme_name:string;
 tutor_per_class_ngn:number|string|null;
 tutor_data_allowance_monthly_ngn:number|string|null;
 assignment_status:'Terms configured'|'Awaiting programme terms';
};
type Payment={
 id:string;tutor_id:string;amount_ngn:number|string;paid_on:string;
 transfer_reference:string;receipt_path:string;status:'awaiting_tutor'|'confirmed'|'disputed';
 submitted_at:string;tutor_responded_at:string|null;tutor_note:string;
};
type LegacyPayment=Payment;
type Tutor={auth_user_id:string;full_name:string};
type Bank={tutor_id:string;bank_name:string;account_name:string;account_number:string};
const money=(n:number|string)=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:2}).format(Number(n));
const dateLabel=(value:string)=>new Intl.DateTimeFormat('en-NG',{timeZone:'Africa/Lagos',dateStyle:'medium'}).format(new Date(value+'T12:00:00+01:00'));
const statusLabel:Record<Payment['status'],string>={
 awaiting_tutor:'Waiting for tutor confirmation',
 confirmed:'Tutor confirmed receipt',
 disputed:'Tutor disputed receipt',
};
const allowedFile=(file:File)=>file.size>0&&file.size<=5*1024*1024&&
 (file.type==='application/pdf'||file.type==='image/png'||file.type==='image/jpeg');

export default function TutorPayrollPage(){
 const {account}=useAuth();
 const isTutor=account?.role==='tutor';
 const canManage=account?.role==='owner'||account?.role==='admin';
 const canView=Boolean(isTutor||canManage);
 const [rates,setRates]=useState<FinanceRate[]>([]);
 const [programmeCompensation,setProgrammeCompensation]=useState<ProgrammeCompensation[]>([]);
 const [payments,setPayments]=useState<Payment[]>([]);
 const [legacy,setLegacy]=useState<LegacyPayment[]>([]);
 const [tutors,setTutors]=useState<Tutor[]>([]);
 const [banks,setBanks]=useState<Bank[]>([]);
 const [tutorId,setTutorId]=useState('');
 const [amount,setAmount]=useState('');
 const [paidOn,setPaidOn]=useState('');
 const [reference,setReference]=useState('');
 const [file,setFile]=useState<File|null>(null);
 const [notes,setNotes]=useState<Record<string,string>>({});
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);

 const refresh=useCallback(async()=>{
  if(!supabase||!account||!canView){setRates([]);setProgrammeCompensation([]);setPayments([]);setLegacy([]);setLoading(false);return;}
  setLoading(true);
  try{
   const [rateResult,programmeResult,paymentResult,legacyResult,tutorResult,bankResult]=await Promise.all([
    canManage
     ?supabase.from('dli_current_finance_rates')
       .select('audience_role,plan_label,student_monthly_ngn,tutor_per_class_ngn,tutor_data_allowance_monthly_ngn')
       .order('audience_role')
     :Promise.resolve({data:[] as FinanceRate[],error:null}),
    isTutor
     ?supabase.rpc('dli_my_program_tutor_compensation')
     :Promise.resolve({data:[] as ProgrammeCompensation[],error:null}),
    supabase.from('dli_manual_tutor_payments')
     .select('id,tutor_id,amount_ngn,paid_on,transfer_reference,receipt_path,status,submitted_at,tutor_responded_at,tutor_note')
     .order('submitted_at',{ascending:false}).limit(300),
    supabase.from('dli_tutor_payout_proofs')
     .select('id,tutor_id,amount_ngn,paid_on,transfer_reference,receipt_path,status,submitted_at,tutor_responded_at,tutor_note')
     .order('submitted_at',{ascending:false}).limit(300),
    canManage?supabase.from('authorised_users').select('auth_user_id,full_name')
     .eq('role','tutor').eq('status','active').order('full_name')
      :Promise.resolve({data:[] as Tutor[],error:null}),
    canManage?supabase.from('dli_tutor_bank_accounts')
     .select('tutor_id,bank_name,account_name,account_number')
      :Promise.resolve({data:[] as Bank[],error:null}),
   ]);
   if(rateResult.error||programmeResult.error||paymentResult.error||legacyResult.error||tutorResult.error||bankResult.error){
    setError('Tutor finance records could not be securely verified. Refresh or contact an authorised administrator.');
    return;
   }
   setRates((rateResult.data??[]) as FinanceRate[]);
   setProgrammeCompensation((programmeResult.data??[]) as ProgrammeCompensation[]);
   setPayments((paymentResult.data??[]) as Payment[]);
   setLegacy((legacyResult.data??[]) as LegacyPayment[]);
   setTutors((tutorResult.data??[]) as Tutor[]);
   setBanks((bankResult.data??[]) as Bank[]);
   setError(null);
  }catch{setError('Tutor finance data is temporarily unavailable.');}
  finally{setLoading(false);}
 },[account?.id,account?.role,canManage,canView,isTutor]);
 useEffect(()=>{void refresh();},[refresh]);

 const selectedBank=banks.find(b=>b.tutor_id===tutorId);
 const nameFor=(id:string)=>tutors.find(t=>t.auth_user_id===id)?.full_name??'Tutor';

 async function recordTransfer(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!supabase||!canManage||busy)return;
  const cleanAmount=amount.trim();
  const cleanReference=reference.trim();
  if(!tutorId||!selectedBank||!/^\d+(?:\.\d{1,2})?$/.test(cleanAmount)||Number(cleanAmount)<=0||
     !paidOn||paidOn>new Date().toISOString().slice(0,10)||cleanReference.length<6||cleanReference.length>120||
     !file||!allowedFile(file)){
   setError('Choose a tutor with bank details, enter the actual transfer amount, date and reference, and attach a PDF, PNG or JPEG proof no larger than 5 MB.');
   return;
  }
  if(!await confirmAction('Confirm that you have already completed this manual bank transfer. This form records actual transfer evidence and does not send money.'))return;
  setBusy(true);setError(null);setNotice(null);
  let path:string|undefined;
  try{
   const auth=await supabase.auth.getUser();
   if(auth.error||!auth.data.user){setError('Verify your Owner/Admin session before recording a transfer.');return;}
   const id=crypto.randomUUID();
   const ext=file.type==='application/pdf'?'pdf':file.type==='image/png'?'png':'jpg';
   path=id+'/'+tutorId+'/'+crypto.randomUUID()+'.'+ext;
   const uploaded=await supabase.storage.from('dli-tutor-payout-proofs').upload(path,file,{contentType:file.type,upsert:false});
   if(uploaded.error){setError('Transfer proof could not be uploaded.');return;}
   const saved=await supabase.from('dli_manual_tutor_payments').insert({
    id,tutor_id:tutorId,amount_ngn:cleanAmount,paid_on:paidOn,transfer_reference:cleanReference,
    receipt_path:path,bank_name:selectedBank.bank_name,account_name:selectedBank.account_name,
    account_number:selectedBank.account_number,submitted_by:auth.data.user.id,status:'awaiting_tutor',
   }).select('id').maybeSingle();
   if(saved.error||!saved.data){
    await supabase.storage.from('dli-tutor-payout-proofs').remove([path]);
    setError('Transfer record was not saved. Refresh and verify the tutor, transfer details and bank account.');
    return;
   }
   setAmount('');setPaidOn('');setReference('');setFile(null);
   setNotice('Actual transfer evidence recorded. The tutor can now confirm receipt or dispute it.');
   await refresh();
  }catch{
   if(path)await supabase.storage.from('dli-tutor-payout-proofs').remove([path]).catch(()=>undefined);
   setError('The transfer record could not be confirmed. Refresh before trying again.');
  }finally{setBusy(false);}
 }

 async function respond(payment:Payment,confirm:boolean,legacyRecord=false){
  if(!supabase||!isTutor||busy)return;
  const note=(notes[payment.id]??'').trim();
  if(!confirm&&note.length<5){setError('Add a short note explaining why you are disputing this transfer.');return;}
  if(!await confirmAction(confirm?'Confirm that this transfer reached your bank account?':'Submit this transfer dispute for DLI review?'))return;
  setBusy(true);setError(null);setNotice(null);
  try{
   const result=await supabase.rpc(legacyRecord?'dli_tutor_acknowledge_payout':'dli_tutor_acknowledge_manual_payment',
    legacyRecord?{p_payout:payment.id,p_confirm:confirm,p_note:note}:{p_payment:payment.id,p_confirm:confirm,p_note:note});
   if(result.error||result.data!==true){setError('Your response was not recorded. Refresh and check the payment status.');return;}
   setNotice(confirm?'Transfer receipt confirmed.':'Transfer disputed and sent for review.');
   await refresh();
  }catch{setError('Your payment response could not be confirmed.');}
  finally{setBusy(false);}
 }

 async function download(payment:Payment){
  if(!supabase||busy)return;setBusy(true);setError(null);
  try{
   const result=await supabase.storage.from('dli-tutor-payout-proofs').download(payment.receipt_path);
   if(result.error||!result.data){setError('This private transfer proof is unavailable or your role cannot access it.');return;}
   const url=URL.createObjectURL(result.data);const link=document.createElement('a');
   link.href=url;link.download='dli-tutor-transfer-'+payment.id+'.'+(payment.receipt_path.split('.').pop()??'pdf');
   document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch{setError('Transfer proof could not be downloaded.');}
  finally{setBusy(false);}
 }

 if(!canView)return <div className="module-page tutor-payroll"><p role="alert" className="auth-feedback error">Tutor finance access is restricted.</p></div>;
 const displayPayments:Payment[]=[...payments,...legacy].sort((a,b)=>b.submitted_at.localeCompare(a.submitted_at));
 return <div className="module-page tutor-payroll">
  <div className="module-page-hero"><span className="module-page-icon"><Wallet size={25}/></span>
   <div className="module-page-copy"><h1>{isTutor?'My tutor compensation':'Tutor compensation & transfer history'}</h1></div>
  </div>
  {error&&<p role="alert" className="auth-feedback error">{error}</p>}
  {notice&&<p role="status" className="auth-feedback success">{notice}</p>}
  {isTutor?<section className="panel">
   <div className="panel-heading"><div><h2>Compensation for my programme assignments</h2></div></div>
   {programmeCompensation.map(item=><article className="programme-compensation-card" key={item.programme_id}>
    <div className="payroll-cycle-head"><strong>{item.programme_name}</strong>
     <span className="payroll-status payroll-scheduled">{item.assignment_status==='Terms configured'?'Terms configured':'Awaiting programme terms'}</span>
    </div>
    {item.assignment_status==='Terms configured'
      ?<div className="programme-compensation-values">
        <p><strong>{money(item.tutor_per_class_ngn??0)}</strong> per class taught</p>
        <p><strong>{money(item.tutor_data_allowance_monthly_ngn??0)}</strong> monthly data allowance</p>
       </div>
      :<p>Your programme assignment is active. DLI administration has not recorded compensation terms for this programme yet.</p>}
   </article>)}
   {!programmeCompensation.length&&!loading&&<p className="academic-empty">No programme has been assigned to you yet. Programme compensation will appear here when DLI assigns you to a class.</p>}
   <p className="academic-code-hint">These are assignment terms. Class-count rules and payout dates have not been set. This page does not calculate amounts owed or future payment dates. Actual transfer status appears below after DLI records a completed transfer.</p>
  </section>:<section className="panel">
   <div className="panel-heading"><div><h2>Approved baseline finance terms</h2></div></div>
   {rates.map(rate=>rate.audience_role==='tutor'
     ?<p key={rate.audience_role}><strong>Tutor baseline:</strong> {money(rate.tutor_per_class_ngn??0)} per class taught plus {money(rate.tutor_data_allowance_monthly_ngn??0)} monthly data allowance.</p>
     :<p key={rate.audience_role}><strong>Student:</strong> {rate.plan_label} — {money(rate.student_monthly_ngn??0)} per month.</p>)}
   {!rates.length&&!loading&&<p role="status">Current finance terms could not be loaded.</p>}
   <p className="academic-code-hint">Programme-specific terms are managed in Academic structure. This page does not calculate tutor amounts owed or future payment dates.</p>
  </section>}
  {canManage&&<section className="panel">
   <div className="panel-heading"><div><h2>Record an actual manual transfer</h2>
    <p className="user-caption">Record proof only after the bank transfer is complete. Enter the amount based on independently verified records; the platform does not count classes or calculate a payable amount.</p></div></div>
   <form className="academic-form" onSubmit={event=>void recordTransfer(event)}>
    <label htmlFor="manual-tutor">Tutor</label><select id="manual-tutor" required value={tutorId} onChange={e=>setTutorId(e.target.value)}>
     <option value="">Select a tutor</option>{tutors.map(t=><option key={t.auth_user_id} value={t.auth_user_id}>{t.full_name}</option>)}
    </select>
    {selectedBank&&<p className="academic-code-hint">Tutor bank account on file: {selectedBank.bank_name} · {selectedBank.account_name} · {selectedBank.account_number}</p>}
    {!selectedBank&&tutorId&&<p className="auth-feedback error">This tutor has not saved bank details.</p>}
    <label htmlFor="manual-amount">Actual transfer amount (₦)<input id="manual-amount" type="number" min="0.01" step="0.01" required value={amount} onChange={e=>setAmount(e.target.value)}/></label>
    <label htmlFor="manual-paid-on">Actual bank transfer date<input id="manual-paid-on" type="date" required max={new Date().toISOString().slice(0,10)} value={paidOn} onChange={e=>setPaidOn(e.target.value)}/></label>
    <label htmlFor="manual-reference">Transfer reference<input id="manual-reference" required minLength={6} maxLength={120} value={reference} onChange={e=>setReference(e.target.value)}/></label>
    <label htmlFor="manual-proof">Transfer proof (PDF, PNG or JPEG; 5 MB max)<input id="manual-proof" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" required onChange={e=>setFile(e.target.files?.[0]??null)}/></label>
    <button className="academic-submit" type="submit" disabled={busy||loading||!selectedBank}><Upload size={15}/> Record completed transfer</button>
   </form>
  </section>}
  <section className="panel">
   <div className="panel-heading"><div><h2>{isTutor?'My transfer status':'Manual tutor transfer records'}</h2>
    <p className="user-caption">Only actual transfer amount, transfer date and tutor response are shown. Legacy records remain labelled by their recorded status; generated due dates and cycles are omitted.</p></div>
    <button type="button" className="user-outline-button" onClick={()=>void refresh()} disabled={loading||busy}><RefreshCw size={15}/> Refresh</button>
   </div>
   {!displayPayments.length&&!loading&&<p className="academic-empty">No manual tutor transfer records are available for this view.</p>}
   <div className="payroll-cycles">{displayPayments.map(payment=><article key={payment.id} className="payroll-cycle">
    <div className="payroll-cycle-head"><div><strong>{isTutor?'My transfer':nameFor(payment.tutor_id)}</strong>
      <p>{money(payment.amount_ngn)} · Transferred {dateLabel(payment.paid_on)}</p>
      <small>Reference: {payment.transfer_reference}</small></div>
      <span className={'payroll-status payroll-'+(payment.status==='confirmed'?'paid':payment.status==='disputed'?'overdue':'scheduled')}>{statusLabel[payment.status]}</span>
    </div>
    <div className="payroll-cycle-info">
     <p><CheckCircle2 size={15}/> Recorded {dateLabel(payment.submitted_at.slice(0,10))}</p>
     {payment.tutor_responded_at&&<p>Tutor response recorded {dateLabel(payment.tutor_responded_at.slice(0,10))}</p>}
     {payment.tutor_note&&<p>Response note: {payment.tutor_note}</p>}
     <button type="button" className="user-outline-button" disabled={busy} onClick={()=>void download(payment)}><Download size={15}/> Download transfer proof</button>
     {isTutor&&payment.status==='awaiting_tutor'&&<div className="dli-payout-ack">
      <label>Optional response or dispute reason<input maxLength={500} value={notes[payment.id]??''} onChange={e=>setNotes(v=>({...v,[payment.id]:e.target.value}))}/></label>
      <button type="button" disabled={busy} onClick={()=>void respond(payment,true,payments.every(p=>p.id!==payment.id))}><CheckCircle2 size={15}/> Confirm transfer received</button>
      <button type="button" disabled={busy} onClick={()=>void respond(payment,false,payments.every(p=>p.id!==payment.id))}>Dispute transfer</button>
     </div>}
    </div>
   </article>)}</div>
  </section>
 </div>;
}
