import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { DeleteConfirmDialog } from './components/DeleteConfirmDialog'
import { JobMap } from './components/JobMap'
import {
  formatApiError,
  jobCreateSchema,
  type JobFieldErrors,
} from './schemas/jobSchema'
import type { HealthStatus, Job, JobCreate, WorkMode } from './types'

const INITIAL_FORM: JobCreate = {
  title: '',
  company: '',
  location_name: '',
  latitude: 13.7563,
  longitude: 100.5018,
  work_mode: 'Hybrid',
  salary_range: '',
}

const MODE_BADGE_CLASSES: Record<WorkMode, string> = {
  Hybrid: 'bg-[#ccfbf1] text-[#0f766e]',
  Onsite: 'bg-[#fef3c7] text-[#b45309]',
  Remote: 'bg-[#dbeafe] text-[#1d4ed8]',
}

const CARD_SHADOW =
  'shadow-[0px_2px_3px_-1px_rgba(0,0,0,0.1),0px_1px_0px_0px_rgba(25,28,33,0.02),0px_0px_0px_1px_rgba(25,28,33,0.08)]'

const PANEL_SHADOW =
  'shadow-[0px_0px_0px_1px_rgba(0,0,0,0.06),0px_1px_1px_-0.5px_rgba(0,0,0,0.06),0px_3px_3px_-1.5px_rgba(0,0,0,0.06),0px_6px_6px_-3px_rgba(0,0,0,0.06),0px_12px_12px_-6px_rgba(0,0,0,0.06),0px_24px_24px_-12px_rgba(0,0,0,0.06)]'

