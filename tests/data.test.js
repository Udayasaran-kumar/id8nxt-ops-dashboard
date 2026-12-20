import { test, expect } from 'vitest'
import input from '../service-usage.json'
import { cleanData, summarize, filterRows } from '../server/data.js'

const { rows, issues } = cleanData(input)
const select = (service, date) => filterRows(rows,{service,from:date,to:date})

test('repairs only the Oct 19 alias and preserves the real payments row', () => {
  expect(select('web-gateway','2026-10-19')).toMatchObject([{requests:588035,p95_ms:46,cost_usd:147.03}])
  expect(select('payments-api','2026-10-19')).toHaveLength(1)
  expect(issues.some(i=>i.includes('reassigned to web-gateway'))).toBe(true)
  expect(input.some(r=>r.service==='Payments-API')).toBe(true)
})

test('drops the exact Oct 12 payments duplicate only', () => {
  expect(rows).toHaveLength(240)
  expect(select('payments-api','2026-10-12')).toHaveLength(1)
  expect(cleanData([rows[0],{...rows[0],errors:0}]).rows).toHaveLength(2)
})

test('missing p95 stays null and contributes nothing to the mean', () => {
  const missing = select('media-resize','2026-10-05')
  expect(missing[0].p95_ms).toBeNull()
  expect(summarize(missing).avgP95).toBeNull()
  expect(summarize([rows[0],...missing]).avgP95).toBe(rows[0].p95_ms)
})

test('flags the negative search cost without estimating a replacement', () => {
  const invalid = select('search','2026-10-09')
  expect(invalid[0].cost_usd).toBeNull()
  expect(issues.some(i=>i.includes('-130.28'))).toBe(true)
  expect(summarize([rows[0],...invalid]).cost).toBe(rows[0].cost_usd)
})

test('orders dates including the late Oct 25 ledger row', () => {
  const dates = rows.map(r=>r.date)
  expect(dates).toEqual([...dates].sort())
})

function fortnight(change) {
  return Array.from({length:14},(_,i)=>({
    ...rows[0], date:'2026-10-'+(10+i), requests:1000,errors:10,p95_ms:100,
    ...(i>=7 ? change : {})
  }))
}

test('lower traffic can hide a higher error rate, including at the threshold', () => {
  const data = fortnight({requests:500,errors:6})
  const result = summarize(data)
  expect(result.errorRate).toBeCloseTo(100*16/1500)
  expect(result.services[0].worse).toBe(true)
  expect(summarize(fortnight({requests:500,errors:5})).services[0].worse).toBe(false)
})

test('latency alone can trigger the flag at 20%', () => {
  expect(summarize(fortnight({p95_ms:120})).services[0].worse).toBe(true)
  expect(summarize(fortnight({p95_ms:119})).services[0].worse).toBe(false)
})

test('short ranges do not invent a trend', () => {
  expect(summarize(rows.slice(0,1)).services[0]).toMatchObject({errorChange:null,p95Change:null,worse:false})
})
