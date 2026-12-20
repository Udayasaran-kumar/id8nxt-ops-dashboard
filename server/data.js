export function cleanData(input) {
  const rows = [], issues = [], seen = new Set()
  for (const original of input) {
    const key = JSON.stringify(original, Object.keys(original).sort())
    const label = original.date + ' · ' + original.service
    if (seen.has(key)) {
      issues.push(label + ' — removed exact duplicate')
      continue
    }
    seen.add(key)
    const row = { ...original }
    if (row.date === '2026-10-19' && row.service === 'Payments-API') {
      row.service = 'web-gateway'
      issues.push(label + ' — reassigned to web-gateway')
    }
    if (row.p95_ms == null) {
      row.p95_ms = null
      issues.push(label + ' — p95 has no data, excluded from averages')
    }
    if (row.cost_usd < 0) {
      issues.push(label + ' — excluded ' + row.cost_usd + ' USD from totals')
      row.cost_usd = null
    }
    rows.push(row)
  }
  if (rows.some((r,i) => i && r.date < rows[i-1].date)) {
    issues.push('Out-of-order dates — sorted all records by date')
  }
  rows.sort((a,b) => a.date.localeCompare(b.date))
  return { rows, issues }
}

export function filterRows(rows, { service, from, to, q = '' }) {
  const term = String(q).trim().toLowerCase()
  return rows.filter(r => (!service || r.service === service)
    && (!from || r.date >= from) && (!to || r.date <= to)
    && [r.service, r.region].some(s => s.toLowerCase().includes(term)))
}

function metrics(rows) {
  const sum = fn => rows.reduce((total,r) => total + fn(r), 0)
  const requests = sum(r => r.requests)
  const errors = sum(r => r.errors)
  const valid = rows.filter(r => r.p95_ms != null)
  return {
    requests, errors,
    errorRate: requests ? 100 * errors / requests : null,
    avgP95: valid.length ? sum(r => r.p95_ms ?? 0) / valid.length : null,
    cost: rows.some(r => r.cost_usd != null)
      ? sum(r => Math.round((r.cost_usd ?? 0) * 100)) / 100 : null
  }
}

export function summarize(rows) {
  const end = rows.at(-1)?.date
  const daysAgo = n => new Date(Date.parse(end) - n * 86400000).toISOString().slice(0,10)
  const services = Object.entries(Object.groupBy(rows, r => r.service)).map(([service, group]) => {
    const recent = group.filter(r => r.date >= daysAgo(6))
    const previous = group.filter(r => r.date >= daysAgo(13) && r.date < daysAgo(6))
    const a = metrics(previous), b = metrics(recent)
    const complete = predicate => [previous,recent].every(week =>
      new Set(week.filter(predicate).map(r => r.date)).size === 7)
    const errorChange = complete(r => r.requests > 0)
      ? b.errorRate - a.errorRate : null
    const p95Change = complete(r => r.p95_ms != null) && a.avgP95 > 0
      ? 100 * (b.avgP95 - a.avgP95) / a.avgP95 : null
    const worse = errorChange >= 0.2 - 1e-12 || p95Change >= 20
    return { service, ...metrics(group), errorChange, p95Change, worse }
  })
  const worst = services.filter(s => s.errorChange > 0)
    .sort((a,b) => b.errorChange - a.errorChange)[0] ?? null
  return { ...metrics(rows), services, worst, end, start: rows[0]?.date,
    comparisonStart: end && daysAgo(13), recentStart: end && daysAgo(6) }
}
