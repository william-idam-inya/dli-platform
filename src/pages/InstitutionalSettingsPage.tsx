import { useCallback, useEffect, useState } from 'react';
import {confirmAction} from '../components/ConfirmationDialogService';
import { LockKeyhole, RefreshCw, Settings2 } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import './AcademicSetupPage.css';
import './InstitutionalSettingsPage.css';

export default function InstitutionalSettingsPage(){
  const {account}=useAuth();
  const canView=account?.role==='owner'||account?.role==='admin'||account?.role==='assistant_admin';
  const [enrolmentOpen,setEnrolmentOpen]=useState<boolean|null>(null);
  const [enrolmentSaving,setEnrolmentSaving]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const [notice,setNotice]=useState<string|null>(null);

  const refresh=useCallback(async()=>{
    const client=supabase;
    if(!client||!canView){
      setError('Institutional settings are unavailable for this account.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotice(null);
    try{
      const enrolmentResult=await client.from('dli_operational_controls')
        .select('is_enabled').eq('setting_key','paid_enrolment_open').maybeSingle();
      setEnrolmentOpen(enrolmentResult.error||!enrolmentResult.data?null:Boolean(enrolmentResult.data.is_enabled));
    }catch{
      setEnrolmentOpen(null);
      setError('Institutional settings could not be verified right now. Please try again.');
    }finally{setLoading(false);}
  },[canView]);

  useEffect(()=>{void refresh();},[refresh]);


  async function changeEnrolmentStatus(){
    if(!supabase||!canView||enrolmentSaving||enrolmentOpen===null)return;
    const next=!enrolmentOpen;
    if(!await confirmAction(next
      ?'Reopen new student applications? Existing approved payments remain unchanged.'
      :'Pause new student applications? Existing applications remain available for review.'))return;
    setEnrolmentSaving(true);setError(null);setNotice(null);
    try{
      const result=await supabase.from('dli_operational_controls')
        .update({is_enabled:next}).eq('setting_key','paid_enrolment_open')
        .select('is_enabled').maybeSingle();
      if(result.error||!result.data){
      setError(next?'Cannot reopen applications until authorised administration has saved and activated verified bank details under Finance → Overview.':'Could not confirm this admission setting. Refresh before trying again.');return;
      }
      setEnrolmentOpen(Boolean(result.data.is_enabled));
      setNotice(next?'New student applications are open.':'New applications paused; existing requests can still be reviewed.');
    }catch{setError('The admission-setting change could not be verified.');}
    finally{setEnrolmentSaving(false);}
  }


  return <div className="module-page institutional-settings-page">
    <div className="module-page-hero">
      <span className="module-page-icon"><Settings2 size={25}/></span>
      <div className="module-page-copy">
        <h1>Institutional settings</h1>
        
      </div>

    </div>

    
    {error&&<p className="auth-feedback error" role="alert">{error}</p>}
    {notice&&<p className="auth-feedback success" role="status">{notice}</p>}

    <div className="institutional-settings-summary">
      <div><LockKeyhole size={20}/>
        <strong>{account?.role==='owner'?'Founder':account?.role==='assistant_admin'?'Assistant Admin':'Admin'}</strong>
        <span>Your setting access</span></div>
    </div>

    <div className="institutional-settings-actions">

      <button type="button" className="user-outline-button"
        disabled={loading||enrolmentSaving}
        onClick={()=>{void refresh();}}><RefreshCw size={16}/> Refresh settings</button>
    </div>

    <section className="panel institutional-settings-governance">
      <div className="panel-heading"><div>
        <h2>Student application window</h2>
        <p className="user-caption">Founder, Admin and Assistant Admin may pause or resume new student applications.
          Existing submitted applications and previously approved students are not cancelled.</p>
      </div></div>
      <div className="institutional-settings-safeguards">
        <div><strong>New applications</strong>
          <span>{enrolmentOpen===null?'Verification unavailable':enrolmentOpen?'Open':'Paused'}</span>
          
          <p>Opening student applications requires an active verified bank account. Receipt reviews remain accessible when applications are paused.</p>
          {(account?.role==='owner'||account?.role==='admin')&&<p><Link to="/finance?tab=overview">Manage institutional bank details</Link></p>}
          {(account?.role==='owner'||account?.role==='admin')&&<p><Link to="/enrolment">Open student enrolments</Link></p>}
          <button type="button" className="user-outline-button"
            disabled={loading||enrolmentSaving||enrolmentOpen===null}
            onClick={()=>{void changeEnrolmentStatus();}}>
            {enrolmentSaving?'Saving…':enrolmentOpen?'Pause new applications':'Reopen applications'}
          </button>
        </div>
      </div>
    </section>

    
    
  </div>;
}
