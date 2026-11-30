import {
  ManagementError, createDoctor, createPatient, deactivatePatient, getPatient,
  listDepartments, listDoctors, listPatients, updateDoctor, updatePatient,
} from '../services/managementService.js'

function fail(res, error) {
  if (error instanceof ManagementError) return res.status(error.status).json({ error: error.message })
  console.error('Management request failed:', error.message)
  return res.status(500).json({ error: 'The hospital records service is temporarily unavailable.' })
}

export async function patientsList(req, res) {
  try { return res.json({ patients: await listPatients(req.user) }) } catch (error) { return fail(res, error) }
}

export async function patientDetail(req, res) {
  try { return res.json({ patient: await getPatient(req.user, req.params.id) }) } catch (error) { return fail(res, error) }
}

export async function patientCreate(req, res) {
  try { return res.status(201).json({ patient: await createPatient(req.body) }) } catch (error) { return fail(res, error) }
}

export async function patientUpdate(req, res) {
  try { return res.json({ patient: await updatePatient(req.params.id, req.body) }) } catch (error) { return fail(res, error) }
}

export async function patientDeactivate(req, res) {
  try { return res.json({ result: await deactivatePatient(req.params.id) }) } catch (error) { return fail(res, error) }
}

export async function doctorsList(req, res) {
  try { return res.json({ doctors: await listDoctors({ includeInactive: req.user.role === 'ADMIN' }) }) } catch (error) { return fail(res, error) }
}

export async function doctorCreate(req, res) {
  try { return res.status(201).json({ doctor: await createDoctor(req.body) }) } catch (error) { return fail(res, error) }
}

export async function doctorUpdate(req, res) {
  try { return res.json({ doctor: await updateDoctor(req.params.id, req.body) }) } catch (error) { return fail(res, error) }
}

export async function departmentsList(_req, res) {
  try { return res.json({ departments: await listDepartments() }) } catch (error) { return fail(res, error) }
}
