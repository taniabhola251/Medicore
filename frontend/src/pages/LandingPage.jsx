import { ArrowDown, ArrowRight, ArrowUpRight, Activity, Brain, HeartPulse, Microscope, ShieldCheck, Stethoscope } from 'lucide-react'
import { Link } from 'react-router-dom'

const services = [
  { icon: HeartPulse, name: 'Cardiology', text: 'Thoughtful heart care, from prevention and screening to advanced treatment.' },
  { icon: Brain, name: 'Neurology', text: 'Expert support for conditions affecting the brain, nerves, and movement.' },
  { icon: Stethoscope, name: 'Primary care', text: 'A trusted first step for everyday health, checkups, and referrals.' },
  { icon: Microscope, name: 'Diagnostics', text: 'Clear answers with modern imaging and laboratory services.' },
]

export default function LandingPage() {
  return (
    <main className="site-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="MediCore home"><span className="brand-mark"><Activity size={21} strokeWidth={2.6} /></span><span>Medi<span>Core</span></span></a>
        <nav className="top-links" aria-label="Main navigation"><a href="#care">Our care</a><a href="#about">About us</a><a href="#contact">Contact</a></nav>
        <div className="top-actions"><Link className="text-link" to="/login/patient">Patient sign in</Link><Link className="button button-dark button-small" to="/login/staff">Staff portal <ArrowUpRight size={15} /></Link></div>
      </header>

      <section id="home" className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR HEALTH, IN GOOD HANDS</div>
          <h1>Care that sees<br />the <em>whole you.</em></h1>
          <p className="hero-intro">A healthier life starts with people who listen. Find expert care, stay connected with your team, and feel supported at every step.</p>
          <div className="hero-buttons"><Link to="/login/patient" className="button button-teal">Visit your patient portal <ArrowRight size={17} /></Link><a href="#care" className="button button-outline">Explore our care <ArrowDown size={16} /></a></div>
          <div className="hero-footnote"><span className="avatar-stack"><i>✦</i><i>✦</i><i>✦</i></span><span>People first. Always.</span><span className="foot-divider" /> <ShieldCheck size={16} /> Your care, kept private
          </div>
        </div>
        <div className="hero-visual" role="img" aria-label="Doctor providing compassionate care to a patient">
          <img src="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=1200&q=85" alt="Doctor in a bright, welcoming clinic" />
          <div className="visual-wash" />
          <div className="image-label"><span className="label-icon"><HeartPulse size={19} /></span><span><b>Care, connected.</b><small>Here for every chapter.</small></span><ArrowUpRight className="label-arrow" size={17} /></div>
          <div className="visual-index">01 <span /> 04</div>
        </div>
        <div className="hero-side-note">BETTER CARE STARTS WITH A CONVERSATION</div>
      </section>

      <section className="portal-strip" aria-label="Choose a portal"><div><span className="strip-kicker">YOUR MEDICORE</span><strong>A simpler way to stay on top of your care.</strong></div><div className="portal-links"><Link to="/login/patient"><span className="portal-icon"><HeartPulse size={19} /></span><span><b>Patient portal</b><small>Appointments, records & more</small></span><ArrowUpRight size={16} /></Link><Link to="/login/staff"><span className="portal-icon portal-icon-dark"><Stethoscope size={19} /></span><span><b>Staff portal</b><small>Secure team access</small></span><ArrowUpRight size={16} /></Link></div></section>

      <section id="care" className="care-section"><div className="section-heading"><div><span className="eyebrow">CARE, WITH YOU IN MIND</span><h2>Good health is a<br />team effort.</h2></div><p>From your first question to your next check-in, our teams bring skill, kindness, and a little more clarity to your care.</p></div><div className="service-grid">{services.map(({ icon: Icon, name, text }, i) => <article className="service-card" key={name}><div className="service-top"><span>0{i + 1}</span><Icon size={21} /></div><h3>{name}</h3><p>{text}</p><a href="#contact" aria-label={`Learn more about ${name}`}><ArrowUpRight size={17} /></a></article>)}</div></section>

      <section id="about" className="about-band"><div className="about-mark"><Activity size={30} /></div><div><span className="eyebrow">A LITTLE MORE HUMAN</span><h2>Medicine is personal.<br />Your care should be, too.</h2></div><p>We bring your care team and your health information together, so you can focus on feeling better. Every visit, every question, every next step.</p></section>

      <footer id="contact" className="footer"><a className="brand brand-footer" href="#home"><span className="brand-mark"><Activity size={20} strokeWidth={2.6} /></span><span>Medi<span>Core</span></span></a><div><b>Here when you need us.</b><span>Questions about care? Our team is ready to help.</span></div><a className="footer-contact" href="mailto:hello@medicore.example">hello@medicore.example <ArrowUpRight size={15} /></a><small>© 2026 MediCore Health. Care, connected.</small></footer>
    </main>
  )
}
