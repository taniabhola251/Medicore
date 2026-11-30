import { randomUUID } from 'node:crypto'
import { registerPatient } from '../services/authService.js'
import { createDoctor, listDepartments } from '../services/managementService.js'
import { AppointmentError, createAppointment, listAppointments, updateAppointment } from '../services/appointmentService.js'
import { execute, closeConnection } from './sql.js'

let patient
let doctor
let appointment
try {
  const suffix = randomUUID()
  patient = await registerPatient({
    fullName: 'MediCore Appointment Verification',
    email: `medicore-appointment-patient-${suffix}@example.invalid`,
    password: `Temporary-${suffix}-D4!`,
    phone: '0000000000',
    dateOfBirth: '1990-01-01',
    gender: 'Prefer not to say',
    address: 'Temporary integration test record',
    bloodGroup: 'Unknown',
  })
  const departments = await listDepartments()
  if (!departments.length) throw new Error('Reference departments are missing.')
  doctor = await createDoctor({
    fullName: 'MediCore Appointment Test Doctor',
    email: `medicore-appointment-doctor-${suffix}@example.invalid`,
    password: `Temporary-${suffix}-E5!`,
    phone: '0000000001',
    specialization: 'Verification',
    departmentId: departments[0].department_id,
  })
  const date = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  appointment = await createAppointment({ role: 'PATIENT', patientId: patient.patientId }, {
    doctorId: doctor.doctorId, department: doctor.departmentId, appointmentDate: date, appointmentTime: '09:00', reason: 'Temporary booking validation',
  })
  let overlapRejected = false
  try {
    await createAppointment({ role: 'PATIENT', patientId: patient.patientId }, {
      doctorId: doctor.doctorId, department: doctor.departmentId, appointmentDate: date, appointmentTime: '09:15', reason: 'Overlapping temporary booking',
    })
  } catch (error) { overlapRejected = error instanceof AppointmentError && error.status === 409 }
  if (!overlapRejected) throw new Error('An overlapping doctor appointment was not rejected.')
  const doctorView = await listAppointments({ role: 'DOCTOR', doctorId: doctor.doctorId })
  const patientView = await listAppointments({ role: 'PATIENT', patientId: patient.patientId })
  if (!doctorView.some((item) => item.appointment_id === appointment.appointmentId) || !patientView.some((item) => item.appointment_id === appointment.appointmentId)) {
    throw new Error('The appointment did not appear in both authorized views.')
  }
  await updateAppointment({ role: 'DOCTOR', doctorId: doctor.doctorId }, appointment.appointmentId, { status: 'CONFIRMED' })
  await updateAppointment({ role: 'PATIENT', patientId: patient.patientId }, appointment.appointmentId, {}, { patientCancellation: true })
  const afterCancel = await listAppointments({ role: 'PATIENT', patientId: patient.patientId })
  if (afterCancel.find((item) => item.appointment_id === appointment.appointmentId)?.status !== 'CANCELLED') throw new Error('Patient cancellation was not reflected in the appointment list.')
  console.log('PASS: appointment booking, 30-minute conflict check, patient/doctor scope, staff confirmation, and patient cancellation.')
} catch (error) {
  console.error(`Appointment verification failed: ${error.message}`)
  process.exitCode = 1
} finally {
  if (appointment?.appointmentId) await execute('DELETE FROM APPOINTMENTS WHERE appointment_id = ?', [appointment.appointmentId]).catch(() => {})
  if (patient?.patientId) {
    await execute('DELETE FROM PATIENT_STATUS_HISTORY WHERE patient_id = ?', [patient.patientId]).catch(() => {})
    await execute('DELETE FROM PATIENTS WHERE patient_id = ?', [patient.patientId]).catch(() => {})
  }
  if (doctor?.doctorId) await execute('DELETE FROM DOCTORS WHERE doctor_id = ?', [doctor.doctorId]).catch(() => {})
  if (patient?.userId) await execute('DELETE FROM USERS WHERE user_id = ?', [patient.userId]).catch(() => {})
  if (doctor?.userId) await execute('DELETE FROM USERS WHERE user_id = ?', [doctor.userId]).catch(() => {})
  await closeConnection().catch(() => {})
}
