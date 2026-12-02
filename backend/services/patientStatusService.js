import { randomUUID } from 'node:crypto'
import { execute } from '../database/sql.js'
import { getPatient } from './managementService.js'

export class PatientStatusError extends Error {
  constructor(message, status = 400) { super(message); this.status = status }
}

export const TREATMENT_STATUSES = [
  'Registered', 'Appointment Requested', 'Appointment Confirmed',
  'Consultation Completed', 'Under Treatment', 'Follow-up Required', 'Treatment Completed',
]

export async function recordStatusChange(patientId, newStatus, updatedBy) {
  const latest = await execute(
    `SELECT new_status FROM PATIENT_STATUS_HISTORY WHERE patient_id = ?
     ORDER BY updated_at DESC, status_id DESC LIMIT 1`,
    [patientId],
  )
  const previousStatus = latest[0]?.new_status ?? null
  if (previousStatus === newStatus) return null
  const statusId = `STS-${randomUUID()}`
  await execute(
    `INSERT INTO PATIENT_STATUS_HISTORY (status_id, patient_id, previous_status, new_status, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?, current_timestamp())`,
    [statusId, patientId, previousStatus, newStatus, updatedBy],
  )
  return statusId
}

export async function getPatientStatus(user, patientId) {
  await getPatient(user, patientId)
  const history = await execute(
    `SELECT h.status_id, h.patient_id, h.previous_status, h.new_status, h.updated_at,
            COALESCE(u.full_name, 'Former or unavailable user') AS updated_by_name,
            u.role AS updated_by_role
     FROM PATIENT_STATUS_HISTORY h
     LEFT JOIN USERS u ON u.user_id = h.updated_by
     WHERE h.patient_id = ?
     ORDER BY h.updated_at ASC, h.status_id ASC`,
    [patientId],
  )
  return { currentStatus: history.at(-1)?.new_status ?? 'Registered', history }
}

export async function updatePatientStatus(user, patientId, newStatusInput) {
  if (!['ADMIN', 'DOCTOR'].includes(user.role)) throw new PatientStatusError('Only an administrator or doctor can update treatment status.', 403)
  const newStatus = String(newStatusInput ?? '').trim()
  if (!TREATMENT_STATUSES.includes(newStatus)) throw new PatientStatusError('Select a valid treatment status.')
  await getPatient(user, patientId)
  const statusId = await recordStatusChange(patientId, newStatus, user.userId)
  const result = await getPatientStatus(user, patientId)
  return { ...result, changed: Boolean(statusId) }
}
