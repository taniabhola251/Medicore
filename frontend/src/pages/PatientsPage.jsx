import { Activity, ArrowLeft, ArrowRight, Search, UserPlus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '../services/api.js'
import './management.css'

const initialPatient = { fullName: '', email: '', password: '', dateOfBirth: '', gender: '', phone: '', address: '', bloodGroup: '', emergencyContact: '', assignedDoctorId: '' }
const formatDate = (value) => value ? String(value).slice(0, 10) : ''
const ageFrom = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const now = new Date()
  return now.getFullYear() - date.getFullYear() - (now < new Date(now.getFullYear(), date.getMonth(), date.getDate()) ? 1 : 0)
}

export default function PatientsPage() {
  const { user } = useOutletContext()
  const admin = user.role === 'ADMIN'
  const [patients, setPatients] = useState([])
  const [doctors, setDoctors] = useState([])
  const [search, setSearch] = useState('')
  const [genderFilter, setGenderFilter] = useState('')
  const [doctorFilter, setDoctorFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState(initialPatient)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function load() {
    setError('')
    try {
      const [patientData, doctorData] = await Promise.all([api('/api/patients'), api('/api/doctors')])
      setPatients(patientData.patients)
      setDoctors(doctorData.doctors)
      if (selected) {
        const current = patientData.patients.find((patient) => patient.patient_id === selected.patient_id)
        if (current) setSelected(current)
      }
    } catch (reason) { setError(reason.message) }
  }

  useEffect(() => { load() }, [])

  const shown = useMemo(() => patients.filter((patient) => {
    const query = search.trim().toLowerCase()
    return (!query || patient.full_name?.toLowerCase().includes(query) || patient.patient_id?.toLowerCase().includes(query))
      && (!genderFilter || patient.gender === genderFilter)
      && (!doctorFilter || patient.assigned_doctor_id === doctorFilter)
      && (!statusFilter || patient.account_status === statusFilter)
  }), [patients, search, genderFilter, doctorFilter, statusFilter])

  function openAdd() {
    setSelected(null); setEditing(false); setForm(initialPatient); setMessage(''); setError(''); setAdding(true)
  }

  function openPatient(patient) {
    setSelected(patient); setAdding(false); setEditing(false); setMessage(''); setError('')
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    const data = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      if (editing && selected) {
        delete data.password
        const result = await api(`/api/patients/${encodeURIComponent(selected.patient_id)}`, { method: 'PUT', body: JSON.stringify(data) })
        setSelected(result.patient); setEditing(false); setMessage('Patient details updated.')
      } else {
        const result = await api('/api/patients', { method: 'POST', body: JSON.stringify(data) })
        setAdding(false); setMessage(`Patient registered. Patient ID: ${result.patient.patientId}`)
      }
      await load()
    } catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }

  async function deactivate() {
    if (!selected || !window.confirm(`Deactivate ${selected.full_name}'s sign-in account? Their medical history will be retained.`)) return
    setBusy(true); setError(''); setMessage('')
    try {
      await api(`/api/patients/${encodeURIComponent(selected.patient_id)}`, { method: 'DELETE' })
      setSelected(null); setMessage('Patient account deactivated; records retained.'); await load()
    } catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }

  if (selected && editing) return <main className="management-page"><button className="management-back" type="button" onClick={() => setEditing(false)}><ArrowLeft size={15} /> Patient profile</button><header className="management-heading"><span className="eyebrow">PATIENT MANAGEMENT</span><h1>Edit patient details</h1></header>{error && <p className="management-alert" role="alert">{error}</p>}<PatientForm key={selected.patient_id} patient={selected} doctors={doctors} busy={busy} onSubmit={submit} /></main>

  if (adding) return <main className="management-page"><button className="management-back" type="button" onClick={() => setAdding(false)}><ArrowLeft size={15} /> Patient list</button><header className="management-heading"><span className="eyebrow">PATIENT MANAGEMENT</span><h1>Register a patient</h1><p>A unique Patient ID is assigned after the record is saved.</p></header>{error && <p className="management-alert" role="alert">{error}</p>}<PatientForm patient={form} doctors={doctors} busy={busy} create onSubmit={submit} /></main>

  if (selected) return <main className="management-page"><button className="management-back" type="button" onClick={() => setSelected(null)}><ArrowLeft size={15} /> Patient list</button><header className="management-heading profile-heading"><div><span className="eyebrow">PATIENT PROFILE</span><h1>{selected.full_name}</h1><p>{selected.patient_id} · Registered {formatDate(selected.registration_date)}</p></div>{admin && <div className="management-actions"><button className="outline-action" type="button" onClick={() => setEditing(true)}>Edit details</button>{selected.account_status === 'ACTIVE' && <button className="danger-action" type="button" onClick={deactivate} disabled={busy}>Deactivate account</button>}</div>}</header>{message && <p className="management-success" role="status">{message}</p>}{error && <p className="management-alert" role="alert">{error}</p>}<section className="profile-grid"><article className="management-card"><h2>Personal information</h2><ProfileRow label="Patient ID" value={selected.patient_id} /><ProfileRow label="Date of birth" value={formatDate(selected.date_of_birth)} /><ProfileRow label="Age" value={ageFrom(selected.date_of_birth)} /><ProfileRow label="Gender" value={selected.gender} /><ProfileRow label="Blood group" value={selected.blood_group} /></article><article className="management-card"><h2>Contact information</h2><ProfileRow label="Email" value={selected.email} /><ProfileRow label="Phone" value={selected.phone} /><ProfileRow label="Address" value={selected.address} /><ProfileRow label="Emergency contact" value={selected.emergency_contact} /></article><article className="management-card"><h2>Care assignment</h2><ProfileRow label="Assigned doctor" value={selected.assigned_doctor_name || 'Not assigned'} /><ProfileRow label="Account status" value={selected.account_status} /></article></section></main>

  return <main className="management-page"><header className="management-heading"><div><span className="eyebrow">PATIENT MANAGEMENT</span><h1>Patients</h1><p>{admin ? 'View and manage registered patient accounts.' : 'Patients assigned to your care.'}</p></div>{admin && <button className="button button-teal" type="button" onClick={openAdd}><UserPlus size={16} /> Add patient</button>}</header>{message && <p className="management-success" role="status">{message}</p>}{error && <p className="management-alert" role="alert">{error}</p>}<section className="management-card table-card"><div className="table-toolbar"><div className="table-search"><Search size={16} /><input aria-label="Search patient name or ID" placeholder="Search name or Patient ID" value={search} onChange={(event) => setSearch(event.target.value)} /></div><select aria-label="Filter by gender" value={genderFilter} onChange={(event) => setGenderFilter(event.target.value)}><option value="">All genders</option><option>Female</option><option>Male</option><option>Non-binary</option><option>Prefer not to say</option></select>{admin && <><select aria-label="Filter by assigned doctor" value={doctorFilter} onChange={(event) => setDoctorFilter(event.target.value)}><option value="">All doctors</option>{doctors.map((doctor) => <option key={doctor.doctor_id} value={doctor.doctor_id}>{doctor.full_name}</option>)}</select><select aria-label="Filter by account status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All accounts</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></>}<span className="table-count">{shown.length} patients</span></div><div className="table-scroll"><table className="management-table"><thead><tr><th>Patient</th><th>Age / gender</th><th>Phone</th><th>Blood group</th><th>Assigned doctor</th><th>Registered</th><th>Account</th><th /></tr></thead><tbody>{shown.map((patient) => <tr key={patient.patient_id}><td><button className="table-person" type="button" onClick={() => openPatient(patient)}><b>{patient.full_name}</b><small>{patient.patient_id}</small></button></td><td>{ageFrom(patient.date_of_birth)} / {patient.gender || '—'}</td><td>{patient.phone || '—'}</td><td>{patient.blood_group || '—'}</td><td>{patient.assigned_doctor_name || '—'}</td><td>{formatDate(patient.registration_date)}</td><td><span className={`status-pill ${patient.account_status === 'ACTIVE' ? 'status-active' : 'status-inactive'}`}>{patient.account_status}</span></td><td><button className="row-action" type="button" onClick={() => openPatient(patient)}>View</button></td></tr>)}{!shown.length && <tr><td colSpan="8" className="empty-row"><Activity size={18} /> {patients.length ? 'No patients match these filters.' : 'No patient records to show yet.'}</td></tr>}</tbody></table></div></section></main>
}

function ProfileRow({ label, value }) { return <div className="profile-row"><span>{label}</span><b>{value || '—'}</b></div> }

function PatientForm({ patient, doctors, busy, create = false, onSubmit }) {
  const values = create ? patient : { ...patient, fullName: patient.full_name, dateOfBirth: formatDate(patient.date_of_birth), bloodGroup: patient.blood_group || '', emergencyContact: patient.emergency_contact || '', assignedDoctorId: patient.assigned_doctor_id || '' }
  return <form className="management-form management-card" onSubmit={onSubmit}>
    <label>Full name<input name="fullName" defaultValue={values.fullName} required minLength="2" maxLength="120" /></label>
    <div className="form-two"><label>Email address<input name="email" type="email" defaultValue={values.email} required /></label><label>Phone number<input name="phone" type="tel" defaultValue={values.phone} required /></label></div>
    <div className="form-two"><label>Date of birth<input name="dateOfBirth" type="date" defaultValue={values.dateOfBirth} required /></label><label>Gender<select name="gender" defaultValue={values.gender} required><option value="" disabled>Select gender</option>{['Female','Male','Non-binary','Prefer not to say'].map((item) => <option key={item}>{item}</option>)}</select></label></div>
    <label>Home address<textarea name="address" defaultValue={values.address} rows="2" required maxLength="500" /></label>
    <div className="form-two"><label>Blood group<select name="bloodGroup" defaultValue={values.bloodGroup}><option value="">Unknown</option>{['A+','A−','B+','B−','AB+','AB−','O+','O−','Unknown'].map((item) => <option key={item}>{item}</option>)}</select></label><label>Emergency contact<input name="emergencyContact" defaultValue={values.emergencyContact} /></label></div>
    <label>Assigned doctor<select name="assignedDoctorId" defaultValue={values.assignedDoctorId}><option value="">Not assigned</option>{doctors.filter((item) => item.status === 'ACTIVE').map((doctor) => <option key={doctor.doctor_id} value={doctor.doctor_id}>{doctor.full_name} · {doctor.specialization}</option>)}</select></label>
    {create && <label>Initial password<input name="password" type="password" minLength="8" autoComplete="new-password" required /><small>Share this initial password with the patient securely.</small></label>}
    <div className="management-form-actions"><button className="button button-teal" type="submit" disabled={busy}>{busy ? 'Saving…' : create ? 'Create patient record' : 'Save changes'} <ArrowRight size={16} /></button></div>
  </form>
}
