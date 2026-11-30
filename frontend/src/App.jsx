import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import LandingPage from './pages/LandingPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import AccountPage from './pages/AccountPage.jsx'
import StaffLayout from './components/StaffLayout.jsx'
import PatientsPage from './pages/PatientsPage.jsx'
import DoctorsPage from './pages/DoctorsPage.jsx'
import StaffAppointmentsPage from './pages/StaffAppointmentsPage.jsx'
import PatientAppointmentsPage from './pages/PatientAppointmentsPage.jsx'
import StaffRecordsPage from './pages/StaffRecordsPage.jsx'
import PatientRecordsPage from './pages/PatientRecordsPage.jsx'
import StaffBillingPage from './pages/StaffBillingPage.jsx'
import PatientBillingPage from './pages/PatientBillingPage.jsx'
import StaffTreatmentPage from './pages/StaffTreatmentPage.jsx'
import PatientTreatmentPage from './pages/PatientTreatmentPage.jsx'
import PatientDashboardPage from './pages/PatientDashboardPage.jsx'

const StaffDashboardPage = lazy(() => import('./pages/StaffDashboardPage.jsx'))

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login/staff" element={<LoginPage portal="staff" />} />
      <Route path="/login/patient" element={<LoginPage portal="patient" />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/account" element={<AccountPage />} />
      <Route path="/dashboard" element={<PatientDashboardPage />} />
      <Route path="/appointments" element={<PatientAppointmentsPage />} />
      <Route path="/records" element={<PatientRecordsPage />} />
      <Route path="/billing" element={<PatientBillingPage />} />
      <Route path="/treatment" element={<PatientTreatmentPage />} />
      <Route path="/staff" element={<StaffLayout />}>
        <Route path="dashboard" element={<Suspense fallback={<div className="dashboard-loading">Loading dashboard…</div>}><StaffDashboardPage /></Suspense>} />
        <Route path="patients" element={<PatientsPage />} />
        <Route path="doctors" element={<DoctorsPage />} />
        <Route path="appointments" element={<StaffAppointmentsPage />} />
        <Route path="records" element={<StaffRecordsPage />} />
        <Route path="billing" element={<StaffBillingPage />} />
        <Route path="treatment" element={<StaffTreatmentPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
