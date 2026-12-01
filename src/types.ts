export type WorkMode = 'Onsite' | 'Hybrid' | 'Remote'

export interface Job {
  id: number
  title: string
  company: string
  location_name: string
  latitude: number
  longitude: number
  work_mode: WorkMode
  salary_range: string | null
  created_at: string
}

export interface JobCreate {
  title: string
  company: string
  location_name: string
  latitude: number
  longitude: number
  work_mode: WorkMode
  salary_range: string | null
}

export interface HealthStatus {
  status: string
  database: string
}
