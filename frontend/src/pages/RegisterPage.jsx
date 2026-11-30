import { Activity, ArrowLeft, ArrowRight, CalendarDays, LockKeyhole, Mail, Phone, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

export default function RegisterPage() {
  const [notice, setNotice] = useState('')
  const navigate = useNavigate()
  async function submit(event) {
    event.preventDefault()
    setNotice('Creating your account…')
    const data = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to create your account.')
      navigate('/dashboard', { state: { message: result.message } })
    } catch (error) {
      setNotice(error.message.includes('Failed to fetch') ? 'Cannot reach the MediCore API. Start the backend and try again.' : error.message)
    }
  }
  return <main className="register-page"><header className="register-header"><Link className="brand" to="/"><span className="brand-mark"><Activity size={20} /></span><span>Medi<span>Core</span></span></Link><Link className="back-link" to="/"><ArrowLeft size={16} /> Back to home</Link></header><section className="register-layout"><div className="register-intro"><span className="eyebrow">YOUR HEALTH, YOUR SPACE</span><h1>Let’s get to<br /><em>know you.</em></h1><p>Create your patient account to keep appointments, care notes, and your health journey close at hand.</p><div className="register-promise"><span>01</span><div><b>Private by design</b><small>Your health information belongs to you.</small></div></div><div className="register-promise"><span>02</span><div><b>Care that stays connected</b><small>Your details help your team support you.</small></div></div></div><div className="register-card"><div className="register-card-head"><div><span className="eyebrow">PATIENT REGISTRATION</span><h2>Create your account</h2><p>It only takes a few minutes to get started.</p></div><span className="register-icon"><UserRound size={21} /></span></div><form className="register-form" onSubmit={submit}>
    <label htmlFor="fullName">Full name</label><div className="input-wrap"><UserRound size={17} /><input id="fullName" name="fullName" autoComplete="name" placeholder="Your full name" required /></div>
    <div className="form-two"><div><label htmlFor="regEmail">Email address</label><div className="input-wrap"><Mail size={17} /><input id="regEmail" name="email" type="email" autoComplete="email" placeholder="you@email.com" required /></div></div><div><label htmlFor="phone">Phone number</label><div className="input-wrap"><Phone size={17} /><input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="Your phone number" required /></div></div></div>
    <div className="form-two"><div><label htmlFor="dob">Date of birth</label><div className="input-wrap"><CalendarDays size={17} /><input id="dob" name="dateOfBirth" type="date" autoComplete="bday" required /></div></div><div><label htmlFor="gender">Gender</label><select id="gender" name="gender" required defaultValue=""><option value="" disabled>Select gender</option><option>Female</option><option>Male</option><option>Non-binary</option><option>Prefer not to say</option></select></div></div>
    <label htmlFor="address">Home address</label><input className="plain-input" id="address" name="address" autoComplete="street-address" placeholder="Street, city, postal code" required />
    <div className="form-two"><div><label htmlFor="bloodGroup">Blood group <span className="optional">Optional</span></label><select id="bloodGroup" name="bloodGroup" defaultValue=""><option value="">Select blood group</option>{['A+','A−','B+','B−','AB+','AB−','O+','O−','Unknown'].map(type => <option key={type}>{type}</option>)}</select></div><div><label htmlFor="regPassword">Create password</label><div className="input-wrap"><LockKeyhole size={17} /><input id="regPassword" name="password" type="password" autoComplete="new-password" placeholder="At least 8 characters" minLength={8} required /></div></div></div>
    <label className="consent"><input type="checkbox" required /><span>I agree to MediCore’s <a href="mailto:privacy@medicore.example">Privacy Notice</a> and understand my information will be used to support my care.</span></label>
    <button className="button button-teal auth-submit" type="submit">Create patient account <ArrowRight size={17} /></button>{notice && <p className="form-notice" role="status">{notice}</p>}
    </form><p className="auth-switch">Already have an account? <Link to="/login/patient">Sign in <ArrowRight size={14} /></Link></p></div></section><footer className="register-footer">© 2026 MediCore Health. Your care, kept private.</footer></main>
}
