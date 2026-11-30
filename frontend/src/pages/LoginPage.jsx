import { ArrowLeft, ArrowRight, Activity, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

export default function LoginPage({ portal }) {
  const staff = portal === 'staff'
  const [showPassword, setShowPassword] = useState(false)
  const [notice, setNotice] = useState('')
  const navigate = useNavigate()
  async function submit(event) {
    event.preventDefault()
    setNotice('Signing in…')
    const data = new FormData(event.currentTarget)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: data.get('email'), password: data.get('password'), portal }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to sign in.')
      const destination = result.user.role === 'PATIENT' ? '/dashboard' : '/staff/dashboard'
      navigate(destination, { state: { message: result.message } })
    } catch (error) {
      setNotice(error.message.includes('Failed to fetch') ? 'Cannot reach the MediCore API. Start the backend and try again.' : error.message)
    }
  }
  return <main className="auth-page">
    <aside className="auth-aside">
      <Link className="brand brand-light" to="/"><span className="brand-mark"><Activity size={20} strokeWidth={2.6} /></span><span>Medi<span>Core</span></span></Link>
      <div className="auth-aside-copy"><span className="eyebrow eyebrow-light">{staff ? 'FOR THE PEOPLE WHO CARE' : 'YOUR CARE, AT YOUR FINGERTIPS'}</span><h1>{staff ? <>Great care<br />starts with<br /><em>a great team.</em></> : <>A closer look<br />at your health,<br /><em>all in one place.</em></>}</h1><p>{staff ? 'A secure space for the people who make every patient visit count.' : 'Stay connected to your care team, wherever the day takes you.'}</p></div>
      <div className="aside-bottom"><span>MEDICORE HEALTH</span><span>CARE, CONNECTED.</span></div>
      <div className="aside-orb" />
    </aside>
    <section className="auth-main"><Link className="back-link" to="/"><ArrowLeft size={16} /> Back to home</Link><div className="auth-card">
      <div className="auth-mobile-brand"><Link className="brand" to="/"><span className="brand-mark"><Activity size={19} /></span><span>Medi<span>Core</span></span></Link></div>
      <div className="auth-card-head"><span className="auth-icon"><LockKeyhole size={20} /></span><span className="eyebrow">{staff ? 'STAFF PORTAL' : 'PATIENT PORTAL'}</span><h2>{staff ? 'Welcome back' : 'Good to see you'}</h2><p>{staff ? 'Sign in with your staff account to continue.' : 'Sign in to pick up where you left off.'}</p></div>
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="email">{staff ? 'Work email' : 'Email address'}</label><div className="input-wrap"><Mail size={17} /><input id="email" name="email" type="email" autoComplete="username" placeholder={staff ? 'you@hospital.com' : 'you@email.com'} required /></div>
        <div className="label-row"><label htmlFor="password">Password</label><a href="mailto:support@medicore.example?subject=Password%20help">Need help signing in?</a></div><div className="input-wrap"><LockKeyhole size={17} /><input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={staff ? 'current-password' : 'current-password'} placeholder="Enter your password" required minLength={8} /><button className="reveal-button" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
        <button className="button button-teal auth-submit" type="submit">Sign in securely <ArrowRight size={17} /></button>
        {notice && <p className="form-notice" role="status">{notice}</p>}
      </form>
      {!staff && <p className="auth-switch">New to MediCore? <Link to="/register">Create a patient account <ArrowRight size={14} /></Link></p>}
      {staff && <p className="auth-switch">Patient? <Link to="/login/patient">Go to patient sign in <ArrowRight size={14} /></Link></p>}
      <div className="secure-note"><ShieldCheck size={16} /> Your health information is protected.</div>
    </div><div className="auth-footer">© 2026 MediCore Health <span>·</span> Privacy <span>·</span> Help</div></section>
  </main>
}
