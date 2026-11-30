import { Router } from 'express'
import { billCreate, billUpdate, billsForPatient, billsList, recordCreate, recordsForPatient } from '../controllers/recordBillingController.js'
import { requireAuth, requireRoles } from '../middleware/auth.js'

export const medicalRecordRouter = Router()
medicalRecordRouter.use(requireAuth)
medicalRecordRouter.get('/:patientId', requireRoles('ADMIN', 'DOCTOR', 'PATIENT'), recordsForPatient)
medicalRecordRouter.post('/', requireRoles('DOCTOR'), recordCreate)

export const billingRouter = Router()
billingRouter.use(requireAuth)
billingRouter.get('/', requireRoles('ADMIN'), billsList)
billingRouter.get('/:patientId', requireRoles('ADMIN', 'PATIENT'), billsForPatient)
billingRouter.post('/', requireRoles('ADMIN'), billCreate)
billingRouter.put('/:id', requireRoles('ADMIN'), billUpdate)
