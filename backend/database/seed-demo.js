import { randomBytes, randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { execute, closeConnection } from './sql.js'

// Fictional example records. No real patient information or login credentials are used.
const doctors = [
  { id: 'DOC-1001', userId: 'DEMO-USER-DOC-001', name: 'Dr. Avery Morgan', email: 'avery.morgan@example.invalid', specialty: 'Cardiology', dept: 'Cardiology', phone: '555-0101', hours: 'Mon-Fri, 09:00-16:00' },
  { id: 'DOC-1002', userId: 'DEMO-USER-DOC-002', name: 'Dr. Jordan Lee', email: 'jordan.lee@example.invalid', specialty: 'Neurology', dept: 'Neurology', phone: '555-0102', hours: 'Mon-Thu, 10:00-17:00' },
  { id: 'DOC-1003', userId: 'DEMO-USER-DOC-003', name: 'Dr. Casey Patel', email: 'casey.patel@example.invalid', specialty: 'Pediatrics', dept: 'Pediatrics', phone: '555-0103', hours: 'Tue-Sat, 08:00-15:00' },
  { id: 'DOC-1004', userId: 'DEMO-USER-DOC-004', name: 'Dr. Morgan Ellis', email: 'morgan.ellis@example.invalid', specialty: 'General Medicine', dept: 'General Medicine', phone: '555-0104', hours: 'Mon-Fri, 09:00-17:00' },
]

const patients = [
  { id: 'PAT-1001', userId: 'DEMO-USER-PAT-001', name: 'Riley Bennett', email: 'riley.bennett@example.invalid', doctorId: doctors[0].id, dob: '1988-04-12', gender: 'Prefer not to say', phone: '555-0201' },
  { id: 'PAT-1002', userId: 'DEMO-USER-PAT-002', name: 'Jamie Chen', email: 'jamie.chen@example.invalid', doctorId: doctors[1].id, dob: '1993-09-23', gender: 'Prefer not to say', phone: '555-0202' },
  { id: 'PAT-1003', userId: 'DEMO-USER-PAT-003', name: 'Casey Brooks', email: 'casey.brooks@example.invalid', doctorId: doctors[2].id, dob: '2010-02-18', gender: 'Prefer not to say', phone: '555-0203' },
  { id: 'PAT-1004', userId: 'DEMO-USER-PAT-004', name: 'Alex Diaz', email: 'alex.diaz@example.invalid', doctorId: doctors[3].id, dob: '1979-12-05', gender: 'Prefer not to say', phone: '555-0204' },
]

const appointmentDates = [2, 3, 4, 5].map((days) => {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
})

try {
  // Rename the first seed's visible markers while preserving every relationship.
  for (let i = 1; i <= 4; i += 1) {
    const n = String(i).padStart(3, '0')
    const oldDoctor = `DEMO-DOC-${n}`
    const newDoctor = `DOC-100${i}`
    const oldPatient = `DEMO-PAT-${n}`
    const newPatient = `PAT-100${i}`
    await execute('UPDATE PATIENTS SET assigned_doctor_id = ? WHERE assigned_doctor_id = ?', [newDoctor, oldDoctor])
    await execute('UPDATE APPOINTMENTS SET doctor_id = ? WHERE doctor_id = ?', [newDoctor, oldDoctor])
    await execute('UPDATE MEDICAL_RECORDS SET doctor_id = ? WHERE doctor_id = ?', [newDoctor, oldDoctor])
    await execute('UPDATE DOCTORS SET doctor_id = ? WHERE doctor_id = ?', [newDoctor, oldDoctor])
    await execute('UPDATE APPOINTMENTS SET patient_id = ? WHERE patient_id = ?', [newPatient, oldPatient])
    await execute('UPDATE PATIENT_STATUS_HISTORY SET patient_id = ? WHERE patient_id = ?', [newPatient, oldPatient])
    await execute('UPDATE MEDICAL_RECORDS SET patient_id = ? WHERE patient_id = ?', [newPatient, oldPatient])
    await execute('UPDATE PATIENTS SET patient_id = ? WHERE patient_id = ?', [newPatient, oldPatient])
    await execute('UPDATE APPOINTMENTS SET appointment_id = ? WHERE appointment_id = ?', [`APT-100${i}`, `DEMO-APT-${n}`])
    await execute('UPDATE PATIENT_STATUS_HISTORY SET status_id = ? WHERE status_id = ?', [`STS-100${i}`, `DEMO-STATUS-${n}`])
    if (i <= 2) await execute('UPDATE MEDICAL_RECORDS SET record_id = ? WHERE record_id = ?', [`REC-100${i}`, `DEMO-REC-${n}`])
  }
  const doctorNames = ['Dr. Avery Morgan', 'Dr. Jordan Lee', 'Dr. Casey Patel', 'Dr. Morgan Ellis']
  const doctorEmails = ['avery.morgan@example.invalid', 'jordan.lee@example.invalid', 'casey.patel@example.invalid', 'morgan.ellis@example.invalid']
  const patientNames = ['Riley Bennett', 'Jamie Chen', 'Casey Brooks', 'Alex Diaz']
  const patientEmails = ['riley.bennett@example.invalid', 'jamie.chen@example.invalid', 'casey.brooks@example.invalid', 'alex.diaz@example.invalid']
  for (let i = 0; i < 4; i += 1) {
    const doctorNumber = String(i + 1).padStart(3, '0')
    await execute('UPDATE USERS SET full_name = ?, email = ? WHERE user_id = ?', [doctorNames[i], doctorEmails[i], `DEMO-USER-DOC-${doctorNumber}`])
    await execute('UPDATE USERS SET full_name = ?, email = ? WHERE user_id = ?', [patientNames[i], patientEmails[i], `DEMO-USER-PAT-${doctorNumber}`])
    await execute('UPDATE PATIENTS SET address = ?, emergency_contact = ? WHERE patient_id = ?', [`${12 + i} Cedar Lane`, `Taylor ${patientNames[i].split(' ')[1]}`, `PAT-100${i + 1}`])
  }
  await execute("UPDATE PATIENT_STATUS_HISTORY SET new_status = 'Registered' WHERE status_id LIKE 'STS-100%'")
  await execute("UPDATE APPOINTMENTS SET reason = 'Routine consultation' WHERE appointment_id LIKE 'APT-100%'")
  await execute("UPDATE MEDICAL_RECORDS SET diagnosis = 'Wellness consultation', symptoms = 'Routine health review', prescription = 'No prescription recorded', treatment_notes = 'Follow-up visit planned' WHERE record_id LIKE 'REC-100%'")

  const departmentRows = await execute('SELECT department_id, department_name FROM DEPARTMENTS')
  const departmentIds = new Map(departmentRows.map((row) => [String(row.department_name).toLowerCase(), row.department_id]))
  for (const doctor of doctors) {
    const departmentId = departmentIds.get(doctor.dept.toLowerCase())
    if (!departmentId) throw new Error(`Department ${doctor.dept} is missing. Run npm run db:init first.`)
    const email = doctor.email
    // Random, unrecorded hashes ensure these visible demo accounts cannot be used to sign in.
    const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 12)
    await execute(
      `MERGE INTO USERS target USING (SELECT ? user_id, ? full_name, ? email, ? password_hash) source
       ON target.user_id = source.user_id
       WHEN MATCHED THEN UPDATE SET full_name = source.full_name, email = source.email
       WHEN NOT MATCHED THEN INSERT (user_id, full_name, email, password_hash, role, account_status, created_at)
       VALUES (source.user_id, source.full_name, source.email, source.password_hash, 'DOCTOR', 'ACTIVE', current_timestamp())`,
      [doctor.userId, doctor.name, email, passwordHash],
    )
    await execute(
      `MERGE INTO DOCTORS target USING (SELECT ? doctor_id, ? user_id, ? specialization, ? department_id, ? phone, ? availability) source
       ON target.doctor_id = source.doctor_id
       WHEN MATCHED THEN UPDATE SET specialization = source.specialization, department_id = source.department_id, phone = source.phone, availability = source.availability, status = 'ACTIVE'
       WHEN NOT MATCHED THEN INSERT (doctor_id, user_id, specialization, department_id, phone, availability, status, created_at)
       VALUES (source.doctor_id, source.user_id, source.specialization, source.department_id, source.phone, source.availability, 'ACTIVE', current_timestamp())`,
      [doctor.id, doctor.userId, doctor.specialty, departmentId, doctor.phone, doctor.hours],
    )
  }

  for (let i = 0; i < patients.length; i += 1) {
    const patient = patients[i]
    const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 12)
    await execute(
      `MERGE INTO USERS target USING (SELECT ? user_id, ? full_name, ? email, ? password_hash) source
       ON target.user_id = source.user_id
       WHEN MATCHED THEN UPDATE SET full_name = source.full_name, email = source.email
       WHEN NOT MATCHED THEN INSERT (user_id, full_name, email, password_hash, role, account_status, created_at)
       VALUES (source.user_id, source.full_name, source.email, source.password_hash, 'PATIENT', 'ACTIVE', current_timestamp())`,
      [patient.userId, patient.name, patient.email, passwordHash],
    )
    await execute(
      `MERGE INTO PATIENTS target USING (SELECT ? patient_id, ? user_id, CAST(? AS DATE) date_of_birth, ? gender, ? phone, ? assigned_doctor_id) source
       ON target.patient_id = source.patient_id
       WHEN MATCHED THEN UPDATE SET assigned_doctor_id = source.assigned_doctor_id
       WHEN NOT MATCHED THEN INSERT (patient_id, user_id, date_of_birth, gender, phone, address, blood_group, emergency_contact, assigned_doctor_id, registration_date)
       VALUES (source.patient_id, source.user_id, source.date_of_birth, source.gender, source.phone, '12 Cedar Lane', 'Unknown', 'Family contact', source.assigned_doctor_id, current_timestamp())`,
      [patient.id, patient.userId, patient.dob, patient.gender, patient.phone, patient.doctorId],
    )
    await execute(
      `MERGE INTO PATIENT_STATUS_HISTORY target USING (SELECT ? status_id, ? patient_id, ? user_id) source
       ON target.status_id = source.status_id
       WHEN MATCHED THEN UPDATE SET new_status = 'Registered'
       WHEN NOT MATCHED THEN INSERT (status_id, patient_id, previous_status, new_status, updated_by, updated_at)
       VALUES (source.status_id, source.patient_id, NULL, 'Registered', source.user_id, current_timestamp())`,
      [`STS-100${i + 1}`, patient.id, patient.userId],
    )
    await execute(
      `MERGE INTO APPOINTMENTS target USING (SELECT ? appointment_id, ? patient_id, ? doctor_id, CAST(? AS DATE) appointment_date) source
       ON target.appointment_id = source.appointment_id
       WHEN MATCHED THEN UPDATE SET appointment_date = source.appointment_date, reason = 'Routine consultation'
       WHEN NOT MATCHED THEN INSERT (appointment_id, patient_id, doctor_id, appointment_date, appointment_time, reason, status, created_at)
       VALUES (source.appointment_id, source.patient_id, source.doctor_id, source.appointment_date, ?, 'Routine consultation', 'CONFIRMED', current_timestamp())`,
      [`APT-100${i + 1}`, patient.id, patient.doctorId, appointmentDates[i], `${String(9 + i).padStart(2, '0')}:00`],
    )
  }

  await execute(
    `MERGE INTO MEDICAL_RECORDS target USING (
       SELECT 'REC-1001' record_id, 'PAT-1001' patient_id, 'DOC-1001' doctor_id
       UNION ALL SELECT 'REC-1002', 'PAT-1002', 'DOC-1002'
     ) source ON target.record_id = source.record_id
     WHEN MATCHED THEN UPDATE SET diagnosis = 'Wellness consultation', symptoms = 'Routine health review', prescription = 'No prescription recorded', treatment_notes = 'Follow-up visit planned'
     WHEN NOT MATCHED THEN INSERT (record_id, patient_id, doctor_id, diagnosis, symptoms, prescription, treatment_notes, consultation_date, created_at)
     VALUES (source.record_id, source.patient_id, source.doctor_id, 'Wellness consultation', 'Routine health review', 'No prescription recorded', 'Follow-up visit planned', current_date(), current_timestamp())`,
  )

  const [doctorCount, patientCount, appointmentCount, recordCount] = await Promise.all([
    execute("SELECT COUNT(*) count FROM DOCTORS WHERE doctor_id LIKE 'DOC-100%' AND status = 'ACTIVE'"),
    execute("SELECT COUNT(*) count FROM PATIENTS WHERE patient_id LIKE 'PAT-100%'"),
    execute("SELECT COUNT(*) count FROM APPOINTMENTS WHERE appointment_id LIKE 'APT-100%'"),
    execute("SELECT COUNT(*) count FROM MEDICAL_RECORDS WHERE record_id LIKE 'REC-100%'"),
  ])
  console.log(`Demo seed ready: ${doctorCount[0].count} doctors, ${patientCount[0].count} patients, ${appointmentCount[0].count} appointments, ${recordCount[0].count} records.`)
} catch (error) {
  console.error(`Demo data seed failed: ${error.message}`)
  process.exitCode = 1
} finally {
  await closeConnection().catch(() => {})
}
