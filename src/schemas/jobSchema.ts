import { z } from 'zod'

export const jobCreateSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Job title is required')
    .max(120, 'Job title must be at most 120 characters'),
  company: z
    .string()
    .trim()
    .min(1, 'Company is required')
    .max(120, 'Company must be at most 120 characters'),
  location_name: z
    .string()
    .trim()
    .min(1, 'Location is required')
    .max(120, 'Location must be at most 120 characters'),
  work_mode: z.enum(['Onsite', 'Hybrid', 'Remote']),
  salary_range: z
    .string()
    .trim()
    .max(80, 'Salary range must be at most 80 characters')
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  latitude: z
    .number({ error: 'Latitude must be a number' })
    .finite('Latitude must be a finite number')
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90'),
  longitude: z
    .number({ error: 'Longitude must be a number' })
    .finite('Longitude must be a finite number')
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180'),
})

export type JobFieldErrors = Partial<Record<keyof z.infer<typeof jobCreateSchema>, string>>

export function formatApiError(data: unknown, fallbackStatus: number): string {
  if (data && typeof data === 'object' && 'detail' in data) {
    const detail = (data as { detail: unknown }).detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && detail.length > 0) {
      return detail
        .map((item) => {
          if (item && typeof item === 'object' && 'msg' in item) {
            const loc = Array.isArray((item as { loc?: unknown[] }).loc)
              ? (item as { loc: unknown[] }).loc.slice(1).join('.')
              : ''
            const msg = String((item as { msg: unknown }).msg)
            return loc ? `${loc}: ${msg}` : msg
          }
          return null
        })
        .filter(Boolean)
        .join(', ')
    }
  }
  return `Request failed (HTTP ${fallbackStatus})`
}
