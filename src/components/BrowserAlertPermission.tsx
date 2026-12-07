import {useEffect,useState} from 'react';
import {BellRing} from 'lucide-react';
import {useAuth} from '../auth/AuthProvider';
import {disableDliDevicePush,enableDliDevicePush,pushAvailable,pushConfigured,
 pushKeyProvided,synchronizeDliPush} from '../lib/pushNotifications';

function setupGuidance():string {
 if(typeof navigator==='undefined')return 'Device notifications are unavailable.';
 const agent=navigator.userAgent;
 const isAppleMobile=/iPhone|iPad|iPod/i.test(agent)||
  (/Macintosh/i.test(agent)&&navigator.maxTouchPoints>1);
 const standalone=window.matchMedia?.('(display-mode: standalone)').matches||
  ('standalone' in navigator&&Boolean((navigator as Navigator&{standalone?:boolean}).standalone));
 if(isAppleMobile&&!standalone)
  return 'On iPhone/iPad, add the DLI website to your Home Screen using the browser Share menu, then open the installed app to enable notifications.';
 if(/Android/i.test(agent))
  return 'Open the DLI website directly in Chrome (not WhatsApp or an in-app browser). Allow notifications in Chrome site settings and Android app settings.';
 return 'Use a browser with Web Push enabled, allow site notifications, and reload this page.';
}

/** Consent-based notifications while the DLI browser app is running.
 * Not an offline Web Push subscription and never a background-service claim. */
export default function BrowserAlertPermission(){
  const {account}=useAuth();
  const [permission,setPermission]=useState<'unsupported'|'default'|'denied'|'granted'>('unsupported');
  const [busy,setBusy]=useState(false);
  const [enabled,setEnabled]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{
    let current=true;
    setPermission(typeof Notification==='undefined'?'unsupported':Notification.permission);
    setEnabled(false);setError('');
    if(account&&pushConfigured&&typeof Notification!=='undefined'&&Notification.permission==='granted'){
      void synchronizeDliPush().then(active=>{if(current)setEnabled(active);})
        .catch(()=>{if(current)setError('Device registration could not be verified. Enable alerts again or check site permissions.');});
    }
    const synchronize=()=>{
      if(!current||!account||!pushConfigured||typeof Notification==='undefined'||Notification.permission!=='granted')return;
      void synchronizeDliPush().then(active=>{if(current)setEnabled(active);}).catch(()=>{});
    };
    window.addEventListener('dli-push-settings-changed',synchronize);
    return ()=>{current=false;window.removeEventListener('dli-push-settings-changed',synchronize);};
  },[account?.id]);
  async function enableBrowserAlerts(){
    // requestPermission is called only from the user's explicit button click.
    if(typeof Notification==='undefined')return;
    setBusy(true);
    try{
      setPermission(await Notification.requestPermission());
    }catch{
      setPermission(Notification.permission);
    }finally{setBusy(false);}
  }
  async function toggleDeviceAlerts(){
    if(!account||busy)return;
    if(!pushAvailable){setError(setupGuidance());return;}
    setBusy(true);setError('');
    try{
      if(enabled){await disableDliDevicePush();setEnabled(false);}
      else{await enableDliDevicePush();setEnabled(true);}
      setPermission(typeof Notification==='undefined'?'unsupported':Notification.permission);
    }catch(problem){
      console.error('Device notification settings update failed',problem);
      setError('Device alert settings could not be updated. Check your browser permissions and try again. '+
        (typeof navigator!=='undefined'&&/Android|iPhone|iPad/i.test(navigator.userAgent)?setupGuidance():''));
    }finally{setBusy(false);}
  }
  return <section className="panel member-profile-alerts">
    <div className="panel-heading"><div>
      <p className="section-kicker">NOTIFICATION PREFERENCES</p>
      <h2><BellRing size={18}/> Browser &amp; device alerts</h2>
      <p className="user-caption">Choose whether this device can show permitted DLI message notifications. In-app badges remain available when browser alerts are off.</p>
    </div></div>
    <div className="member-profile-alert-controls">
      {pushConfigured?<button className="user-outline-button" type="button" disabled={busy}
        onClick={()=>void toggleDeviceAlerts()}><BellRing size={16}/>
        {busy?'Working…':enabled?'Disable device alerts':'Enable device alerts'}
      </button>:pushKeyProvided?<button className="user-outline-button" type="button" disabled={busy}
        onClick={()=>setError(setupGuidance())}><BellRing size={16}/>Device alerts help</button>:
        permission==='default'?<button className="user-outline-button" type="button" disabled={busy}
          onClick={()=>void enableBrowserAlerts()}><BellRing size={16}/>
          {busy?'Requesting permission…':'Enable browser alerts'}
        </button>:null}
      {permission==='granted'&&<p role="status">Browser permission is allowed{enabled?' and device alerts are enabled.':'.'}</p>}
      {permission==='denied'&&<p role="status">Browser alerts are blocked. Open the website's browser Site settings to change the permission.</p>}
      {permission==='unsupported'&&<p role="status">This browser does not support notifications. In-app message and payment badges are still available.</p>}
      {error&&<p role="alert" className="auth-feedback error">{error}</p>}
    </div>
  </section>;
}
