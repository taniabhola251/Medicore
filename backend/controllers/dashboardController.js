import { adminDashboard, doctorDashboard, patientDashboard } from '../services/dashboardService.js'

function fail(res, error) {
  console.error('Dashboard query failed:', error.message)
  return res.status(500).json({ error: 'Dashboard data is temporarily unavailable.' })
}

export async function adminDashboardController(_req,res){try{return res.json(await adminDashboard())}catch(error){return fail(res,error)}}
export async function doctorDashboardController(req,res){try{return res.json(await doctorDashboard(req.user))}catch(error){return fail(res,error)}}
export async function patientDashboardController(req,res){try{return res.json(await patientDashboard(req.user))}catch(error){return fail(res,error)}}
