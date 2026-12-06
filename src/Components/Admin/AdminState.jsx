import { useEffect } from "react"
import { createPortal } from "react-dom"
import { FiX } from "react-icons/fi"

export function AdminLoading({ label = "Loading…" }) {
  return (
    <div className="admin-state" role="status" aria-live="polite">
      <span className="admin-state__spinner" aria-hidden="true" />
      {label}
    </div>
  )
}

export function AdminError({ error, onRetry }) {
  return (
    <div className="admin-state admin-state--error" role="alert">
      <p>{error || "Something went wrong."}</p>
      {onRetry && (
        <button type="button" className="admin-btn" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

export function AdminEmpty({ title, children }) {
  return (
    <div className="admin-empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  )
}

const STATUS_LABELS = {
  confirmed: "Confirmed",
  pending: "Pending",
  cancelled: "Cancelled",
  new: "New",
  in_progress: "In progress",
  completed: "Completed",
  paid: "Paid",
  processing: "Processing",
}

export function StatusPill({ status }) {
  const value = status || "pending"
  return (
    <span className={`admin-pill admin-pill--${value}`}>
      {STATUS_LABELS[value] ?? value}
    </span>
  )
}

export function AdminModal({ title, subtitle, onClose, children, footer }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [onClose])

  return createPortal(
    <div className="admin-modal" role="dialog" aria-modal="true">
      <button
        type="button"
        className="admin-modal__backdrop"
        aria-label="Close dialog"
        onClick={onClose}
      />
      <div className="admin-modal__panel">
        <header className="admin-modal__head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="admin-icon-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <FiX aria-hidden="true" />
          </button>
        </header>
        <div className="admin-modal__body">{children}</div>
        {footer && <footer className="admin-modal__foot">{footer}</footer>}
      </div>
    </div>,
    document.body
  )
}

