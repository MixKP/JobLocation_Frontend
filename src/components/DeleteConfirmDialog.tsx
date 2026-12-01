import { useEffect, useRef } from 'react'
import type { Job } from '../types'

interface DeleteConfirmDialogProps {
  job: Job | null
  deleting: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function DeleteConfirmDialog({
  job,
  deleting,
  onCancel,
  onConfirm,
}: DeleteConfirmDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!job) return
    cancelBtnRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deleting) {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [job, deleting, onCancel])

  if (!job) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141a18]/40 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
      aria-describedby="delete-dialog-desc"
    >
      <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-[0_2.8px_2.2px_rgba(0,0,0,0.034),0_6.7px_5.3px_rgba(0,0,0,0.048),0_12.5px_10px_rgba(0,0,0,0.06),0_22.3px_17.9px_rgba(0,0,0,0.072),0_41.8px_33.4px_rgba(0,0,0,0.086),0_100px_80px_rgba(0,0,0,0.12)]">
        <h2
          id="delete-dialog-title"
          className="text-base font-semibold text-[#141a18] text-balance"
        >
          Delete job location?
        </h2>
        <p
          id="delete-dialog-desc"
          className="mt-2 text-sm text-[#52605b] text-pretty"
        >
          This will permanently delete <strong>{job.title}</strong> at{' '}
          <strong>{job.company}</strong> from the map and database.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="cursor-pointer rounded-lg border border-[#d6ddd9] bg-white px-3.5 py-2 text-sm font-medium text-[#141a18] transition-colors duration-150 hover:bg-[#f6f7f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="cursor-pointer rounded-lg bg-[#b91c1c] px-3.5 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#991b1b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting ? 'Deleting...' : 'Delete job'}
          </button>
        </div>
      </div>
    </div>
  )
}
