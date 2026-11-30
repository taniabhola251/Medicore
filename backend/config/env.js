import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../.env') })
// Keep the backend-local file authoritative while still allowing a root .env fallback.
dotenv.config({ path: path.resolve(here, '../../.env') })

const identifier = /^[A-Za-z_][A-Za-z0-9_]*$/

export function getDatabricksConfig() {
  const config = {
    hostname: process.env.DATABRICKS_SERVER_HOSTNAME?.trim(),
    httpPath: process.env.DATABRICKS_HTTP_PATH?.trim(),
    token: process.env.DATABRICKS_TOKEN?.trim(),
    catalog: process.env.DATABRICKS_CATALOG?.trim(),
    schema: process.env.DATABRICKS_SCHEMA?.trim(),
  }
  const missing = Object.entries(config).filter(([, value]) => !value).map(([key]) => key)
  if (missing.length) {
    throw new Error(`Databricks is not configured. Set: ${missing.join(', ')} (copy .env.example to backend/.env).`)
  }
  if (!identifier.test(config.catalog) || !identifier.test(config.schema)) {
    throw new Error('DATABRICKS_CATALOG and DATABRICKS_SCHEMA must be valid Unity Catalog identifiers.')
  }
  if (!/^[a-zA-Z0-9.-]+$/.test(config.hostname) || !config.httpPath.startsWith('/sql/')) {
    throw new Error('Databricks hostname or HTTP path is invalid.')
  }
  return config
}

export function getAppConfig() {
  const jwtSecret = process.env.JWT_SECRET?.trim()
  if (!jwtSecret || jwtSecret.length < 32 || jwtSecret.toLowerCase().startsWith('replace-with')) {
    throw new Error('Set JWT_SECRET to a private random value of at least 32 characters in backend/.env.')
  }
  const port = Number(process.env.PORT || 4000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port number.')
  return {
    jwtSecret,
    port,
    frontendOrigin: process.env.FRONTEND_ORIGIN?.trim() || 'http://localhost:5173',
    cookieSecure: process.env.COOKIE_SECURE?.trim().toLowerCase() === 'true',
  }
}

export function qualifiedTable(name) {
  if (!identifier.test(name)) throw new Error('Invalid table name.')
  const { catalog, schema } = getDatabricksConfig()
  return `\`${catalog}\`.\`${schema}\`.\`${name}\``
}
