import { randomUUID } from 'node:crypto'
import { execute } from '../database/sql.js'
import { recordStatusChange } from './patientStatusService.js'

export class AppointmentError extends Error {
  constructor(message, status = 400) { super(message); this.status = status }
}

const activeStatuses = ['PENDING', 'CONFIRMED', 'RESCHEDULED']
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const datePattern = /^\d{4}-\d{2}-\d{2}$/

function validFutureDate(value) {
  if (!datePattern.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  return date >= today
}

function timeMinutes(value) {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function overlaps(startA, startB) {
  const duration = 30
  return startA < startB + duration && startB < startA + duration
}

async function assertNoConflict(doctorId, date, time, exceptId = '') {
  const rows = await execute(
    `SELECT appointment_id, appointment_time FROM APPOINTMENTS
     WHERE doctor_id = ? AND appointment_date = CAST(? AS DATE)
       AND status IN ('PENDING', 'CONFIRMED', 'RESCHEDULED')
       AND appointment_id <> ?`,
    [doctorId, date, exceptId],
  )
  const requestedStart = timeMinutes(time)
  if (rows.some((row) => timePattern.test(row.appointment_time) && overlaps(requestedStart, timeMinutes(row.appointment_time)))) {
    throw new AppointmentError('That doctor already has an appointment during this 30-minute time slot. Choose another time.', 409)
  }
}

export async function listAppointments(user) {
  let scope
  let parameters
  if (user.role === 'PATIENT') {
    scope = 'WHERE a.patient_id = ?'
    parameters = [user.patientId]
  } else if (user.role === 'DOCTOR') {
    if (!user.doctorId) return []
    scope = 'WHERE a.doctor_id = ?'
    parameters = [user.doctorId]
  } else {
    scope = ''
    parameters = []
  }
  return execute(
    `SELECT a.appointment_id, a.patient_id, puser.full_name AS patient_name,
            a.doctor_id, duser.full_name AS doctor_name, dept.department_name,
            a.appointment_date, a.appointment_time, a.reason, a.status, a.created_at
     FROM APPOINTMENTS a
     JOIN PATIENTS p ON p.patient_id = a.patient_id
     JOIN USERS puser ON puser.user_id = p.user_id
     JOIN DOCTORS d ON d.doctor_id = a.doctor_id
     JOIN USERS duser ON duser.user_id = d.user_id
     LEFT JOIN DEPARTMENTS dept ON dept.department_id = d.department_id
     ${scope}
     ORDER BY a.appointment_date DESC, a.appointment_time DESC`,
    parameters,
  )
}

export async function createAppointment(user, input) {
  const patientId = user.role === 'PATIENT' ? user.patientId : String(input.patientId ?? '').trim()
  const doctorId = String(input.doctorId ?? '').trim()
  const departmentId = String(input.department ?? input.departmentId ?? '').trim()
  const date = String(input.appointmentDate ?? '').trim()
  const time = String(input.appointmentTime ?? '').trim()
  const reason = String(input.reason ?? '').trim()
  if (!patientId) throw new AppointmentError('Your patient account is not linked to a patient record.', 403)
  if (!doctorId || !validFutureDate(date) || !timePattern.test(time) || reason.length < 3 || reason.length > 1000) {
    throw new AppointmentError('Enter a valid doctor, future date, time, and reason for the appointment.')
  }
  const [patientRows, doctorRows] = await Promise.all([
    execute('SELECT patient_id FROM PATIENTS WHERE patient_id = ? LIMIT 1', [patientId]),
    execute(`SELECT doctor_id FROM DOCTORS d JOIN USERS u ON u.user_id=d.user_id WHERE d.doctor_id = ? AND (? = '' OR d.department_id = ?) AND d.status = 'ACTIVE' AND u.account_status = 'ACTIVE' LIMIT 1`, [doctorId, departmentId, departmentId]),
  ])
  if (!patientRows.length) throw new AppointmentError('Patient not found.', 404)
  if (!doctorRows.length) throw new AppointmentError('Select an active doctor.', 400)
  await assertNoConflict(doctorId, date, time)

  const appointmentId = `APT-${randomUUID()}`
  try {
    await execute(
      `INSERT INTO APPOINTMENTS (appointment_id, patient_id, doctor_id, appointment_date, appointment_time, reason, status, created_at)
     SELECT ?, ?, ?, CAST(? AS DATE), ?, ?, 'PENDING', current_timestamp()
     WHERE NOT EXISTS (
       SELECT 1 FROM APPOINTMENTS a
       WHERE a.doctor_id = ? AND a.appointment_date = CAST(? AS DATE)
         AND a.status IN ('PENDING', 'CONFIRMED', 'RESCHEDULED')
         AND a.appointment_id <> ?
         AND CAST(CONCAT(CAST(a.appointment_date AS STRING), ' ', a.appointment_time) AS TIMESTAMP)
             < CAST(CONCAT(?, ' ', ?) AS TIMESTAMP) + INTERVAL 30 MINUTES
         AND CAST(CONCAT(CAST(a.appointment_date AS STRING), ' ', a.appointment_time) AS TIMESTAMP) + INTERVAL 30 MINUTES
             > CAST(CONCAT(?, ' ', ?) AS TIMESTAMP)
     )`,
      [appointmentId, patientId, doctorId, date, time, reason, doctorId, date, '', date, time, date, time],
    )
  } catch (error) {
    // Recheck after an optimistic-concurrency failure so the caller gets a
    // conflict response when another booking claimed this doctor's slot.
    try { await assertNoConflict(doctorId, date, time) } catch (conflict) {
      if (conflict instanceof AppointmentError && conflict.status === 409) throw conflict
    }
    throw error
  }
  const saved = await execute('SELECT appointment_id FROM APPOINTMENTS WHERE appointment_id = ? LIMIT 1', [appointmentId])
  if (!saved.length) throw new AppointmentError('That time was just booked. Choose another time.', 409)
  try {
    await recordStatusChange(patientId, 'Appointment Requested', user.userId)
  } catch (error) {
    await execute('DELETE FROM APPOINTMENTS WHERE appointment_id = ?', [appointmentId]).catch(() => {})
    throw error
  }
  return { appointmentId, patientId, doctorId, appointmentDate: date, appointmentTime: time, status: 'PENDING' }
}

async function appointmentFor(user, appointmentId) {
  const rows = await execute('SELECT appointment_id, patient_id, doctor_id, appointment_date, appointment_time, status FROM APPOINTMENTS WHERE appointment_id = ? LIMIT 1', [appointmentId])
  const appointment = rows[0]
  if (!appointment) throw new AppointmentError('Appointment not found.', 404)
  if (user.role === 'PATIENT' && appointment.patient_id !== user.patientId) throw new AppointmentError('Appointment not found.', 404)
  if (user.role === 'DOCTOR' && appointment.doctor_id !== user.doctorId) throw new AppointmentError('Appointment not found.', 404)
  return appointment
}

export async function updateAppointment(user, appointmentId, input, { patientCancellation = false } = {}) {
  const current = await appointmentFor(user, appointmentId)
  if (patientCancellation) {
    const appointmentDate = new Date(`${String(current.appointment_date).slice(0, 10)}T00:00:00Z`)
    const today = new Date(); today.setUTCHours(0, 0, 0, 0)
    if (!['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(current.status) || appointmentDate < today) {
      throw new AppointmentError('This appointment can no longer be cancelled from the patient portal.', 409)
    }
    await execute("UPDATE APPOINTMENTS SET status = 'CANCELLED' WHERE appointment_id = ?", [appointmentId])
    return { appointmentId, status: 'CANCELLED' }
  }

  const status = String(input.status ?? '').trim().toUpperCase()
  const allowed = new Set(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED'])
  if (!allowed.has(status)) throw new AppointmentError('Select a valid appointment status.')
  if (['COMPLETED', 'CANCELLED'].includes(current.status)) throw new AppointmentError('A completed or cancelled appointment cannot be changed.', 409)

  let date = String(current.appointment_date).slice(0, 10)
  let time = current.appointment_time
  if (status === 'RESCHEDULED') {
    date = String(input.appointmentDate ?? '').trim()
    time = String(input.appointmentTime ?? '').trim()
    if (!validFutureDate(date) || !timePattern.test(time)) throw new AppointmentError('Choose a valid future date and time.')
    await assertNoConflict(current.doctor_id, date, time, appointmentId)
  }
  if (status === 'RESCHEDULED') {
    await execute("UPDATE APPOINTMENTS SET status = ?, appointment_date = CAST(? AS DATE), appointment_time = ? WHERE appointment_id = ?", [status, date, time, appointmentId])
  } else {
    await execute('UPDATE APPOINTMENTS SET status = ? WHERE appointment_id = ?', [status, appointmentId])
  }
  const linkedTreatmentStatus = status === 'CONFIRMED' ? 'Appointment Confirmed' : status === 'COMPLETED' ? 'Consultation Completed' : null
  if (linkedTreatmentStatus) {
    try {
      await recordStatusChange(current.patient_id, linkedTreatmentStatus, user.userId)
    } catch (error) {
      await execute('UPDATE APPOINTMENTS SET status = ?, appointment_date = CAST(? AS DATE), appointment_time = ? WHERE appointment_id = ?', [current.status, String(current.appointment_date).slice(0, 10), current.appointment_time, appointmentId]).catch(() => {})
      throw error
    }
  }
  return { appointmentId, status, appointmentDate: date, appointmentTime: time }
}
