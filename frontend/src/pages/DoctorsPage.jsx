import { Activity, ArrowLeft, ArrowRight, Search, Stethoscope, UserPlus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '../services/api.js'
import './management.css'

const blankDoctor = { fullName: '', email: '', password: '', phone: '', specialization: '', departmentId: '', availability: '', status: 'ACTIVE' }

export default function DoctorsPage() {
  const { user } = useOutletContext()
  const admin = user.role === 'ADMIN'
  const [doctors, setDoctors] = useState([])
  const [departments, setDepartments] = useState([])
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function load() {
    setError('')
    try {
      const [doctorResult, departmentResult] = await Promise.all([api('/api/doctors'), api('/api/departments')])
      setDoctors(doctorResult.doctors)
      setDepartments(departmentResult.departments)
    } catch (reason) { setError(reason.message) }
  }

  useEffect(() => { load() }, [])
  const shown = useMemo(() => doctors.filter((doctor) => {
    const query = search.trim().toLowerCase()
    return !query || doctor.full_name?.toLowerCase().includes(query) || doctor.specialization?.toLowerCase().includes(query) || doctor.doctor_id?.toLowerCase().includes(query)
  }), [doctors, search])

  function openCreate() { setEditingId(null); setForm(blankDoctor); setMessage(''); setError('') }
  function openEdit(doctor) {
    setEditingId(doctor.doctor_id)
    setForm({ fullName: doctor.full_name, email: doctor.email, password: '', phone: doctor.phone || '', specialization: doctor.specialization || '', departmentId: doctor.department_id || '', availability: doctor.availability || '', status: doctor.status })
    setMessage(''); setError('')
  }

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    const data = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      if (editingId) {
        delete data.password
        await api(`/api/doctors/${encodeURIComponent(editingId)}`, { method: 'PUT', body: JSON.stringify(data) })
        setMessage('Doctor details updated.')
      } else {
        await api('/api/doctors', { method: 'POST', body: JSON.stringify(data) })
        setMessage('Doctor account created. Share the initial password securely.')
      }
      setForm(null); setEditingId(null); await load()
    } catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }

  if (form) return <main className="management-page"><button className="management-back" type="button" onClick={() => setForm(null)}><ArrowLeft size={15} /> Doctor list</button><header className="management-heading"><span className="eyebrow">DOCTOR MANAGEMENT</span><h1>{editingId ? 'Edit doctor' : 'Add a doctor'}</h1><p>{editingId ? 'Update the doctor’s details and access status.' : 'Create a doctor account for the staff portal.'}</p></header>{error && <p className="management-alert" role="alert">{error}</p>}<form className="management-form management-card" onSubmit={submit}>
    <label>Doctor name<input name="fullName" defaultValue={form.fullName} required minLength="2" maxLength="120" /></label>
    <div className="form-two"><label>Email address<input name="email" type="email" defaultValue={form.email} required /></label><label>Phone number<input name="phone" type="tel" defaultValue={form.phone} required minLength="7" /></label></div>
    <div className="form-two"><label>Specialization<input name="specialization" defaultValue={form.specialization} required maxLength="120" /></label><label>Department<select name="departmentId" defaultValue={form.departmentId} required><option value="" disabled>Select department</option>{departments.map((department) => <option key={department.department_id} value={department.department_id}>{department.department_name}</option>)}</select></label></div>
    <label>Availability<textarea name="availability" defaultValue={form.availability} rows="2" placeholder="For example: Mon–Fri, 9:00 AM–2:00 PM" /></label>
    {editingId ? <label>Account status<select name="status" defaultValue={form.status}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label> : <label>Initial password<input name="password" type="password" minLength="12" autoComplete="new-password" required /><small>At least 12 characters. The password is stored as a salted hash.</small></label>}
    <div className="management-form-actions"><button className="button button-teal" type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save doctor details' : 'Create doctor account'} <ArrowRight size={16} /></button></div>
    </form></main>

  return <main className="management-page"><header className="management-heading"><div><span className="eyebrow">DOCTOR MANAGEMENT</span><h1>Doctors</h1><p>{admin ? 'Manage staff access, specialties, and departments.' : 'Your active medical staff directory.'}</p></div>{admin && <button className="button button-teal" type="button" onClick={openCreate}><UserPlus size={16} /> Add doctor</button>}</header>{message && <p className="management-success" role="status">{message}</p>}{error && <p className="management-alert" role="alert">{error}</p>}<section className="management-card table-card"><div className="table-toolbar"><div className="table-search"><Search size={16} /><input aria-label="Search doctors" placeholder="Search name, specialty, or ID" value={search} onChange={(event) => setSearch(event.target.value)} /></div><span className="table-count">{shown.length} doctors</span></div><div className="table-scroll"><table className="management-table"><thead><tr><th>Doctor</th><th>Specialization</th><th>Department</th><th>Phone</th><th>Availability</th><th>Appointments</th><th>Status</th>{admin && <th />}</tr></thead><tbody>{shown.map((doctor) => <tr key={doctor.doctor_id}><td><span className="doctor-person"><span className="doctor-icon"><Stethoscope size={16} /></span><span><b>{doctor.full_name}</b><small>{doctor.doctor_id} · {doctor.email}</small></span></span></td><td>{doctor.specialization || '—'}</td><td>{doctor.department_name || '—'}</td><td>{doctor.phone || '—'}</td><td>{doctor.availability || 'Not set'}</td><td>{doctor.appointment_count ?? 0}</td><td><span className={`status-pill ${doctor.status === 'ACTIVE' ? 'status-active' : 'status-inactive'}`}>{doctor.status}</span></td>{admin && <td><button className="row-action" type="button" onClick={() => openEdit(doctor)}>Edit</button></td>}</tr>)}{!shown.length && <tr><td colSpan={admin ? 8 : 7} className="empty-row"><Activity size={18} /> {doctors.length ? 'No doctors match this search.' : 'No active doctors are registered yet.'}</td></tr>}</tbody></table></div></section></main>
}
