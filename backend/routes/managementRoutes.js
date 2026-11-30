import { Router } from 'express'
import {
  departmentsList, doctorCreate, doctorUpdate, doctorsList,
  patientCreate, patientDeactivate, patientDetail, patientsList, patientUpdate,
} from '../controllers/managementController.js'
import { requireAuth, requireRoles } from '../middleware/auth.js'

export const patientRouter = Router()
patientRouter.use(requireAuth)
patientRouter.get('/', requireRoles('ADMIN', 'DOCTOR'), patientsList)
patientRouter.post('/', requireRoles('ADMIN'), patientCreate)
patientRouter.get('/:id', requireRoles('ADMIN', 'DOCTOR', 'PATIENT'), patientDetail)
patientRouter.put('/:id', requireRoles('ADMIN'), patientUpdate)
patientRouter.delete('/:id', requireRoles('ADMIN'), patientDeactivate)

export const doctorRouter = Router()
doctorRouter.use(requireAuth)
doctorRouter.get('/', doctorsList)
doctorRouter.post('/', requireRoles('ADMIN'), doctorCreate)
doctorRouter.put('/:id', requireRoles('ADMIN'), doctorUpdate)

export const departmentRouter = Router()
departmentRouter.use(requireAuth)
departmentRouter.get('/', departmentsList)
