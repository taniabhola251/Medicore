import { Activity, ArrowUpRight, CalendarDays, FileText, HeartPulse, LogOut, ReceiptText, Stethoscope, UsersRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { api } from '../services/api.js'
import './StaffLayout.css'

export default function StaffLayout() {
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    api('/api/auth/me').then(({ user: current }) => {
      if (!active) return
      if (current.role === 'PATIENT') {
        navigate('/account', { replace: true })
      } else {
        setUser(current)
      }
    }).catch((reason) => { if (active) setError(reason.message) })
    return () => { active = false }
  }, [navigate])

  async function logout() {
    setSigningOut(true)
    try {
      await api('/api/auth/logout', { method: 'POST' })
      navigate('/login/staff', { replace: true })
    } catch (reason) {
      setError(reason.message)
      setSigningOut(false)
    }
  }

  if (error) return <main className="staff-load-error"><p>{error}</p><a href="/login/staff">Return to staff sign in</a></main>
  if (!user) return <main className="staff-loading"><Activity size={22} /> Checking staff sessionâ€¦</main>

  return (
    <div className="staff-app">
      <aside className="staff-sidebar">
        <a className="brand brand-light staff-brand" href="/staff/dashboard"><span className="brand-mark"><Activity size={20} /></span><span>Medi<span>Core</span></span></a>
        <span className="staff-sidebar-label">WORKSPACE</span>
        <nav className="staff-nav">
          <NavLink to="/staff/dashboard" end><Activity size={17} /> Overview <ArrowUpRight size={14} className="nav-go" /></NavLink>
          <NavLink to="/staff/patients"><UsersRound size={17} /> Patients</NavLink>
          <NavLink to="/staff/doctors"><Stethoscope size={17} /> Doctors</NavLink>
          <NavLink to="/staff/appointments"><CalendarDays size={17} /> Appointments</NavLink>
          <NavLink to="/staff/records"><FileText size={17} /> Medical records</NavLink>
          <NavLink to="/staff/treatment"><HeartPulse size={17} /> Treatment status</NavLink>
          {user.role === 'ADMIN' && <NavLink to="/staff/billing"><ReceiptText size={17} /> Billing</NavLink>}
        </nav>
        <div className="staff-sidebar-bottom">
          <div className="staff-identity"><span className="staff-avatar">{user.fullName.slice(0, 1).toUpperCase()}</span><span><b>{user.fullName}</b><small>{user.role}</small></span></div>
          <button className="staff-logout" type="button" disabled={signingOut} onClick={logout}><LogOut size={16} /> {signingOut ? 'Signing out…' : 'Sign out'}</button>
        </div>
      </aside>
      <main className="staff-main">
        <header className="staff-topbar">
          <div><span className="eyebrow">MEDICORE · STAFF PORTAL</span><span className="staff-top-name">{user.fullName}</span></div>
          <div className="staff-top-meta"><span className="staff-example-note">Fictional example records</span><span className="staff-status"><i /> Secure session</span></div>
        </header>
        <Outlet context={{ user }} />
      </main>
    </div>
  )
}
