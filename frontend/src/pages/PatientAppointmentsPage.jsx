import { Activity, ArrowRight, CalendarDays, Clock3, LogOut, Stethoscope } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../services/api.js'
import './patient-appointments.css'

function localToday() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
}
const pretty = (value) => value ? String(value).slice(0, 10) : '—'
const labelStatus = (value) => value?.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()) || '—'

export default function PatientAppointmentsPage() {
  const [user, setUser] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [doctors, setDoctors] = useState([])
  const [departments, setDepartments] = useState([])
  const [department, setDepartment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const navigate = useNavigate()
  const location = useLocation()

  async function load() {
    try {
      const [auth, appts, doctorData, departmentData] = await Promise.all([
        api('/api/auth/me'), api('/api/appointments'), api('/api/doctors'), api('/api/departments'),
      ])
      if (auth.user.role !== 'PATIENT') {
        navigate(auth.user.role === 'ADMIN' || auth.user.role === 'DOCTOR' ? '/staff/appointments' : '/account', { replace: true })
        return
      }
      setUser(auth.user); setAppointments(appts.appointments); setDoctors(doctorData.doctors); setDepartments(departmentData.departments)
    } catch (reason) { setError(reason.message) }
  }
  useEffect(() => { load() }, [])

  const choices = useMemo(() => doctors.filter((doctor) => !department || doctor.department_id === department), [doctors, department])
  const futureAppointments = appointments.filter((item) => ['PENDING','CONFIRMED','RESCHEDULED'].includes(item.status) && pretty(item.appointment_date) >= localToday())

  async function book(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(event.currentTarget))
    try {
      const result = await api('/api/appointments', { method: 'POST', body: JSON.stringify(data) })
      setMessage(`Appointment requested. Your reference is ${result.appointment.appointmentId}.`)
      form.reset(); setDepartment(''); await load()
    } catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }

  async function cancel(item) {
    if (!window.confirm(`Request cancellation for ${item.appointment_id}?`)) return
    setBusy(true); setError(''); setMessage('')
    try { await api(`/api/appointments/${encodeURIComponent(item.appointment_id)}`, { method: 'DELETE' }); setMessage('Your appointment cancellation was saved.'); await load() }
    catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }

  async function logout() {
    setBusy(true)
    try { await api('/api/auth/logout', { method: 'POST' }); navigate('/login/patient', { replace: true }) }
    catch (reason) { setError(reason.message); setBusy(false) }
  }

  if (error && !user) return <main className="patient-appointments-page"><div className="patient-appointment-panel"><Link className="brand" to="/"><span className="brand-mark"><Activity size={20} /></span><span>Medi<span>Core</span></span></Link><h1>Patient sign in required</h1><p>{error}</p><Link className="button button-teal" to="/login/patient">Go to sign in <ArrowRight size={16} /></Link></div></main>
  if (!user) return <main className="patient-appointments-page"><div className="patient-appointment-panel">Checking your secure patient session…</div></main>

  return <main className="patient-appointments-page"><header className="patient-portal-header"><Link className="brand" to="/"><span className="brand-mark"><Activity size={20} /></span><span>Medi<span>Core</span></span></Link><div><span className="patient-header-name">{user.fullName}</span><button className="patient-logout" type="button" onClick={logout} disabled={busy}><LogOut size={15} /> Sign out</button></div></header><div className="patient-appointment-content"><div className="patient-appointment-title"><span className="eyebrow">PATIENT PORTAL</span><h1>My appointments</h1><p>Request a visit and keep track of your care schedule.</p>{location.state?.message && <p className="appointment-flash">{location.state.message}</p>}</div>{message && <p className="management-success" role="status">{message}</p>}{error && <p className="management-alert" role="alert">{error}</p>}<div className="patient-appointment-layout"><section className="patient-appointment-panel"><span className="eyebrow">REQUEST A VISIT</span><h2>Book an appointment</h2><p>Choose a department, doctor, and time. Your request will be sent as pending.</p><form className="patient-booking-form" onSubmit={book}><label>Department<select name="department" value={department} onChange={(event) => {setDepartment(event.target.value); const doctorField=document.getElementById('appointment-doctor'); if (doctorField) doctorField.value=''}} required><option value="">Select a department</option>{departments.map((item)=><option key={item.department_id} value={item.department_id}>{item.department_name}</option>)}</select></label><label>Doctor<select id="appointment-doctor" name="doctorId" defaultValue="" required><option value="">Select a doctor</option>{choices.map((doctor)=><option key={doctor.doctor_id} value={doctor.doctor_id}>{doctor.full_name} · {doctor.specialization}</option>)}</select></label><div className="patient-booking-two"><label>Date<input type="date" name="appointmentDate" min={localToday()} required /></label><label>Time<input type="time" name="appointmentTime" step="1800" required /></label></div><label>Reason for visit<textarea name="reason" rows="3" maxLength="1000" placeholder="Briefly tell us what you need help with" required minLength="3" /></label><button className="button button-teal" type="submit" disabled={busy}>Request appointment <ArrowRight size={16} /></button></form></section><section className="patient-appointment-list"><div className="patient-appointment-list-head"><div><span className="eyebrow">YOUR SCHEDULE</span><h2>Upcoming appointments</h2></div><span className="schedule-count"><CalendarDays size={15} /> {futureAppointments.length}</span></div>{appointments.length ? <div className="patient-appointment-cards">{appointments.map((item)=><article className="patient-appt-card" key={item.appointment_id}><div className="patient-appt-card-top"><span className={`status-pill status-${item.status.toLowerCase()}`}>{labelStatus(item.status)}</span><small>{item.appointment_id}</small></div><h3>{item.doctor_name}</h3><p className="patient-appt-dept"><Stethoscope size={14} /> {item.department_name || 'Hospital department'}</p><div className="patient-appt-date"><CalendarDays size={15} /><b>{pretty(item.appointment_date)}</b><Clock3 size={15} /><b>{item.appointment_time}</b></div><p className="patient-appt-reason">{item.reason}</p>{['PENDING','CONFIRMED','RESCHEDULED'].includes(item.status) && pretty(item.appointment_date)>=localToday() && <button className="patient-cancel" type="button" disabled={busy} onClick={()=>cancel(item)}>Request cancellation</button>}</article>)}</div> : <div className="patient-empty-appointments"><CalendarDays size={20} /><p>No appointments yet. Use the form to request your first visit.</p></div>}<Link className="back-link patient-account-link" to="/account">Back to account overview</Link></section></div></div><footer className="patient-portal-footer">Your health information is protected.</footer></main>
}
