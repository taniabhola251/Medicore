import './config/env.js'
import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import authRoutes from './routes/authRoutes.js'
import { patientRouter, doctorRouter, departmentRouter } from './routes/managementRoutes.js'
import appointmentRoutes from './routes/appointmentRoutes.js'
import { medicalRecordRouter, billingRouter } from './routes/recordBillingRoutes.js'
import patientStatusRoutes from './routes/patientStatusRoutes.js'
import dashboardRoutes from './routes/dashboardRoutes.js'
import { getAppConfig } from './config/env.js'
import { testConnection, closeConnection } from './database/sql.js'

const app = express()
const config = getAppConfig()

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({ origin: config.frontendOrigin, credentials: true, methods: ['GET', 'POST', 'PUT', 'DELETE'], allowedHeaders: ['Content-Type'] }))
app.use(express.json({ limit: '20kb' }))
app.use(cookieParser())

app.get('/api/health', async (_req, res) => {
  try {
    const connection = await testConnection()
    res.json({ status: 'ok', database: 'connected', catalog: connection.catalog, schema: connection.schema })
  } catch {
    res.status(503).json({ status: 'error', database: 'unavailable' })
  }
})
app.use('/api/auth', authRoutes)
app.use('/api/patients', patientRouter)
app.use('/api/doctors', doctorRouter)
app.use('/api/departments', departmentRouter)
app.use('/api/appointments', appointmentRoutes)
app.use('/api/medical-records', medicalRecordRouter)
app.use('/api/billing', billingRouter)
app.use('/api/patient-status', patientStatusRoutes)
app.use('/api/dashboard', dashboardRoutes)

app.use((req, res) => res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` }))
app.use((error, _req, res, _next) => {
  console.error('API request failed:', error.message)
  const status = error.status && error.status >= 400 && error.status < 500 ? error.status : 500
  res.status(status).json({ error: status === 500 ? 'The request could not be completed.' : error.message })
})

const server = await (async () => {
  try {
    const connection = await testConnection()
    console.log(`Databricks ready: ${connection.catalog}.${connection.schema}`)
    return app.listen(config.port, () => console.log(`MediCore API listening on http://localhost:${config.port}`))
  } catch (error) {
    console.error(`MediCore API will not start without Databricks: ${error.message}`)
    await closeConnection().catch(() => {})
    process.exit(1)
  }
})()

async function shutdown() {
  server.close(async () => {
    await closeConnection().catch(() => {})
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
