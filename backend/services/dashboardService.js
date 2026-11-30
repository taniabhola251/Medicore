import { execute } from '../database/sql.js'
import { getPatient } from './managementService.js'

export async function adminDashboard() {
  const [summaryRows, patientTrends, monthlyAppointments, departmentPatients, revenueByMonth, appointmentStatuses] = await Promise.all([
    execute(`SELECT
      (SELECT COUNT(*) FROM PATIENTS p JOIN USERS u ON u.user_id=p.user_id WHERE u.account_status='ACTIVE') AS total_patients,
      (SELECT COUNT(*) FROM DOCTORS d JOIN USERS u ON u.user_id=d.user_id WHERE d.status='ACTIVE' AND u.account_status='ACTIVE') AS total_doctors,
      (SELECT COUNT(*) FROM APPOINTMENTS) AS total_appointments,
      (SELECT COUNT(*) FROM APPOINTMENTS WHERE status='PENDING') AS pending_appointments,
      (SELECT COUNT(*) FROM APPOINTMENTS WHERE status='COMPLETED') AS completed_appointments,
      (SELECT COALESCE(SUM(total_amount),0) FROM BILLING) AS total_revenue,
      (SELECT COUNT(*) FROM BILLING WHERE payment_status IN ('Pending','Partially Paid')) AS pending_bills`),
    execute(`SELECT date_format(registration_date,'yyyy-MM') AS month, COUNT(*) AS patients
      FROM PATIENTS WHERE registration_date >= add_months(current_date(),-11)
      GROUP BY date_format(registration_date,'yyyy-MM') ORDER BY month`),
    execute(`SELECT date_format(appointment_date,'yyyy-MM') AS month, COUNT(*) AS appointments
      FROM APPOINTMENTS WHERE appointment_date >= add_months(current_date(),-11)
      GROUP BY date_format(appointment_date,'yyyy-MM') ORDER BY month`),
    execute(`SELECT COALESCE(dept.department_name,'Unassigned') AS department, COUNT(DISTINCT p.patient_id) AS patients
      FROM PATIENTS p LEFT JOIN DOCTORS d ON d.doctor_id=p.assigned_doctor_id
      LEFT JOIN DEPARTMENTS dept ON dept.department_id=d.department_id
      GROUP BY COALESCE(dept.department_name,'Unassigned') ORDER BY patients DESC`),
    execute(`SELECT date_format(bill_date,'yyyy-MM') AS month, COALESCE(SUM(total_amount),0) AS revenue
      FROM BILLING WHERE bill_date >= add_months(current_date(),-11)
      GROUP BY date_format(bill_date,'yyyy-MM') ORDER BY month`),
    execute('SELECT status, COUNT(*) AS count FROM APPOINTMENTS GROUP BY status ORDER BY count DESC'),
  ])
  return { summary: summaryRows[0] ?? {}, patientTrends, monthlyAppointments, departmentPatients, revenueByMonth, appointmentStatuses }
}

export async function doctorDashboard(user) {
  if (!user.doctorId) return { summary: {}, upcomingAppointments: [], assignedPatients: [] }
  const doctorId = user.doctorId
  const [summaryRows, upcomingAppointments, assignedPatients] = await Promise.all([
    execute(`SELECT
      (SELECT COUNT(*) FROM PATIENTS WHERE assigned_doctor_id=?) AS assigned_patients,
      (SELECT COUNT(*) FROM APPOINTMENTS WHERE doctor_id=? AND status='PENDING') AS pending_appointments,
      (SELECT COUNT(*) FROM APPOINTMENTS WHERE doctor_id=? AND status='COMPLETED') AS completed_appointments,
      (SELECT COUNT(*) FROM APPOINTMENTS WHERE doctor_id=? AND appointment_date >= current_date() AND status IN ('PENDING','CONFIRMED','RESCHEDULED')) AS upcoming_appointments`,
    [doctorId,doctorId,doctorId,doctorId]),
    execute(`SELECT a.appointment_id,a.patient_id,u.full_name AS patient_name,a.appointment_date,a.appointment_time,a.reason,a.status
      FROM APPOINTMENTS a JOIN PATIENTS p ON p.patient_id=a.patient_id JOIN USERS u ON u.user_id=p.user_id
      WHERE a.doctor_id=? AND a.appointment_date >= current_date() AND a.status IN ('PENDING','CONFIRMED','RESCHEDULED')
      ORDER BY a.appointment_date,a.appointment_time LIMIT 10`,[doctorId]),
    execute(`SELECT p.patient_id,u.full_name,u.email,p.phone,p.gender
      FROM PATIENTS p JOIN USERS u ON u.user_id=p.user_id
      WHERE p.assigned_doctor_id=? AND u.account_status='ACTIVE'
      ORDER BY p.registration_date DESC LIMIT 8`,[doctorId]),
  ])
  return { summary: summaryRows[0] ?? {}, upcomingAppointments, assignedPatients }
}

export async function patientDashboard(user) {
  const patientId = user.patientId
  if (!patientId) return { patient: null, summary: {}, nextAppointment: null, recentActivity: [] }
  const profile = await getPatient(user, patientId)
  const [summaryRows, nextAppointments, statusRows, recentActivity] = await Promise.all([
    execute(`SELECT
      (SELECT COUNT(*) FROM APPOINTMENTS WHERE patient_id=? AND status='COMPLETED') AS total_consultations,
      (SELECT COUNT(*) FROM BILLING WHERE patient_id=? AND payment_status IN ('Pending','Partially Paid')) AS pending_bills,
      (SELECT COALESCE(SUM(total_amount),0) FROM BILLING WHERE patient_id=? AND payment_status IN ('Pending','Partially Paid')) AS pending_amount,
      (SELECT COUNT(*) FROM MEDICAL_RECORDS WHERE patient_id=?) AS medical_records`,[patientId,patientId,patientId,patientId]),
    execute(`SELECT a.appointment_id,a.doctor_id,u.full_name AS doctor_name,d.department_id,dept.department_name,
       a.appointment_date,a.appointment_time,a.reason,a.status
      FROM APPOINTMENTS a JOIN DOCTORS d ON d.doctor_id=a.doctor_id JOIN USERS u ON u.user_id=d.user_id
      LEFT JOIN DEPARTMENTS dept ON dept.department_id=d.department_id
      WHERE a.patient_id=? AND a.appointment_date>=current_date() AND a.status IN ('PENDING','CONFIRMED','RESCHEDULED')
      ORDER BY a.appointment_date,a.appointment_time LIMIT 1`,[patientId]),
    execute(`SELECT new_status,updated_at FROM PATIENT_STATUS_HISTORY WHERE patient_id=? ORDER BY updated_at DESC,status_id DESC LIMIT 1`,[patientId]),
    execute(`SELECT 'Appointment' AS activity_type, CONCAT('Appointment ',status) AS description, created_at AS activity_at
      FROM APPOINTMENTS WHERE patient_id=? UNION ALL
      SELECT 'Medical record',CONCAT('Consultation: ',diagnosis),created_at FROM MEDICAL_RECORDS WHERE patient_id=? UNION ALL
      SELECT 'Billing','New bill generated',created_at FROM BILLING WHERE patient_id=?
      ORDER BY activity_at DESC LIMIT 6`,[patientId,patientId,patientId]),
  ])
  const { user_id, account_status, ...safeProfile } = profile
  return { patient: safeProfile, summary: summaryRows[0] ?? {}, currentTreatmentStatus: statusRows[0]?.new_status ?? 'Registered', nextAppointment: nextAppointments[0] ?? null, recentActivity }
}
