import "./BookingSteps.css"

const steps = ["Search stays", "Choose a stay", "Guest details", "Payment"]

export default function BookingSteps({ current = 2 }) {
  return (
    <ol className="booking-steps" aria-label="Booking progress">
      {steps.map((label, index) => {
        const step = index + 1
        const state =
          step < current ? "done" : step === current ? "active" : "upcoming"

        return (
          <li
            key={label}
            className={`booking-steps__item booking-steps__item--${state}`}
            aria-current={step === current ? "step" : undefined}
          >
            <span className="booking-steps__dot" aria-hidden="true">
              {step < current ? "✓" : step}
            </span>
            <span className="booking-steps__label">{label}</span>
          </li>
        )
      })}
    </ol>
  )
}
