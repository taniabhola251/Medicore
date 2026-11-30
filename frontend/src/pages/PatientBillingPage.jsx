import { Activity, ArrowLeft, Printer, ReceiptText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../services/api.js'
import './patient-appointments.css'
import './billing.css'

const money=(value)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(value||0))
const dateText=(value)=>value?String(value).slice(0,10):'—'

export default function PatientBillingPage(){
  const[user,setUser]=useState(null);const[bills,setBills]=useState([]);const[error,setError]=useState('');const navigate=useNavigate()
  useEffect(()=>{let active=true;(async()=>{try{const auth=await api('/api/auth/me');if(auth.user.role!=='PATIENT'){navigate(auth.user.role==='ADMIN'?'/staff/billing':'/staff/records',{replace:true});return}const data=await api(`/api/billing/${encodeURIComponent(auth.user.patientId)}`);if(active){setUser(auth.user);setBills(data.bills)}}catch(reason){if(active)setError(reason.message)}})();return()=>{active=false}},[navigate])
  async function logout(){await api('/api/auth/logout',{method:'POST'});navigate('/login/patient',{replace:true})}
  if(error&&!user)return <main className="patient-appointments-page"><div className="patient-appointment-panel"><h1>Patient sign in required</h1><p>{error}</p><Link className="button button-teal" to="/login/patient">Sign in</Link></div></main>
  if(!user)return <main className="patient-appointments-page"><div className="patient-appointment-panel">Loading your bills…</div></main>
  return <main className="patient-appointments-page"><header className="patient-portal-header"><Link className="brand" to="/"><span className="brand-mark"><Activity size={20}/></span><span>Medi<span>Core</span></span></Link><div><span className="patient-header-name">{user.fullName}</span><button className="patient-logout" onClick={logout}><ArrowLeft size={15}/> Sign out</button></div></header><div className="patient-appointment-content"><header className="patient-appointment-title"><span className="eyebrow">PATIENT PORTAL</span><h1>My billing</h1><p>View your invoices and payment status.</p></header>{bills.length?<div className="patient-bill-list">{bills.map(bill=><article className="patient-bill-card management-card" key={bill.bill_id}><div className="patient-bill-header"><span className="patient-bill-icon"><ReceiptText size={18}/></span><span><b>{bill.bill_id}</b><small>{dateText(bill.bill_date)} · {bill.appointment_id||'No appointment linked'}</small></span><span className={`status-pill ${bill.payment_status==='Paid'?'status-active':'status-pending'}`}>{bill.payment_status}</span></div><div className="patient-bill-total"><span>Total amount</span><b>{money(bill.total_amount)}</b></div><button className="record-print" type="button" onClick={()=>window.print()}><Printer size={14}/> Print invoice</button></article>)}</div>:<div className="record-empty"><Activity size={20}/><span>No bills are linked to your patient account yet.</span></div>}<Link className="patient-account-link" to="/account">Back to account overview</Link></div><footer className="patient-portal-footer">Payment status is managed by hospital staff. No payment is collected in this portal.</footer></main>
}
