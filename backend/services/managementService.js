import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { execute } from '../database/sql.js'
import { registerPatient, AuthError } from './authService.js'

export class ManagementError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const text = (value, max = 500) => String(value ?? '').trim().slice(0, max)

function validEmail(value) {
  return emailPattern.test(value) && value.length <= 254
}

export async function listPatients(user) {
  if (user.role === 'DOCTOR' && !user.doctorId) return []
  const scopeSql = user.role === 'DOCTOR' ? 'WHERE p.assigned_doctor_id = ?' : ''
  const params = user.role === 'DOCTOR' ? [user.doctorId] : []
  return execute(
    `SELECT p.patient_id, p.date_of_birth, p.gender, p.phone, p.address, p.blood_group,
            p.emergency_contact, p.assigned_doctor_id, p.registration_date,
            u.user_id, u.full_name, u.email, u.account_status,
            duser.full_name AS assigned_doctor_name
     FROM PATIENTS p
     JOIN USERS u ON u.user_id = p.user_id
     LEFT JOIN DOCTORS d ON d.doctor_id = p.assigned_doctor_id
     LEFT JOIN USERS duser ON duser.user_id = d.user_id
     ${scopeSql}
     ORDER BY p.registration_date DESC`,
    params,
  )
}

export async function getPatient(user, patientId) {
  const rows = await execute(
    `SELECT p.patient_id, p.date_of_birth, p.gender, p.phone, p.address, p.blood_group,
            p.emergency_contact, p.assigned_doctor_id, p.registration_date,
            u.user_id, u.full_name, u.email, u.account_status,
            duser.full_name AS assigned_doctor_name
     FROM PATIENTS p
     JOIN USERS u ON u.user_id = p.user_id
     LEFT JOIN DOCTORS d ON d.doctor_id = p.assigned_doctor_id
     LEFT JOIN USERS duser ON duser.user_id = d.user_id
     WHERE p.patient_id = ? LIMIT 1`,
    [patientId],
  )
  const patient = rows[0]
  if (!patient) throw new ManagementError('Patient not found.', 404)
  if (user.role === 'PATIENT' && patient.user_id !== user.userId) throw new ManagementError('Patient not found.', 404)
  if (user.role === 'DOCTOR' && patient.assigned_doctor_id !== user.doctorId) throw new ManagementError('Patient not found.', 404)
  return patient
}

export async function createPatient(input) {
  const assignedDoctorId = text(input.assignedDoctorId, 100) || null
  if (assignedDoctorId) {
    const doctor = await execute('SELECT doctor_id FROM DOCTORS WHERE doctor_id = ? AND status = ?', [assignedDoctorId, 'ACTIVE'])
    if (!doctor.length) throw new ManagementError('Select an active assigned doctor.')
  }
  try {
    const created = await registerPatient({ ...input, fullName: input.fullName, email: input.email })
    if (assignedDoctorId) {
      try {
        await execute('UPDATE PATIENTS SET assigned_doctor_id = ? WHERE patient_id = ?', [assignedDoctorId, created.patientId])
      } catch (error) {
        await execute('DELETE FROM PATIENT_STATUS_HISTORY WHERE patient_id = ?', [created.patientId]).catch(() => {})
        await execute('DELETE FROM PATIENTS WHERE patient_id = ?', [created.patientId]).catch(() => {})
        await execute('DELETE FROM USERS WHERE user_id = ?', [created.userId]).catch(() => {})
        throw error
      }
    }
    return { ...created, assignedDoctorId }
  } catch (error) {
    if (error instanceof AuthError) throw new ManagementError(error.message, error.status)
    throw error
  }
}

