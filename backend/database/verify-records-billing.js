import { randomUUID } from 'node:crypto'
import { registerPatient } from '../services/authService.js'
import { createDoctor, listDepartments, updatePatient } from '../services/managementService.js'
import {
  createBill, createMedicalRecord, listBills, listMedicalRecords,
  listPatientBills, updateBill,
} from '../services/recordBillingService.js'
import { execute, closeConnection } from './sql.js'
import { getPatientStatus, PatientStatusError, updatePatientStatus } from '../services/patientStatusService.js'

let patient
let doctor
let record
let bill
try {
  const suffix = randomUUID()
  patient = await registerPatient({
    fullName: 'MediCore Record Verification',
    email: `medicore-record-${suffix}@example.invalid`,
    password: `Temporary-${suffix}-F6!`,
    phone: '0000000000', dateOfBirth: '1990-01-01', gender: 'Prefer not to say',
    address: 'Temporary integration test record', bloodGroup: 'Unknown',
  })
  const departments = await listDepartments()
  if (!departments.length) throw new Error('Reference departments are missing.')
  doctor = await createDoctor({
    fullName: 'MediCore Record Test Doctor', email: `medicore-record-doctor-${suffix}@example.invalid`,
    password: `Temporary-${suffix}-G7!`, phone: '0000000001', specialization: 'Verification', departmentId: departments[0].department_id,
  })
  await updatePatient(patient.patientId, {
    fullName: patient.fullName, email: patient.email, dateOfBirth: '1990-01-01', gender: 'Prefer not to say',
    phone: '0000000000', address: 'Temporary integration test record', bloodGroup: 'Unknown', assignedDoctorId: doctor.doctorId,
  })
  const initialStatus = await getPatientStatus({ role: 'PATIENT', userId: patient.userId, patientId: patient.patientId }, patient.patientId)
  if (initialStatus.currentStatus !== 'Registered') throw new Error('New patient status did not start at Registered.')
  await updatePatientStatus({ role: 'DOCTOR', userId: doctor.userId, doctorId: doctor.doctorId }, patient.patientId, 'Under Treatment')
  let patientUpdateRejected = false
  try { await updatePatientStatus({ role: 'PATIENT', userId: patient.userId, patientId: patient.patientId }, patient.patientId, 'Treatment Completed') }
  catch (error) { patientUpdateRejected = error instanceof PatientStatusError && error.status === 403 }
  if (!patientUpdateRejected) throw new Error('A patient account was allowed to change its own treatment status.')
  const today = new Date().toISOString().slice(0, 10)
  record = await createMedicalRecord({ role: 'DOCTOR', userId: doctor.userId, doctorId: doctor.doctorId }, {
    patientId: patient.patientId, diagnosis: 'Temporary verification diagnosis', symptoms: 'Temporary test symptom',
    prescription: 'No medication', treatmentNotes: 'Automated test; no clinical advice', consultationDate: today,
  })
  const doctorRecords = await listMedicalRecords({ role: 'DOCTOR', doctorId: doctor.doctorId }, patient.patientId)
  const patientRecords = await listMedicalRecords({ role: 'PATIENT', userId: patient.userId, patientId: patient.patientId }, patient.patientId)
  if (!doctorRecords.some((item) => item.record_id === record.recordId) || !patientRecords.some((item) => item.record_id === record.recordId)) {
    throw new Error('Medical history was not visible to the assigned doctor and patient.')
  }
  const treatment = await getPatientStatus({ role: 'PATIENT', userId: patient.userId, patientId: patient.patientId }, patient.patientId)
  if (treatment.currentStatus !== 'Consultation Completed' || treatment.history[1]?.previous_status !== 'Registered') throw new Error('Treatment status history or consultation update was incorrect.')
  bill = await createBill({
    patientId: patient.patientId, consultationCharges: 100.25, medicineCharges: 20,
    laboratoryCharges: 30.5, otherCharges: 9.25,
  })
  if (bill.totalAmount !== 160) throw new Error(`Bill total was incorrect: ${bill.totalAmount}`)
  const adminBills = await listBills({ role: 'ADMIN' })
  const patientBills = await listPatientBills({ role: 'PATIENT', userId: patient.userId, patientId: patient.patientId }, patient.patientId)
  if (!adminBills.some((item) => item.bill_id === bill.billId) || !patientBills.some((item) => item.bill_id === bill.billId)) {
    throw new Error('Bill was not visible to the administrator and owning patient.')
  }
  await updateBill(bill.billId, { paymentStatus: 'Partially Paid' })
  const updated = await listPatientBills({ role: 'PATIENT', userId: patient.userId, patientId: patient.patientId }, patient.patientId)
  if (updated.find((item) => item.bill_id === bill.billId)?.payment_status !== 'Partially Paid') throw new Error('Bill payment status did not update.')
  console.log('PASS: doctor record creation, assigned-doctor and patient record access, bill totals, patient billing scope, and payment-status updates.')
} catch (error) {
  console.error(`Records and billing verification failed: ${error.message}`)
  process.exitCode = 1
} finally {
  if (record?.recordId) await execute('DELETE FROM MEDICAL_RECORDS WHERE record_id = ?', [record.recordId]).catch(() => {})
  if (bill?.billId) await execute('DELETE FROM BILLING WHERE bill_id = ?', [bill.billId]).catch(() => {})
  if (patient?.patientId) {
    await execute('DELETE FROM PATIENT_STATUS_HISTORY WHERE patient_id = ?', [patient.patientId]).catch(() => {})
    await execute('DELETE FROM PATIENTS WHERE patient_id = ?', [patient.patientId]).catch(() => {})
  }
  if (doctor?.doctorId) await execute('DELETE FROM DOCTORS WHERE doctor_id = ?', [doctor.doctorId]).catch(() => {})
  if (patient?.userId) await execute('DELETE FROM USERS WHERE user_id = ?', [patient.userId]).catch(() => {})
  if (doctor?.userId) await execute('DELETE FROM USERS WHERE user_id = ?', [doctor.userId]).catch(() => {})
  await closeConnection().catch(() => {})
}
