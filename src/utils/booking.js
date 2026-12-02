const DAY_MS = 24 * 60 * 60 * 1000

export function parseDate(value) {
  if (!value) return null
  const date =
    value instanceof Date ? new Date(value) : new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

export function toISODate(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return local.toISOString().split("T")[0]
}

export function todayISO() {
  return toISODate(new Date())
}

export function addDays(value, days) {
  const date = parseDate(value) ?? new Date()
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

export function nightsBetween(checkIn, checkOut) {
  const start = parseDate(checkIn)
  const end = parseDate(checkOut)
  if (!start || !end || end <= start) return 1
  return Math.max(1, Math.round((end - start) / DAY_MS))
}

export function formatDate(value) {
  const date = parseDate(value)
  if (!date) return ""
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`
}

export function buildSearchParams({ destination, checkIn, checkOut, guests }) {
  const params = new URLSearchParams()
  if (destination?.trim()) params.set("destination", destination.trim())
  if (checkIn) params.set("checkIn", checkIn)
  if (checkOut) params.set("checkOut", checkOut)
  if (guests) params.set("guests", String(guests))
  return params
}
