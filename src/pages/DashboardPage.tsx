import {ArrowUpRight,BookOpen,CalendarClock,FolderOpen,MessageSquareText,Radio} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useAuth} from '../auth/AuthProvider';
import {accountRoleLabel,canAccessPath} from '../auth/permissions';

export default function DashboardPage(){
 const {account}=useAuth();
 const firstName=account?.full_name.trim().split(/\s+/)[0]||'there';
 const isStudent=account?.role==='student';
 const classAccess=Boolean(account&&canAccessPath(account.role,'/classes',account.hasStudentAccess));
 const studyAccess=Boolean(account&&canAccessPath(account.role,'/study',account.hasStudentAccess));
 return <main className="dli-dashboard">
  <section className="dli-dashboard-welcome"><p className="dli-eyebrow">{account?accountRoleLabel(account):'DLI workspace'}</p>
   <h2>{isStudent?'Welcome back, '+firstName:'Good to see you, '+firstName}</h2>
  </section>
  <section className="dli-dashboard-section"><header><div><p className="dli-eyebrow">Your workspace</p><h3>Choose where to continue</h3></div></header>
   <div className="dli-dashboard-grid">
    {isStudent&&account?.hasStudentAccess&&<Link className="dli-dashboard-card" to="/finance?tab=plans#add-programme-enrolment"><span className="dli-dashboard-icon"><BookOpen size={20}/></span><span><strong>Enroll in another program</strong><small>Use your existing DLI account.</small></span><ArrowUpRight size={17}/></Link>}
    {classAccess&&<Link className="dli-dashboard-card dli-dashboard-card-feature" to="/timetable?tab=weekly&view=classes"><span className="dli-dashboard-icon"><CalendarClock size={20}/></span><span><strong>{isStudent?'My classes':'Classes & timetable'}</strong><small>See your subject sessions and open Google Meet.</small></span><ArrowUpRight size={17}/></Link>}
    {studyAccess&&<Link className="dli-dashboard-card" to="/study"><span className="dli-dashboard-icon"><FolderOpen size={20}/></span><span><strong>Study resources</strong><small>Open the Google Drive folder for each assigned subject.</small></span><ArrowUpRight size={17}/></Link>}
    <Link className="dli-dashboard-card" to="/communications?tab=messages"><span className="dli-dashboard-icon"><MessageSquareText size={20}/></span><span><strong>Messages</strong><small>Continue a permitted private conversation with DLI.</small></span><ArrowUpRight size={17}/></Link>
    <Link className="dli-dashboard-card" to="/communications?tab=broadcasts"><span className="dli-dashboard-icon"><Radio size={20}/></span><span><strong>Broadcasts</strong><small>Read updates shared with your DLI role.</small></span><ArrowUpRight size={17}/></Link>
   </div>
  </section>
 </main>;
}
