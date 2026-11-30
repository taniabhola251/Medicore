import { Activity, ArrowLeft, BadgeCheck, CalendarDays, FileText, HeartPulse, LogOut, ReceiptText, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import './account.css'
import './account-extras.css'

export default function AccountPage() {
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    let active = true
    fetch('/api/auth/me', { credentials: 'include' })
      .then(async (response) => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Please sign in to continue.')
        if (active) setUser(result.user)
      })
      .catch((reason) => { if (active) setError(reason.message) })
    return () => { active = false }
  }, [])

  async function signOut() {
    setBusy(true)
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
      navigate(user?.role === 'PATIENT' ? '/login/patient' : '/login/staff', { replace: true })
    } catch {
      setError('Could not contact the API to sign out. Please try again.')
      setBusy(false)
    }
  }

  if (error) return <main className="account-page"><div className="account-card"><Link className="brand" to="/"><span className="brand-mark"><Activity size={20} /></span><span>Medi<span>Core</span></span></Link><h1>Sign-in required</h1><p>{error}</p><Link className="button button-teal" to="/login/patient">Go to sign in</Link></div></main>
  if (!user) return <main className="account-page"><div className="account-card account-loading"><Activity size={23} /> Checking your secure session…</div></main>

  const patient = user.role === 'PATIENT'
  return <main className="account-page"><header className="account-header"><Link className="brand" to="/"><span className="brand-mark"><Activity size={20} /></span><span>Medi<span>Core</span></span></Link><button className="account-logout" type="button" onClick={signOut} disabled={busy}><LogOut size={16} /> {busy ? 'Signing out…' : 'Sign out'}</button></header><section className="account-card account-welcome"><span className="account-avatar">{user.fullName?.slice(0, 1).toUpperCase()}</span><span className="eyebrow">{patient ? 'PATIENT PORTAL' : 'STAFF PORTAL'}</span><h1>Welcome, {user.fullName}.</h1><p>Your sign-in was successful. Your MediCore account is active.</p>{location.state?.message && <p className="account-success" role="status"><BadgeCheck size={17} /> {location.state.message}</p>}<div className="account-details"><div><span>Account type</span><b>{user.role}</b></div><div><span>Email</span><b>{user.email}</b></div>{patient && <div><span>Patient ID</span><b className="patient-id">{user.patientId || 'Not available'}</b></div>}</div><div className="account-next"><ShieldCheck size={17} /><span>{patient ? 'Your account is linked to your own patient record.' : 'Your staff account is verified.'}</span></div>{patient && <nav className="account-sections"><Link to="/appointments"><CalendarDays size={17} /> My appointments</Link><Link to="/records"><FileText size={17} /> My medical records</Link><Link to="/billing"><ReceiptText size={17} /> My billing</Link><Link to="/treatment"><HeartPulse size={17} /> My treatment status</Link></nav>}<Link className="account-home" to="/"><ArrowLeft size={15} /> Back to MediCore home</Link></section><footer className="account-footer">© 2026 MediCore Health · Your care, kept private.</footer></main>
}
