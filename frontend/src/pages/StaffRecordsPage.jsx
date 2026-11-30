import { Activity, ArrowRight, FileText, Printer } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '../services/api.js'
import './management.css'
import './records.css'

const localToday = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }
const dateText = (value) => value ? String(value).slice(0,10) : '—'

export default function StaffRecordsPage() {
  const { user } = useOutletContext()
  const [patients,setPatients]=useState([])
  const [appointments,setAppointments]=useState([])
  const [records,setRecords]=useState([])
  const [patientId,setPatientId]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const doctor=user.role==='DOCTOR'

  async function loadPatients(){
    try{const [patientData,appointmentData]=await Promise.all([api('/api/patients'),api('/api/appointments')]);setPatients(patientData.patients);setAppointments(appointmentData.appointments)}catch(reason){setError(reason.message)}
  }
  async function loadRecords(id){
    setPatientId(id);setRecords([]);setError('');setMessage('')
    if(!id)return
    try{const data=await api(`/api/medical-records/${encodeURIComponent(id)}`);setRecords(data.records)}catch(reason){setError(reason.message)}
  }
  useEffect(()=>{loadPatients()},[])

  const linkedAppointments=useMemo(()=>appointments.filter(item=>item.patient_id===patientId),[appointments,patientId])

  async function submit(event){
    event.preventDefault();setBusy(true);setError('');setMessage('')
    const form=event.currentTarget
    const data=Object.fromEntries(new FormData(event.currentTarget));data.patientId=patientId
    try{await api('/api/medical-records',{method:'POST',body:JSON.stringify(data)});setMessage('Medical record saved.');form.reset();await loadRecords(patientId)}catch(reason){setError(reason.message)}finally{setBusy(false)}
  }

  return <main className="management-page"><header className="management-heading"><div><span className="eyebrow">MEDICAL HISTORY</span><h1>Medical records</h1><p>{doctor?'View and document care for patients assigned to you.':'Review authorized patient histories.'}</p></div></header>{message&&<p className="management-success" role="status">{message}</p>}{error&&<p className="management-alert" role="alert">{error}</p>}<section className="record-selector management-card"><label htmlFor="record-patient">Select patient</label><select id="record-patient" value={patientId} onChange={event=>loadRecords(event.target.value)}><option value="">Choose a patient</option>{patients.map(patient=><option key={patient.patient_id} value={patient.patient_id}>{patient.full_name} · {patient.patient_id}</option>)}</select>{patientId&&<button className="record-print" type="button" onClick={()=>window.print()}><Printer size={15}/> Print history</button>}</section>
    {doctor&&patientId&&<form className="management-card record-form" onSubmit={submit}><div><span className="eyebrow">NEW CONSULTATION</span><h2>Add a medical record</h2></div><div className="form-two"><label>Consultation date<input name="consultationDate" type="date" max={localToday()} defaultValue={localToday()} required/></label><label>Follow-up date<input name="followUpDate" type="date" min={localToday()}/></label></div><label>Appointment (optional)<select name="appointmentId" defaultValue=""><option value="">No linked appointment</option>{linkedAppointments.map(item=><option key={item.appointment_id} value={item.appointment_id}>{dateText(item.appointment_date)} · {item.appointment_time} · {item.appointment_id}</option>)}</select></label><label>Diagnosis<textarea name="diagnosis" rows="2" maxLength="4000" required/></label><label>Symptoms<textarea name="symptoms" rows="2" maxLength="4000"/></label><label>Prescription<textarea name="prescription" rows="2" maxLength="8000"/></label><label>Treatment notes<textarea name="treatmentNotes" rows="3" maxLength="8000"/></label><button className="button button-teal" type="submit" disabled={busy}>{busy?'Saving…':'Save medical record'} <ArrowRight size={16}/></button></form>}
    {patientId&&<section className="record-history"><div className="record-history-heading"><div><span className="eyebrow">PATIENT HISTORY</span><h2>{patients.find(item=>item.patient_id===patientId)?.full_name}</h2></div><span>{records.length} records</span></div>{records.length?records.map(record=><article className="record-timeline-item management-card" key={record.record_id}><div className="record-date"><span>{dateText(record.consultation_date)}</span><i/></div><div className="record-content"><div className="record-doctor"><FileText size={15}/><b>{record.doctor_name}</b>{record.appointment_id&&<small>{record.appointment_id}</small>}</div><h3>{record.diagnosis}</h3>{record.symptoms&&<RecordDetail label="Symptoms" value={record.symptoms}/>}{record.prescription&&<RecordDetail label="Prescription" value={record.prescription}/>}{record.treatment_notes&&<RecordDetail label="Treatment notes" value={record.treatment_notes}/>}{record.follow_up_date&&<p className="record-followup">Follow-up: {dateText(record.follow_up_date)}</p>}</div></article>):<div className="record-empty"><Activity size={19}/><span>No medical records are available for this patient yet.</span></div>}</section>}
    {!patientId&&<div className="record-empty"><Activity size={19}/><span>Select a patient to view their medical history.</span></div>}
  </main>
}

function RecordDetail({label,value}){return <p className="record-detail"><b>{label}</b><span>{value}</span></p>}
