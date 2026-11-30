import { Activity, ArrowLeft, FileText, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../services/api.js'
import './patient-appointments.css'
import './records.css'

const dateText=(value)=>value?String(value).slice(0,10):'—'

export default function PatientRecordsPage(){
  const [user,setUser]=useState(null);const[records,setRecords]=useState([]);const[error,setError]=useState('');const navigate=useNavigate()
  useEffect(()=>{let active=true;(async()=>{try{const auth=await api('/api/auth/me');if(auth.user.role!=='PATIENT'){navigate('/staff/records',{replace:true});return}const data=await api(`/api/medical-records/${encodeURIComponent(auth.user.patientId)}`);if(active){setUser(auth.user);setRecords(data.records)}}catch(reason){if(active)setError(reason.message)}})();return()=>{active=false}},[navigate])
  async function logout(){await api('/api/auth/logout',{method:'POST'});navigate('/login/patient',{replace:true})}
  if(error&&!user)return <main className="patient-appointments-page"><div className="patient-appointment-panel"><h1>Patient sign in required</h1><p>{error}</p><Link className="button button-teal" to="/login/patient">Sign in</Link></div></main>
  if(!user)return <main className="patient-appointments-page"><div className="patient-appointment-panel">Loading your records…</div></main>
  return <main className="patient-appointments-page"><header className="patient-portal-header"><Link className="brand" to="/"><span className="brand-mark"><Activity size={20}/></span><span>Medi<span>Core</span></span></Link><div><span className="patient-header-name">{user.fullName}</span><button className="patient-logout" onClick={logout}><ArrowLeft size={15}/> Sign out</button></div></header><div className="patient-appointment-content"><header className="patient-appointment-title"><span className="eyebrow">PATIENT PORTAL</span><h1>My medical records</h1><p>Your care history, shared by your medical team.</p><button className="record-print" type="button" onClick={()=>window.print()}><Printer size={15}/> Print records</button></header>{records.length?records.map(record=><article className="record-timeline-item management-card patient-record" key={record.record_id}><div className="record-date"><span>{dateText(record.consultation_date)}</span><i/></div><div className="record-content"><div className="record-doctor"><FileText size={15}/><b>{record.doctor_name}</b></div><h3>{record.diagnosis}</h3>{record.symptoms&&<RecordDetail label="Symptoms" value={record.symptoms}/>}{record.prescription&&<RecordDetail label="Prescription" value={record.prescription}/>}{record.treatment_notes&&<RecordDetail label="Treatment notes" value={record.treatment_notes}/>}{record.follow_up_date&&<p className="record-followup">Follow-up: {dateText(record.follow_up_date)}</p>}</div></article>):<div className="record-empty"><Activity size={19}/><span>Your care team has not added a medical record yet.</span></div>}<Link className="patient-account-link" to="/account">Back to account overview</Link></div></main>
}

function RecordDetail({label,value}){return <p className="record-detail"><b>{label}</b><span>{value}</span></p>}
