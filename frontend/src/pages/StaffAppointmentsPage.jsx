import { Activity, CalendarDays, Check, Clock3, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '../services/api.js'
import './management.css'
import './appointments.css'

const pretty = (value) => value ? String(value).slice(0, 10) : '—'
const labelStatus = (value) => value?.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()) || '—'

export default function StaffAppointmentsPage() {
  const { user } = useOutletContext()
  const admin = user.role === 'ADMIN'
  const [appointments, setAppointments] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [reschedule, setReschedule] = useState(null)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function load() {
    setError('')
    try { const data = await api('/api/appointments'); setAppointments(data.appointments) }
    catch (reason) { setError(reason.message) }
  }
  useEffect(() => { load() }, [])

  const shown = useMemo(() => appointments.filter((item) => {
    const query = search.trim().toLowerCase()
    return (!query || item.appointment_id?.toLowerCase().includes(query) || item.patient_name?.toLowerCase().includes(query) || item.doctor_name?.toLowerCase().includes(query))
      && (!statusFilter || item.status === statusFilter)
  }), [appointments, search, statusFilter])

  async function update(item, status, extra = {}) {
    setBusyId(item.appointment_id); setError(''); setMessage('')
    try {
      await api(`/api/appointments/${encodeURIComponent(item.appointment_id)}`, { method: 'PUT', body: JSON.stringify({ status, ...extra }) })
      setReschedule(null); setMessage(`Appointment ${item.appointment_id} updated to ${labelStatus(status)}.`); await load()
    } catch (reason) { setError(reason.message) } finally { setBusyId('') }
  }

  async function cancel(item) {
    if (!window.confirm(`Cancel appointment ${item.appointment_id}?`)) return
    setBusyId(item.appointment_id); setError(''); setMessage('')
    try { await api(`/api/appointments/${encodeURIComponent(item.appointment_id)}`, { method: 'DELETE' }); setMessage('Appointment cancelled.'); await load() }
    catch (reason) { setError(reason.message) } finally { setBusyId('') }
  }

  return <main className="management-page"><header className="management-heading"><div><span className="eyebrow">APPOINTMENT MANAGEMENT</span><h1>Appointments</h1><p>{admin ? 'Review and manage hospital appointments.' : 'Manage appointments assigned to your care.'}</p></div><span className="appointment-total"><CalendarDays size={16} /> {appointments.length} total</span></header>{message && <p className="management-success" role="status">{message}</p>}{error && <p className="management-alert" role="alert">{error}</p>}<section className="management-card table-card"><div className="table-toolbar"><div className="table-search"><Search size={16} /><input aria-label="Search appointments" placeholder="Search patient, doctor, or appointment ID" value={search} onChange={(event) => setSearch(event.target.value)} /></div><select aria-label="Filter appointments by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All statuses</option>{['PENDING','CONFIRMED','COMPLETED','CANCELLED','RESCHEDULED'].map((status) => <option key={status}>{status}</option>)}</select><span className="table-count">{shown.length} appointments</span></div><div className="table-scroll"><table className="management-table appointment-table"><thead><tr><th>Appointment</th><th>Patient</th><th>Doctor / department</th><th>Date & time</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead><tbody>{shown.map((item) => <tr key={item.appointment_id}><td><b className="appointment-id">{item.appointment_id}</b></td><td>{item.patient_name}</td><td>{item.doctor_name}<small className="cell-subline">{item.department_name || 'Department not assigned'}</small></td><td>{pretty(item.appointment_date)}<small className="cell-subline">{item.appointment_time}</small></td><td className="reason-cell">{item.reason}</td><td><span className={`status-pill status-${item.status?.toLowerCase()}`}>{labelStatus(item.status)}</span></td><td><div className="appointment-actions">{['PENDING','RESCHEDULED'].includes(item.status) && <button className="mini-action" disabled={busyId===item.appointment_id} onClick={() => update(item,'CONFIRMED')} title="Confirm"><Check size={14} /></button>}{item.status === 'CONFIRMED' && <button className="mini-action" disabled={busyId===item.appointment_id} onClick={() => update(item,'COMPLETED')} title="Complete"><Check size={14} /></button>}{['PENDING','CONFIRMED','RESCHEDULED'].includes(item.status) && <><button className="mini-action" disabled={busyId===item.appointment_id} onClick={() => setReschedule(reschedule?.appointment_id===item.appointment_id ? null : item)} title="Reschedule"><Clock3 size={14} /></button><button className="mini-action mini-danger" disabled={busyId===item.appointment_id} onClick={() => cancel(item)} title="Cancel"><X size={14} /></button></>}</div>{reschedule?.appointment_id===item.appointment_id && <form className="reschedule-form" onSubmit={(event) => {event.preventDefault(); const data=Object.fromEntries(new FormData(event.currentTarget)); update(item,'RESCHEDULED',data)}}><label>New date<input type="date" name="appointmentDate" min={new Date().toISOString().slice(0,10)} defaultValue={pretty(item.appointment_date)} required /></label><label>New time<input type="time" name="appointmentTime" defaultValue={item.appointment_time} required /></label><button className="row-action" disabled={busyId===item.appointment_id}>Save time</button></form>}</td></tr>)}{!shown.length && <tr><td colSpan="7" className="empty-row"><Activity size={18} /> {appointments.length ? 'No appointments match these filters.' : 'No appointments to show yet.'}</td></tr>}</tbody></table></div></section></main>
}
