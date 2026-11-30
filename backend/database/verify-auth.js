import { randomUUID } from 'node:crypto'
import { registerPatient, authenticate, getSessionUser } from '../services/authService.js'
import { execute, closeConnection } from './sql.js'

let created
try {
  const suffix = randomUUID()
  created = await registerPatient({
    fullName: 'MediCore Authentication Verification',
    email: `medicore-auth-${suffix}@example.invalid`,
    password: `Temporary-${suffix}-A9!`,
    phone: '0000000000',
    dateOfBirth: '1990-01-01',
    gender: 'Prefer not to say',
    address: 'Temporary integration test record',
    bloodGroup: 'Unknown',
  })
  const authenticated = await authenticate(created.email, `Temporary-${suffix}-A9!`, 'patient')
  if (authenticated.userId !== created.userId || authenticated.role !== 'PATIENT') throw new Error('Patient sign-in returned an unexpected identity or role.')
  const sessionUser = await getSessionUser(created.userId)
  if (sessionUser?.patientId !== created.patientId || sessionUser?.role !== 'PATIENT') throw new Error('Session lookup did not return the linked patient identity.')
  let staffPortalRejected = false
  try { await authenticate(created.email, `Temporary-${suffix}-A9!`, 'staff') } catch (error) { staffPortalRejected = error.status === 401 }
  if (!staffPortalRejected) throw new Error('Patient account was incorrectly accepted by the staff portal.')
  console.log('PASS: patient registration, password verification, session lookup, and portal role separation.')
} catch (error) {
  console.error(`Authentication verification failed: ${error.message}`)
  process.exitCode = 1
} finally {
  if (created?.patientId && created?.userId) {
    await execute('DELETE FROM PATIENT_STATUS_HISTORY WHERE patient_id = ?', [created.patientId]).catch(() => {})
    await execute('DELETE FROM PATIENTS WHERE patient_id = ?', [created.patientId]).catch(() => {})
    await execute('DELETE FROM USERS WHERE user_id = ?', [created.userId]).catch(() => {})
  }
  await closeConnection().catch(() => {})
}
