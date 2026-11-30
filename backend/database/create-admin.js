import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { execute, closeConnection } from './sql.js'

function askHidden(question) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    return Promise.reject(new Error('Run this command in an interactive terminal so the password can be entered privately.'))
  }
  return new Promise((resolve, reject) => {
    let value = ''
    stdout.write(question)
    stdin.setRawMode(true)
    stdin.resume()
    const finish = (error) => {
      stdin.setRawMode(false)
      stdin.pause()
      stdin.removeListener('data', onData)
      stdout.write('\n')
      if (error) reject(error)
      else resolve(value)
    }
    const onData = (buffer) => {
      for (const char of buffer.toString('utf8')) {
        if (char === '\u0003') return finish(new Error('Cancelled.'))
        if (char === '\r' || char === '\n') return finish()
        if (char === '\u007f' || char === '\b') {
          value = value.slice(0, -1)
          stdout.write('\b \b')
        } else if (char >= ' ') {
          value += char
          stdout.write('*')
        }
      }
    }
    stdin.on('data', onData)
  })
}

const rl = createInterface({ input: stdin, output: stdout })
try {
  const fullName = (await rl.question('Administrator full name: ')).trim()
  const email = (await rl.question('Administrator email: ')).trim().toLowerCase()
  rl.close()
  const password = await askHidden('Administrator password (minimum 12 characters): ')
  if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 72) {
    throw new Error('Enter a valid name, email address, and password (12 to 72 characters).')
  }
  const userId = `USR-${randomUUID()}`
  const passwordHash = await bcrypt.hash(password, 12)
  await execute(
    `MERGE INTO USERS AS target
     USING (SELECT ? AS user_id, ? AS full_name, ? AS email, ? AS password_hash,
                   'ADMIN' AS role, 'ACTIVE' AS account_status, current_timestamp() AS created_at) AS source
     ON lower(target.email) = lower(source.email)
     WHEN NOT MATCHED THEN INSERT (user_id, full_name, email, password_hash, role, account_status, created_at)
       VALUES (source.user_id, source.full_name, source.email, source.password_hash, source.role, source.account_status, source.created_at)`,
    [userId, fullName, email, passwordHash],
  )
  const rows = await execute('SELECT user_id, role FROM USERS WHERE lower(email) = ? LIMIT 1', [email])
  if (rows[0]?.user_id !== userId) throw new Error('An account with this email already exists; no administrator was created.')
  console.log('Administrator account created. You can sign in through the Staff Portal.')
} catch (error) {
  if (!rl.closed) rl.close()
  console.error(`Administrator setup failed: ${error.message}`)
  process.exitCode = 1
} finally {
  await closeConnection().catch(() => {})
}
