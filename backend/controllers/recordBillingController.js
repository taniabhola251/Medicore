import {
  createBill, createMedicalRecord, listBills, listMedicalRecords,
  listPatientBills, RecordBillingError, updateBill,
} from '../services/recordBillingService.js'

function fail(res, error) {
  if (error instanceof RecordBillingError) return res.status(error.status).json({ error: error.message })
  console.error('Medical record or billing request failed:', error.message)
  return res.status(500).json({ error: 'The medical record or billing service is temporarily unavailable.' })
}

export async function recordsForPatient(req, res) {
  try { return res.json({ records: await listMedicalRecords(req.user, req.params.patientId) }) } catch (error) { return fail(res, error) }
}

export async function recordCreate(req, res) {
  try { return res.status(201).json({ record: await createMedicalRecord(req.user, req.body) }) } catch (error) { return fail(res, error) }
}

export async function billsList(req, res) {
  try { return res.json({ bills: await listBills(req.user) }) } catch (error) { return fail(res, error) }
}

export async function billsForPatient(req, res) {
  const patientId = req.user.role === 'PATIENT' ? req.user.patientId : req.params.patientId
  try { return res.json({ bills: await listPatientBills(req.user, patientId) }) } catch (error) { return fail(res, error) }
}

export async function billCreate(req, res) {
  try { return res.status(201).json({ bill: await createBill(req.body) }) } catch (error) { return fail(res, error) }
}

export async function billUpdate(req, res) {
  try { return res.json({ bill: await updateBill(req.params.id, req.body) }) } catch (error) { return fail(res, error) }
}