export async function updatePatient(patientId, input) {
  const currentRows = await execute(
    `SELECT p.patient_id, p.user_id, date_format(p.date_of_birth, 'yyyy-MM-dd') AS date_of_birth, p.gender, p.phone, p.address,
            p.blood_group, p.emergency_contact, p.assigned_doctor_id, u.full_name, u.email
     FROM PATIENTS p JOIN USERS u ON u.user_id = p.user_id WHERE p.patient_id = ? LIMIT 1`,
    [patientId],
  )
  const current = currentRows[0]
  if (!current) throw new ManagementError('Patient not found.', 404)
  const fullName = text(input.fullName, 120)
  const email = text(input.email, 254).toLowerCase()
  const gender = text(input.gender, 40)
  const dateOfBirth = text(input.dateOfBirth, 10)
  const phone = text(input.phone, 30)
  const address = text(input.address, 500)
  const bloodGroup = text(input.bloodGroup, 8) || null
  const emergencyContact = text(input.emergencyContact, 120) || null
  const assignedDoctorId = text(input.assignedDoctorId, 100) || null
  const dob = new Date(`${dateOfBirth}T00:00:00Z`)
  if (fullName.length < 2 || !validEmail(email) || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || Number.isNaN(dob.getTime()) || dob > new Date() || !['Female','Male','Non-binary','Prefer not to say'].includes(gender) || !phone || !address || (bloodGroup && !['A+','A−','B+','B−','AB+','AB−','O+','O−','Unknown'].includes(bloodGroup))) {
    throw new ManagementError('Check the required patient details and try again.')
  }
  const duplicate = await execute('SELECT user_id FROM USERS WHERE lower(email) = ? AND user_id <> ? LIMIT 1', [email, current.user_id])
  if (duplicate.length) throw new ManagementError('Another account already uses that email address.', 409)
  if (assignedDoctorId) {
    const doctor = await execute('SELECT doctor_id FROM DOCTORS WHERE doctor_id = ? AND status = ?', [assignedDoctorId, 'ACTIVE'])
    if (!doctor.length) throw new ManagementError('Select an active assigned doctor.')
  }
  try {
    await execute('UPDATE USERS SET full_name = ?, email = ? WHERE user_id = ?', [fullName, email, current.user_id])
    await execute(
      `UPDATE PATIENTS SET date_of_birth = CAST(? AS DATE), gender = ?, phone = ?, address = ?,
        blood_group = ?, emergency_contact = ?, assigned_doctor_id = ? WHERE patient_id = ?`,
      [dateOfBirth, gender, phone, address, bloodGroup, emergencyContact, assignedDoctorId, patientId],
    )
  } catch (error) {
    await execute('UPDATE USERS SET full_name = ?, email = ? WHERE user_id = ?', [current.full_name, current.email, current.user_id]).catch(() => {})
    await execute(
      `UPDATE PATIENTS SET date_of_birth = CAST(? AS DATE), gender = ?, phone = ?, address = ?, blood_group = ?, emergency_contact = ?, assigned_doctor_id = ? WHERE patient_id = ?`,
      [current.date_of_birth, current.gender, current.phone, current.address, current.blood_group, current.emergency_contact, current.assigned_doctor_id, patientId],
    ).catch(() => {})
    throw error
  }
  return getPatient({ role: 'ADMIN' }, patientId)
}

export async function deactivatePatient(patientId) {
  const rows = await execute('SELECT user_id FROM PATIENTS WHERE patient_id = ? LIMIT 1', [patientId])
  if (!rows.length) throw new ManagementError('Patient not found.', 404)
  await execute('UPDATE USERS SET account_status = ? WHERE user_id = ?', ['INACTIVE', rows[0].user_id])
  return { patientId, accountStatus: 'INACTIVE' }
}

export async function listDoctors({ includeInactive = false } = {}) {
  return execute(
    `SELECT d.doctor_id, d.specialization, d.department_id, d.phone, d.availability, d.status,
            u.user_id, u.full_name, u.email, dept.department_name,
            (SELECT COUNT(*) FROM APPOINTMENTS a WHERE a.doctor_id = d.doctor_id) AS appointment_count
     FROM DOCTORS d
     JOIN USERS u ON u.user_id = d.user_id
     LEFT JOIN DEPARTMENTS dept ON dept.department_id = d.department_id
     ${includeInactive ? '' : "WHERE d.status = 'ACTIVE' AND u.account_status = 'ACTIVE'"}
     ORDER BY u.full_name`,
  )
}

