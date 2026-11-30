import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import { execute } from '../database/sql.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const allowedGenders = new Set(['Female', 'Male', 'Non-binary', 'Prefer not to say'])
const allowedBloodGroups = new Set(['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Unknown'])

export class AuthError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

function validatePatientRegistration(input) {
  const fullName = String(input.fullName ?? '').trim()
  const email = String(input.email ?? '').trim().toLowerCase()
  const password = String(input.password ?? '')
  const phone = String(input.phone ?? '').trim()
  const dateOfBirth = String(input.dateOfBirth ?? '').trim()
  const gender = String(input.gender ?? '').trim()
  const address = String(input.address ?? '').trim()
  const bloodGroup = String(input.bloodGroup ?? '').trim()
  const emergencyContact = String(input.emergencyContact ?? '').trim()

  if (fullName.length < 2 || fullName.length > 120) throw new AuthError('Enter your full name (2 to 120 characters).')
  if (!emailPattern.test(email) || email.length > 254) throw new AuthError('Enter a valid email address.')
  if (password.length < 8 || password.length > 72) throw new AuthError('Password must be between 8 and 72 characters.')
  if (phone.length < 7 || phone.length > 30) throw new AuthError('Enter a valid phone number.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || Number.isNaN(Date.parse(`${dateOfBirth}T00:00:00Z`))) throw new AuthError('Enter a valid date of birth.')
  if (new Date(`${dateOfBirth}T00:00:00Z`) > new Date()) throw new AuthError('Date of birth cannot be in the future.')
  if (!allowedGenders.has(gender)) throw new AuthError('Select a valid gender option.')
  if (address.length < 3 || address.length > 500) throw new AuthError('Enter your home address (3 to 500 characters).')
  if (bloodGroup && !allowedBloodGroups.has(bloodGroup)) throw new AuthError('Select a valid blood group.')
  if (emergencyContact.length > 120) throw new AuthError('Emergency contact must be 120 characters or fewer.')
  return { fullName, email, password, phone, dateOfBirth, gender, address, bloodGroup: bloodGroup || null, emergencyContact: emergencyContact || null }
}

export async function registerPatient(input) {
  const patient = validatePatientRegistration(input)
  const existing = await execute('SELECT user_id FROM USERS WHERE lower(email) = ? LIMIT 1', [patient.email])
  if (existing.length) throw new AuthError('An account with this email already exists. Sign in instead.', 409)

  const userId = `USR-${randomUUID()}`
  const patientId = `PAT-${randomUUID()}`
  const passwordHash = await bcrypt.hash(patient.password, 12)
  await execute(
    `MERGE INTO USERS AS target
     USING (SELECT ? AS user_id, ? AS full_name, ? AS email, ? AS password_hash,
                   'PATIENT' AS role, 'ACTIVE' AS account_status, current_timestamp() AS created_at) AS source
     ON lower(target.email) = lower(source.email)
     WHEN NOT MATCHED THEN INSERT (user_id, full_name, email, password_hash, role, account_status, created_at)
       VALUES (source.user_id, source.full_name, source.email, source.password_hash, source.role, source.account_status, source.created_at)`,
    [userId, patient.fullName, patient.email, passwordHash],
  )
  const createdUser = await execute('SELECT user_id FROM USERS WHERE lower(email) = ? LIMIT 1', [patient.email])
  if (createdUser[0]?.user_id !== userId) throw new AuthError('An account with this email already exists. Sign in instead.', 409)

  try {
    await execute(
      `INSERT INTO PATIENTS (patient_id, user_id, date_of_birth, gender, phone, address, blood_group, emergency_contact, assigned_doctor_id, registration_date)
       VALUES (?, ?, CAST(? AS DATE), ?, ?, ?, ?, ?, NULL, current_timestamp())`,
      [patientId, userId, patient.dateOfBirth, patient.gender, patient.phone, patient.address, patient.bloodGroup, patient.emergencyContact],
    )
    await execute(
      `INSERT INTO PATIENT_STATUS_HISTORY (status_id, patient_id, previous_status, new_status, updated_by, updated_at)
       VALUES (?, ?, NULL, 'Registered', ?, current_timestamp())`,
      [`STS-${randomUUID()}`, patientId, userId],
    )
  } catch (error) {
    // Compensate for a partial registration. Databricks SQL Warehouse does not
    // make these separate table writes one transaction.
    await execute('DELETE FROM USERS WHERE user_id = ?', [userId]).catch(() => {})
    await execute('DELETE FROM PATIENTS WHERE patient_id = ?', [patientId]).catch(() => {})
    throw error
  }
  return { userId, patientId, fullName: patient.fullName, email: patient.email, role: 'PATIENT' }
}

export async function authenticate(emailInput, passwordInput, portal) {
  const email = String(emailInput ?? '').trim().toLowerCase()
  const password = String(passwordInput ?? '')
  if (!emailPattern.test(email) || !password || password.length > 72) throw new AuthError('Email or password is incorrect.', 401)
  if (!['patient', 'staff'].includes(portal)) throw new AuthError('Choose a valid sign-in portal.')
  const rows = await execute(
    `SELECT user_id, full_name, email, password_hash, role, account_status
     FROM USERS WHERE lower(email) = ? LIMIT 1`,
    [email],
  )
  const user = rows[0]
  const passwordMatches = user ? await bcrypt.compare(password, user.password_hash) : false
  const portalMatches = user && (portal === 'patient' ? user.role === 'PATIENT' : ['ADMIN', 'DOCTOR'].includes(user.role))
  if (!user || !passwordMatches || !portalMatches || user.account_status !== 'ACTIVE') {
    throw new AuthError('Email or password is incorrect for this portal.', 401)
  }
  return { userId: user.user_id, fullName: user.full_name, email: user.email, role: user.role }
}

export async function getSessionUser(userId) {
  const rows = await execute(
    `SELECT u.user_id, u.full_name, u.email, u.role, u.account_status,
            p.patient_id, d.doctor_id
     FROM USERS u
     LEFT JOIN PATIENTS p ON p.user_id = u.user_id
     LEFT JOIN DOCTORS d ON d.user_id = u.user_id
     WHERE u.user_id = ? LIMIT 1`,
    [userId],
  )
  const user = rows[0]
  if (!user || user.account_status !== 'ACTIVE') return null
  return { userId: user.user_id, fullName: user.full_name, email: user.email, role: user.role, patientId: user.patient_id ?? null, doctorId: user.doctor_id ?? null }
}
