import { randomUUID } from 'node:crypto'
import { registerPatient } from '../services/authService.js'
import {
  createDoctor, deactivatePatient, getPatient, listDepartments, listDoctors,
  listPatients, updateDoctor, updatePatient,
} from '../services/managementService.js'
import { execute, closeConnection } from './sql.js'

let patient
let doctor
try {
  const suffix = randomUUID()
  patient = await registerPatient({
    fullName: 'MediCore Management Verification',
    email: `medicore-management-${suffix}@example.invalid`,
    password: `Temporary-${suffix}-B7!`,
    phone: '0000000000',
    dateOfBirth: '1990-01-01',
    gender: 'Prefer not to say',
    address: 'Temporary integration test record',
    bloodGroup: 'Unknown',
  })
  const departments = await listDepartments()
  if (!departments.length) throw new Error('Reference departments were not initialized.')
  doctor = await createDoctor({
    fullName: 'MediCore Management Test Doctor',
    email: `medicore-doctor-${suffix}@example.invalid`,
    password: `Temporary-${suffix}-C8!`,
    phone: '0000000001',
    specialization: 'Verification',
    departmentId: departments[0].department_id,
    availability: 'Temporary test only',
  })
  await updatePatient(patient.patientId, {
    fullName: patient.fullName, email: patient.email, dateOfBirth: '1990-01-01',
    gender: 'Prefer not to say', phone: '0000000000', address: 'Temporary integration test record',
    bloodGroup: 'Unknown', assignedDoctorId: doctor.doctorId,
  })
  const adminView = await listPatients({ role: 'ADMIN' })
  const doctorView = await listPatients({ role: 'DOCTOR', doctorId: doctor.doctorId })
  const ownAssignment = doctorView.some((item) => item.patient_id === patient.patientId)
  const profile = await getPatient({ role: 'DOCTOR', doctorId: doctor.doctorId }, patient.patientId)
  if (!adminView.some((item) => item.patient_id === patient.patientId) || !ownAssignment || profile.user_id !== patient.userId) {
    throw new Error('Patient list or assigned-doctor scope returned incorrect records.')
  }
  await updateDoctor(doctor.doctorId, {
    fullName: doctor.fullName, email: doctor.email, specialization: doctor.specialization,
    departmentId: doctor.departmentId, phone: doctor.phone, availability: doctor.availability, status: 'INACTIVE',
  })
  const inactive = await listDoctors({ includeInactive: true })
  if (!inactive.some((item) => item.doctor_id === doctor.doctorId && item.status === 'INACTIVE')) throw new Error('Doctor status update was not reflected in the list.')
  await deactivatePatient(patient.patientId)
  console.log('PASS: patient and doctor create/update/list, doctor patient scope, and account deactivation.')
} catch (error) {
  console.error(`Management verification failed: ${error.message}`)
  process.exitCode = 1
} finally {
  if (patient?.patientId) {
    await execute('DELETE FROM PATIENT_STATUS_HISTORY WHERE patient_id = ?', [patient.patientId]).catch(() => {})
    await execute('DELETE FROM PATIENTS WHERE patient_id = ?', [patient.patientId]).catch(() => {})
  }
  if (doctor?.doctorId) await execute('DELETE FROM DOCTORS WHERE doctor_id = ?', [doctor.doctorId]).catch(() => {})
  if (patient?.userId) await execute('DELETE FROM USERS WHERE user_id = ?', [patient.userId]).catch(() => {})
  if (doctor?.userId) await execute('DELETE FROM USERS WHERE user_id = ?', [doctor.userId]).catch(() => {})
  await closeConnection().catch(() => {})
}
