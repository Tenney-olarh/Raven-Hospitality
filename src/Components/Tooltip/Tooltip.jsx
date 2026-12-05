import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import "./Tooltip.css"

const GAP = 10

function getPosition(trigger, placement) {
  const rect = trigger.getBoundingClientRect()

  switch (placement) {
    case "left":
      return {
        left: rect.left - GAP,
        top: rect.top + rect.height / 2,
        transform: "translate(-100%, -50%)",
      }
    case "top":
      return {
        left: rect.left + rect.width / 2,
        top: rect.top - GAP,
        transform: "translate(-50%, -100%)",
      }
    case "bottom":
      return {
        left: rect.left + rect.width / 2,
        top: rect.bottom + GAP,
        transform: "translate(-50%, 0)",
      }
    case "right":
    default:
      return {
        left: rect.right + GAP,
        top: rect.top + rect.height / 2,
        transform: "translate(0, -50%)",
      }
  }
}

/**
 * Lightweight tooltip rendered in a portal so it is never clipped by an
 * ancestor's overflow. Styled with the Raven ink + gold palette.
 *
 * `block` makes the trigger wrapper fill its parent (useful inside list rows).
 */
export default function Tooltip({
  label,
  children,
  placement = "right",
  disabled = false,
  delay = 120,
  block = false,
  className = "",
}) {
  const [visible, setVisible] = useState(false)
  const [position, setPosition] = useState(null)
  const triggerRef = useRef(null)
  const openTimer = useRef(null)
  const id = useId()

  const clearTimer = useCallback(() => {
    if (openTimer.current) {
      clearTimeout(openTimer.current)
      openTimer.current = null
    }
  }, [])

  const show = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    setPosition(getPosition(trigger, placement))
    setVisible(true)
  }, [placement])

  const open = useCallback(
    (immediate = false) => {
      if (disabled || !label) return
      clearTimer()
      if (immediate) {
        show()
        return
      }
      openTimer.current = setTimeout(() => {
        openTimer.current = null
        show()
      }, delay)
    },
    [clearTimer, delay, disabled, label, show]
  )

  const close = useCallback(() => {
    clearTimer()
    setVisible(false)
  }, [clearTimer])

  useEffect(() => () => clearTimer(), [clearTimer])

  useEffect(() => {
    if (!visible) return undefined

    const update = () => {
      const trigger = triggerRef.current
      if (trigger) setPosition(getPosition(trigger, placement))
    }
    const onKeyDown = (event) => {
      if (event.key === "Escape") close()
    }

    update()
    window.addEventListener("scroll", update, true)
    window.addEventListener("resize", update)
    window.addEventListener("keydown", onKeyDown)

    return () => {
      window.removeEventListener("scroll", update, true)
      window.removeEventListener("resize", update)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [visible, placement, close])

  return (
    <>
      <span
        ref={triggerRef}
        className={`raven-tooltip-trigger${
          block ? " raven-tooltip-trigger--block" : ""
        }${className ? ` ${className}` : ""}`}
        aria-describedby={visible ? id : undefined}
        onMouseEnter={() => open()}
        onMouseLeave={close}
        onFocus={() => open(true)}
        onBlur={close}
        onPointerDown={close}
      >
        {children}
      </span>
      {visible && !disabled && label
        ? createPortal(
            <div
              id={id}
              className="raven-tooltip"
              data-placement={placement}
              role="tooltip"
              style={position || { left: -9999, top: -9999 }}
            >
              {label}
              <span className="raven-tooltip__arrow" aria-hidden="true" />
            </div>,
            document.body
          )
        : null}
    </>
  )
}