export async function createDoctor(input) {
  const fullName = text(input.fullName, 120)
  const email = text(input.email, 254).toLowerCase()
  const password = String(input.password ?? '')
  const specialization = text(input.specialization, 120)
  const departmentId = text(input.departmentId, 100)
  const phone = text(input.phone, 30)
  const availability = text(input.availability, 500)
  if (fullName.length < 2 || !validEmail(email) || password.length < 12 || password.length > 72 || !specialization || !departmentId || phone.length < 7) {
    throw new ManagementError('Provide a name, valid email, initial password (12 to 72 characters), specialization, department, and phone number.')
  }
  const departments = await execute('SELECT department_id FROM DEPARTMENTS WHERE department_id = ? LIMIT 1', [departmentId])
  if (!departments.length) throw new ManagementError('Select a valid department.')
  const existing = await execute('SELECT user_id FROM USERS WHERE lower(email) = ? LIMIT 1', [email])
  if (existing.length) throw new ManagementError('An account with this email already exists.', 409)
  const userId = `USR-${randomUUID()}`
  const doctorId = `DOC-${randomUUID()}`
  const passwordHash = await bcrypt.hash(password, 12)
  await execute(
    `MERGE INTO USERS AS target
     USING (SELECT ? AS user_id, ? AS full_name, ? AS email, ? AS password_hash,
                   'DOCTOR' AS role, 'ACTIVE' AS account_status, current_timestamp() AS created_at) AS source
     ON lower(target.email) = lower(source.email)
     WHEN NOT MATCHED THEN INSERT (user_id, full_name, email, password_hash, role, account_status, created_at)
       VALUES (source.user_id, source.full_name, source.email, source.password_hash, source.role, source.account_status, source.created_at)`,
    [userId, fullName, email, passwordHash],
  )
  const created = await execute('SELECT user_id FROM USERS WHERE lower(email) = ? LIMIT 1', [email])
  if (created[0]?.user_id !== userId) throw new ManagementError('An account with this email already exists.', 409)
  try {
    await execute(
      `INSERT INTO DOCTORS (doctor_id, user_id, specialization, department_id, phone, availability, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', current_timestamp())`,
      [doctorId, userId, specialization, departmentId, phone, availability || null],
    )
  } catch (error) {
    await execute('DELETE FROM USERS WHERE user_id = ?', [userId]).catch(() => {})
    throw error
  }
  return { doctorId, userId, fullName, email, specialization, departmentId, phone, availability, status: 'ACTIVE' }
}

export async function updateDoctor(doctorId, input) {
  const rows = await execute(
    `SELECT d.doctor_id, d.user_id, d.specialization, d.department_id, d.phone, d.availability, d.status,
            u.full_name, u.email, u.account_status
     FROM DOCTORS d JOIN USERS u ON u.user_id = d.user_id WHERE d.doctor_id = ? LIMIT 1`,
    [doctorId],
  )
  const doctor = rows[0]
  if (!doctor) throw new ManagementError('Doctor not found.', 404)
  const fullName = text(input.fullName, 120)
  const email = text(input.email, 254).toLowerCase()
  const specialization = text(input.specialization, 120)
  const departmentId = text(input.departmentId, 100)
  const phone = text(input.phone, 30)
  const availability = text(input.availability, 500)
  const status = text(input.status, 20).toUpperCase()
  if (fullName.length < 2 || !validEmail(email) || !specialization || !departmentId || phone.length < 7 || !['ACTIVE', 'INACTIVE'].includes(status)) {
    throw new ManagementError('Check the doctor details and account status.')
  }
  const duplicate = await execute('SELECT user_id FROM USERS WHERE lower(email) = ? AND user_id <> ? LIMIT 1', [email, doctor.user_id])
  if (duplicate.length) throw new ManagementError('Another account already uses that email address.', 409)
  const departments = await execute('SELECT department_id FROM DEPARTMENTS WHERE department_id = ? LIMIT 1', [departmentId])
  if (!departments.length) throw new ManagementError('Select a valid department.')
  try {
    await execute('UPDATE USERS SET full_name = ?, email = ?, account_status = ? WHERE user_id = ?', [fullName, email, status, doctor.user_id])
    await execute(
      `UPDATE DOCTORS SET specialization = ?, department_id = ?, phone = ?, availability = ?, status = ? WHERE doctor_id = ?`,
      [specialization, departmentId, phone, availability || null, status, doctorId],
    )
  } catch (error) {
    await execute('UPDATE USERS SET full_name = ?, email = ?, account_status = ? WHERE user_id = ?', [doctor.full_name, doctor.email, doctor.account_status, doctor.user_id]).catch(() => {})
    await execute(
      `UPDATE DOCTORS SET specialization = ?, department_id = ?, phone = ?, availability = ?, status = ? WHERE doctor_id = ?`,
      [doctor.specialization, doctor.department_id, doctor.phone, doctor.availability, doctor.status, doctorId],
    ).catch(() => {})
    throw error
  }
  return { doctorId, fullName, email, specialization, departmentId, phone, availability, status }
}

export async function listDepartments() {
  return execute('SELECT department_id, department_name, description FROM DEPARTMENTS ORDER BY department_name')
}
