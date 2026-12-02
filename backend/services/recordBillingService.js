import { randomUUID } from 'node:crypto'
import { execute } from '../database/sql.js'
import { getPatient } from './managementService.js'
import { recordStatusChange } from './patientStatusService.js'

export class RecordBillingError extends Error {
  constructor(message, status = 400) { super(message); this.status = status }
}

const text = (value, max) => String(value ?? '').trim().slice(0, max)
const datePattern = /^\d{4}-\d{2}-\d{2}$/

function validDate(value, allowFuture = false) {
  if (!datePattern.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false
  if (!allowFuture) { const today = new Date(); today.setUTCHours(0, 0, 0, 0); if (date > today) return false }
  return true
}

async function ensureRecordAccess(user, patientId) {
  await getPatient(user, patientId)
}

export async function listMedicalRecords(user, patientId) {
  await ensureRecordAccess(user, patientId)
  return execute(
    `SELECT r.record_id, r.patient_id, r.doctor_id, COALESCE(duser.full_name, 'Former or unavailable doctor') AS doctor_name,
            r.appointment_id, r.diagnosis, r.symptoms, r.prescription, r.treatment_notes,
            r.consultation_date, r.follow_up_date, r.created_at
     FROM MEDICAL_RECORDS r
     LEFT JOIN DOCTORS d ON d.doctor_id = r.doctor_id
     LEFT JOIN USERS duser ON duser.user_id = d.user_id
     WHERE r.patient_id = ?
     ORDER BY r.consultation_date DESC, r.created_at DESC`,
    [patientId],
  )
}

export async function createMedicalRecord(user, input) {
  if (user.role !== 'DOCTOR' || !user.doctorId) throw new RecordBillingError('Only an active doctor can add a medical record.', 403)
  const patientId = text(input.patientId, 100)
  const appointmentId = text(input.appointmentId, 100) || null
  const diagnosis = text(input.diagnosis, 4000)
  const symptoms = text(input.symptoms, 4000)
  const prescription = text(input.prescription, 8000)
  const treatmentNotes = text(input.treatmentNotes, 8000)
  const consultationDate = text(input.consultationDate, 10)
  const followUpDate = text(input.followUpDate, 10) || null
  if (!patientId || !diagnosis || !validDate(consultationDate) || (followUpDate && (!validDate(followUpDate, true) || followUpDate < consultationDate))) {
    throw new RecordBillingError('Patient, diagnosis, consultation date, and a valid optional follow-up date are required.')
  }
  await ensureRecordAccess(user, patientId)
  if (appointmentId) {
    const linked = await execute('SELECT appointment_id FROM APPOINTMENTS WHERE appointment_id = ? AND patient_id = ? AND doctor_id = ? LIMIT 1', [appointmentId, patientId, user.doctorId])
    if (!linked.length) throw new RecordBillingError('The selected appointment is not linked to this patient and doctor.', 403)
  }
  const recordId = `REC-${randomUUID()}`
  await execute(
    `INSERT INTO MEDICAL_RECORDS (record_id, patient_id, doctor_id, appointment_id, diagnosis, symptoms, prescription, treatment_notes, consultation_date, follow_up_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, CAST(? AS DATE), CAST(? AS DATE), current_timestamp())`,
    [recordId, patientId, user.doctorId, appointmentId, diagnosis, symptoms || null, prescription || null, treatmentNotes || null, consultationDate, followUpDate],
  )
  try {
    await recordStatusChange(patientId, 'Consultation Completed', user.userId)
  } catch (error) {
    await execute('DELETE FROM MEDICAL_RECORDS WHERE record_id = ?', [recordId]).catch(() => {})
    throw error
  }
  return { recordId, patientId, doctorId: user.doctorId, appointmentId, consultationDate }
}

function charge(value, label) {
  const amount = Number(value ?? 0)
  if (!Number.isFinite(amount) || amount < 0 || amount > 99999999.99 || Number(amount.toFixed(2)) !== amount) {
    throw new RecordBillingError(`${label} must be a non-negative amount with at most two decimal places.`)
  }
  return Number(amount.toFixed(2))
}

const billQuery = `SELECT b.bill_id, b.patient_id, puser.full_name AS patient_name,
  b.appointment_id, b.consultation_charges, b.medicine_charges, b.laboratory_charges,
  b.other_charges, b.total_amount, b.payment_status, b.bill_date, b.created_at
  FROM BILLING b JOIN PATIENTS p ON p.patient_id = b.patient_id
  JOIN USERS puser ON puser.user_id = p.user_id`

export async function listBills(user) {
  if (user.role !== 'ADMIN') throw new RecordBillingError('Only administrators can view all bills.', 403)
  return execute(`${billQuery} ORDER BY b.bill_date DESC, b.created_at DESC`)
}

export async function listPatientBills(user, patientId) {
  await ensureRecordAccess(user, patientId)
  if (!['ADMIN', 'PATIENT'].includes(user.role)) throw new RecordBillingError('You do not have permission to view this bill history.', 403)
  return execute(`${billQuery} WHERE b.patient_id = ? ORDER BY b.bill_date DESC, b.created_at DESC`, [patientId])
}

export async function createBill(input) {
  const patientId = text(input.patientId, 100)
  const appointmentId = text(input.appointmentId, 100) || null
  if (!patientId) throw new RecordBillingError('Select a patient for the bill.')
  const patient = await execute('SELECT patient_id FROM PATIENTS WHERE patient_id = ? LIMIT 1', [patientId])
  if (!patient.length) throw new RecordBillingError('Patient not found.', 404)
  if (appointmentId) {
    const appointment = await execute('SELECT appointment_id FROM APPOINTMENTS WHERE appointment_id = ? AND patient_id = ? LIMIT 1', [appointmentId, patientId])
    if (!appointment.length) throw new RecordBillingError('The selected appointment does not belong to this patient.', 400)
  }
  const consultation = charge(input.consultationCharges, 'Consultation charges')
  const medicine = charge(input.medicineCharges, 'Medicine charges')
  const laboratory = charge(input.laboratoryCharges, 'Laboratory charges')
  const other = charge(input.otherCharges, 'Other charges')
  const total = Number((consultation + medicine + laboratory + other).toFixed(2))
  const billId = `BIL-${randomUUID()}`
  await execute(
    `INSERT INTO BILLING (bill_id, patient_id, appointment_id, consultation_charges, medicine_charges, laboratory_charges, other_charges, total_amount, payment_status, bill_date, created_at)
     VALUES (?, ?, ?, CAST(? AS DECIMAL(12,2)), CAST(? AS DECIMAL(12,2)), CAST(? AS DECIMAL(12,2)), CAST(? AS DECIMAL(12,2)), CAST(? AS DECIMAL(12,2)), 'Pending', current_date(), current_timestamp())`,
    [billId, patientId, appointmentId, consultation, medicine, laboratory, other, total],
  )
  return { billId, patientId, appointmentId, totalAmount: total, paymentStatus: 'Pending' }
}

export async function updateBill(billId, input) {
  const status = text(input.paymentStatus, 30)
  if (!['Paid', 'Pending', 'Partially Paid'].includes(status)) throw new RecordBillingError('Select Paid, Pending, or Partially Paid.')
  await execute('UPDATE BILLING SET payment_status = ? WHERE bill_id = ?', [status, billId])
  const rows = await execute('SELECT bill_id, payment_status FROM BILLING WHERE bill_id = ? LIMIT 1', [billId])
  if (!rows.length) throw new RecordBillingError('Bill not found.', 404)
  return rows[0]
}