function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [modeFilter, setModeFilter] = useState<'' | WorkMode>('')
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null)

  const [form, setForm] = useState<JobCreate>(INITIAL_FORM)
  const [fieldErrors, setFieldErrors] = useState<JobFieldErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [draftCoords, setDraftCoords] = useState<{ lat: number; lng: number } | null>(null)

  const [jobToDelete, setJobToDelete] = useState<Job | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const buildJobsUrl = (q: string, mode: '' | WorkMode) => {
    const params = new URLSearchParams()
    if (q.trim()) params.set('q', q.trim())
    if (mode) params.set('work_mode', mode)
    const qs = params.toString()
    return `/api/jobs${qs ? `?${qs}` : ''}`
  }

  const refreshJobs = useCallback(async (q: string, mode: '' | WorkMode) => {
    try {
      const res = await fetch(buildJobsUrl(q, mode))
      if (!res.ok) throw new Error(`Failed to load jobs (HTTP ${res.status})`)
      const data = (await res.json()) as Job[]
      setJobs(data)
      setError(null)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load jobs')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetch('/api/health')
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return (await res.json()) as HealthStatus
      })
      .then(setHealth)
      .catch(() => setHealth(null))
  }, [])

  useEffect(() => {
    let active = true
    fetch(buildJobsUrl(search, modeFilter))
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load jobs (HTTP ${res.status})`)
        return (await res.json()) as Job[]
      })
      .then((data) => {
        if (!active) return
        setJobs(data)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Failed to load jobs')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [search, modeFilter])

  const handlePickLocation = useCallback((lat: number, lng: number) => {
    setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))
    setDraftCoords({ lat, lng })
    setFieldErrors((prev) => ({ ...prev, latitude: undefined, longitude: undefined }))
  }, [])

  const handleCreateJob = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const parsed = jobCreateSchema.safeParse(form)
    if (!parsed.success) {
      const nextErrors: JobFieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof JobFieldErrors | undefined
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message
        }
      }
      setFieldErrors(nextErrors)
      return
    }

    setFieldErrors({})
    setSubmitting(true)
    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      })
      if (!res.ok) {
        const errorBody: unknown = await res.json().catch(() => null)
        throw new Error(formatApiError(errorBody, res.status))
      }
      const created = (await res.json()) as Job
      setForm(INITIAL_FORM)
      setDraftCoords(null)
      setSelectedJobId(created.id)
      setNotice(`Added "${created.title}" to the map.`)
      await refreshJobs(search, modeFilter)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create job')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!jobToDelete) return
    setDeleting(true)
    setError(null)
    try {
      const res = await fetch(`/api/jobs/${jobToDelete.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error(`Failed to delete job (HTTP ${res.status})`)
      const deletedTitle = jobToDelete.title
      if (selectedJobId === jobToDelete.id) setSelectedJobId(null)
      setJobToDelete(null)
      setNotice(`Deleted "${deletedTitle}".`)
      await refreshJobs(search, modeFilter)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete job')
    } finally {
      setDeleting(false)
    }
  }

  const hasActiveFilters = search.trim().length > 0 || modeFilter !== ''

  return (
    <div className="flex min-h-dvh flex-col bg-[#f6f7f5] text-[#141a18] lg:h-dvh lg:overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e7e4] bg-white px-5 py-3">
        <div>
          <h1 className="text-lg font-semibold text-[#141a18] text-balance">
            Job Location
          </h1>
          <p className="text-xs text-[#52605b] text-pretty">
            Explore engineering roles across Thailand and pin new locations on the map.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="job-search" className="sr-only">
            Search jobs
          </label>
          <input
            id="job-search"
            type="search"
            placeholder="Search role, company, city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-56 rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 text-sm text-[#141a18] placeholder:text-[#7c8a85] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f766e]"
          />

          <label htmlFor="mode-filter" className="sr-only">
            Filter by work mode
          </label>
          <select
            id="mode-filter"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as '' | WorkMode)}
            className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 text-sm text-[#141a18] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f766e]"
          >
            <option value="">All modes</option>
            <option value="Hybrid">Hybrid</option>
            <option value="Onsite">Onsite</option>
            <option value="Remote">Remote</option>
          </select>

          <span
            role="status"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              health
                ? 'bg-[#dcfce7] text-[#166534]'
                : 'bg-[#fee2e2] text-[#991b1b]'
            }`}
          >
            <span
              className={`size-2 rounded-full ${
                health ? 'bg-[#16a34a]' : 'bg-[#dc2626]'
              }`}
              aria-hidden="true"
            />
            {health ? 'Database ready' : 'API offline'}
          </span>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="border-b border-[#fecaca] bg-[#fef2f2] px-5 py-2 text-sm text-[#b91c1c]"
        >
          {error}
        </div>
      )}

      {notice && !error && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between border-b border-[#99f6e4] bg-[#f0fdfa] px-5 py-2 text-sm text-[#0f766e]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="cursor-pointer rounded border border-[#99f6e4] bg-white px-2 py-0.5 text-xs font-medium text-[#0f766e] hover:bg-[#ccfbf1]"
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[400px_1fr]">
        <aside className="flex flex-col gap-4 border-b border-[#e2e7e4] bg-[#f6f7f5] p-4 lg:overflow-y-auto lg:border-r lg:border-b-0">
          <section className={`rounded-xl bg-white p-4 ${PANEL_SHADOW}`}>
            <h2 className="text-sm font-semibold text-[#141a18] text-balance">
              Add job location
            </h2>
            <p className="mt-1 text-xs text-[#52605b] text-pretty">
              Click anywhere on the map to fill latitude and longitude.
            </p>

            <form onSubmit={handleCreateJob} noValidate className="mt-3 space-y-2.5">
              <div>
                <label
                  htmlFor="job-title"
                  className="mb-1 block text-xs font-medium text-[#37433f]"
                >
                  Job title
                </label>
                <input
                  id="job-title"
                  maxLength={120}
                  placeholder="e.g. Backend Engineer"
                  aria-invalid={Boolean(fieldErrors.title)}
                  aria-describedby={fieldErrors.title ? 'err-title' : undefined}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className={`w-full rounded-lg border bg-white px-3 py-1.5 text-sm text-[#141a18] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f766e] ${
                    fieldErrors.title ? 'border-[#dc2626]' : 'border-[#d6ddd9]'
                  }`}
                />
                {fieldErrors.title && (
                  <span id="err-title" className="mt-1 block text-xs text-[#b91c1c]">
                    {fieldErrors.title}
                  </span>
                )}
              </div>

              <div>
                <label
                  htmlFor="job-company"
                  className="mb-1 block text-xs font-medium text-[#37433f]"
                >
                  Company
                </label>
                <input
                  id="job-company"
                  maxLength={120}
                  placeholder="e.g. Siam Tech Labs"
                  aria-invalid={Boolean(fieldErrors.company)}
                  aria-describedby={fieldErrors.company ? 'err-company' : undefined}
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  className={`w-full rounded-lg border bg-white px-3 py-1.5 text-sm text-[#141a18] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f766e] ${
                    fieldErrors.company ? 'border-[#dc2626]' : 'border-[#d6ddd9]'
                  }`}
                />
                {fieldErrors.company && (
                  <span id="err-company" className="mt-1 block text-xs text-[#b91c1c]">
                    {fieldErrors.company}
                  </span>
                )}
              </div>

              <div>
                <label
                  htmlFor="job-location"
                  className="mb-1 block text-xs font-medium text-[#37433f]"
                >
                  Location
                </label>
                <input
                  id="job-location"
                  maxLength={120}
                  placeholder="e.g. Bangkok - Asok"
                  aria-invalid={Boolean(fieldErrors.location_name)}
                  aria-describedby={
                    fieldErrors.location_name ? 'err-location' : undefined
                  }
                  value={form.location_name}
                  onChange={(e) => setForm({ ...form, location_name: e.target.value })}
                  className={`w-full rounded-lg border bg-white px-3 py-1.5 text-sm text-[#141a18] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f766e] ${
                    fieldErrors.location_name ? 'border-[#dc2626]' : 'border-[#d6ddd9]'
                  }`}
                />
                {fieldErrors.location_name && (
                  <span id="err-location" className="mt-1 block text-xs text-[#b91c1c]">
                    {fieldErrors.location_name}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="job-mode"
                    className="mb-1 block text-xs font-medium text-[#37433f]"
                  >
                    Work mode
                  </label>
                  <select
                    id="job-mode"
                    value={form.work_mode}
                    onChange={(e) =>
                      setForm({ ...form, work_mode: e.target.value as WorkMode })
                    }
                    className="w-full rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5 text-sm text-[#141a18] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f766e]"
                  >
                    <option value="Hybrid">Hybrid</option>
                    <option value="Onsite">Onsite</option>
                    <option value="Remote">Remote</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="job-salary"
                    className="mb-1 block text-xs font-medium text-[#37433f]"
                  >
                    Salary (optional)
                  </label>
                  <input
                    id="job-salary"
                    maxLength={80}
                    placeholder="e.g. 60,000 THB"
                    aria-invalid={Boolean(fieldErrors.salary_range)}
                    aria-describedby={
                      fieldErrors.salary_range ? 'err-salary' : undefined
                    }
                    value={form.salary_range ?? ''}
                    onChange={(e) => setForm({ ...form, salary_range: e.target.value })}
                    className={`w-full rounded-lg border bg-white px-3 py-1.5 text-sm text-[#141a18] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f766e] ${
                      fieldErrors.salary_range ? 'border-[#dc2626]' : 'border-[#d6ddd9]'
                    }`}
                  />
                  {fieldErrors.salary_range && (
                    <span id="err-salary" className="mt-1 block text-xs text-[#b91c1c]">
                      {fieldErrors.salary_range}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="job-lat"
                    className="mb-1 block text-xs font-medium text-[#37433f]"
                  >
                    Latitude
                  </label>
                  <input
                    id="job-lat"
                    type="number"
                    step="any"
                    min={-90}
                    max={90}
                    aria-invalid={Boolean(fieldErrors.latitude)}
                    aria-describedby={fieldErrors.latitude ? 'err-lat' : undefined}
                    value={Number.isNaN(form.latitude) ? '' : form.latitude}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        latitude:
                          e.target.value === '' ? Number.NaN : Number(e.target.value),
                      })
                    }
                    className={`w-full rounded-lg border bg-white px-3 py-1.5 text-sm text-[#141a18] tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f766e] ${
                      fieldErrors.latitude ? 'border-[#dc2626]' : 'border-[#d6ddd9]'
                    }`}
                  />
                  {fieldErrors.latitude && (
                    <span id="err-lat" className="mt-1 block text-xs text-[#b91c1c]">
                      {fieldErrors.latitude}
                    </span>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="job-lng"
                    className="mb-1 block text-xs font-medium text-[#37433f]"
                  >
                    Longitude
                  </label>
                  <input
                    id="job-lng"
                    type="number"
                    step="any"
                    min={-180}
                    max={180}
                    aria-invalid={Boolean(fieldErrors.longitude)}
                    aria-describedby={fieldErrors.longitude ? 'err-lng' : undefined}
                    value={Number.isNaN(form.longitude) ? '' : form.longitude}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        longitude:
                          e.target.value === '' ? Number.NaN : Number(e.target.value),
                      })
                    }
                    className={`w-full rounded-lg border bg-white px-3 py-1.5 text-sm text-[#141a18] tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f766e] ${
                      fieldErrors.longitude ? 'border-[#dc2626]' : 'border-[#d6ddd9]'
                    }`}
                  />
                  {fieldErrors.longitude && (
                    <span id="err-lng" className="mt-1 block text-xs text-[#b91c1c]">
                      {fieldErrors.longitude}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full cursor-pointer rounded-lg bg-[#0f766e] px-3.5 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#115e59] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Adding to map...' : 'Add job to map'}
              </button>
            </form>
          </section>

          <section className="flex flex-1 flex-col gap-2.5" aria-busy={loading}>
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-semibold text-[#141a18]">
                Open positions{' '}
                <span className="font-normal text-[#52605b] tabular-nums">
                  ({jobs.length})
                </span>
              </h2>
            </div>

            {loading ? (
              <div className="space-y-2.5" aria-label="Loading job locations">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className={`h-24 animate-pulse rounded-xl bg-white p-3.5 ${CARD_SHADOW}`}
                  />
                ))}
              </div>
            ) : jobs.length === 0 ? (
              <div
                className={`rounded-xl bg-white p-5 text-center ${CARD_SHADOW}`}
              >
                <p className="text-sm text-[#52605b] text-pretty">
                  {hasActiveFilters
                    ? 'No job locations match your current filters.'
                    : 'No job locations added yet.'}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('')
                      setModeFilter('')
                    }}
                    className="mt-3 rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 text-xs font-medium text-[#141a18] transition-colors duration-150 hover:bg-[#f6f7f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e]"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <ul className="space-y-2.5">
                {jobs.map((job) => {
                  const isSelected = job.id === selectedJobId
                  return (
                    <li
                      key={job.id}
                      className={`rounded-xl bg-white transition-colors duration-150 ${CARD_SHADOW} ${
                        isSelected ? 'ring-2 ring-[#0f766e] bg-[#f0fdfa]/40' : ''
                      }`}
                    >
                      <div className="p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedJobId(job.id)}
                            className="min-w-0 flex-1 cursor-pointer rounded-md text-left hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e]"
                          >
                            <span className="block truncate text-sm font-semibold text-[#141a18]">
                              {job.title}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-[#52605b]">
                              {job.company} • {job.location_name}
                            </span>
                          </button>

                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              MODE_BADGE_CLASSES[job.work_mode]
                            }`}
                          >
                            {job.work_mode}
                          </span>
                        </div>

                        {job.salary_range && (
                          <p className="mt-1.5 text-xs font-medium text-[#0f766e]">
                            {job.salary_range}
                          </p>
                        )}

                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#eef1ef] pt-2.5">
                          <button
                            type="button"
                            onClick={() => setSelectedJobId(job.id)}
                            className="cursor-pointer rounded-md border border-[#d6ddd9] bg-[#f8faf9] px-2.5 py-1 text-xs font-medium text-[#141a18] transition-colors duration-150 hover:bg-[#eef2f0] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f766e]"
                          >
                            {isSelected ? 'Focused on map' : 'Focus on map'}
                          </button>

                          <button
                            type="button"
                            aria-label={`Delete ${job.title} at ${job.company}`}
                            onClick={() => setJobToDelete(job)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#f1c4c4] bg-[#fff5f5] px-2.5 py-1 text-xs font-medium text-[#b91c1c] transition-colors duration-150 hover:bg-[#fee2e2] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#b91c1c]"
                          >
                            <svg
                              className="size-3.5"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              aria-hidden="true"
                            >
                              <path
                                fillRule="evenodd"
                                d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.149-.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z"
                                clipRule="evenodd"
                              />
                            </svg>
                            Delete
                          </button>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </aside>

        <section className="relative min-h-[420px] lg:min-h-0">
          <JobMap
            jobs={jobs}
            selectedJobId={selectedJobId}
            draftCoords={draftCoords}
            onSelectJob={(job) => setSelectedJobId(job.id)}
            onPickLocation={handlePickLocation}
          />

          <div
            className={`pointer-events-none absolute right-4 bottom-4 z-10 hidden items-center gap-3 rounded-lg bg-white/95 px-3 py-2 text-xs text-[#141a18] sm:flex ${PANEL_SHADOW}`}
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#0f766e]" aria-hidden="true" />
              Hybrid
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#b45309]" aria-hidden="true" />
              Onsite
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#1d4ed8]" aria-hidden="true" />
              Remote
            </span>
          </div>
        </section>
      </main>

      <DeleteConfirmDialog
        job={jobToDelete}
        deleting={deleting}
        onCancel={() => setJobToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}

export default App
