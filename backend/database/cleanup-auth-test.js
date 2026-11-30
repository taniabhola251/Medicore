import { execute, closeConnection } from './sql.js'

try {
  const rows = await execute(
    `SELECT u.user_id, p.patient_id
     FROM USERS u LEFT JOIN PATIENTS p ON p.user_id = u.user_id
     WHERE lower(u.email) = ?
        OR lower(u.email) LIKE ?
        OR lower(u.email) LIKE ?`,
    ['phase4verify@example.invalid', 'medicore-check-%@example.invalid', 'medicore-auth-%@example.invalid'],
  )
  for (const row of rows) {
    if (row.patient_id) {
      await execute('DELETE FROM PATIENT_STATUS_HISTORY WHERE patient_id = ?', [row.patient_id])
      await execute('DELETE FROM PATIENTS WHERE patient_id = ?', [row.patient_id])
    }
    await execute('DELETE FROM USERS WHERE user_id = ?', [row.user_id])
  }
  console.log(`Removed ${rows.length} temporary authentication test account(s).`)
} catch (error) {
  console.error(`Test account cleanup failed: ${error.message}`)
  process.exitCode = 1
} finally {
  await closeConnection().catch(() => {})
}
