import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

const money = n => n == null ? 'no data' : n.toLocaleString('en-US',{style:'currency',currency:'USD'})
const fmt = (n, unit, digits=2, signed=false) => n == null ? 'no data' :
  (signed && n > 0 ? '+' : '') + n.toFixed(digits) + unit
const defaults = {service:'', from:'', to:'', q:''}

function Dashboard() {
  const [filters,setFilters] = useState(defaults)
  const [data,setData] = useState(null)
  const [error,setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    setError(false)
    fetch('/api/summary?' + new URLSearchParams(filters), {signal:controller.signal})
      .then(r => { if (!r.ok) throw Error(); return r.json() })
      .then(setData).catch(e => { if(e.name !== 'AbortError') setError(true) })
    return () => controller.abort()
  },[filters])
  const bind = key => ({value:filters[key], onChange:e => setFilters({...filters,[key]:e.target.value})})
  if(error) return <main role="alert">Could not load usage. <button onClick={()=>location.reload()}>Retry</button></main>
  if(!data) return <main>Loading usage…</main>
  const {services, worst, issues} = data
  const comparable = services.some(s => s.errorChange != null)
  return <main>
    <header><b>▥ &nbsp; ID8NXT</b> &nbsp; / &nbsp; Operations</header>
    <h1>Service health</h1>
    <section className="cards" aria-live="polite">
      <article>Overall error rate<strong>{fmt(data.errorRate,'% ',3)}</strong>{data.errors.toLocaleString()} errors across {data.requests.toLocaleString()} requests</article>
      <article>Largest error rate increase<strong>{worst ? fmt(worst.errorChange,' pp',2,true) : comparable ? 'None' : 'no data'}</strong>{worst?.service ?? (comparable ? 'No increases' : 'Two complete weeks required')}</article>
      <article>Total cost<strong>{money(data.cost)}</strong>USD · Valid costs only</article>
    </section>
    <div className="filters">
      <label>Service<select {...bind('service')}><option value="">All services</option>{data.options.map(s=><option key={s}>{s}</option>)}</select></label>
      <label>From<input type="date" {...bind('from')}/></label>
      <label>To<input type="date" {...bind('to')}/></label>
      <label>Search<input type="search" placeholder="Service or region" {...bind('q')}/></label>
      <button onClick={()=>setFilters(defaults)}>Reset</button>
    </div>
    <section>
      <h2>Service breakdown</h2>
      {services.length ? <>
      <p>Totals and averages for {data.start} – {data.end}. {data.start <= data.comparisonStart ?
        'Changes compare the week starting '+data.recentStart+' with the week starting '+data.comparisonStart+'.' : 'Select at least 14 days to compare weeks.'}</p>
      <div className="scroll"><table><thead><tr>{['Service','Requests','Errors','Error rate','Avg p95','Cost','Rate Δ (pp)','p95 Δ','Trend'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{services.map(s=><tr key={s.service} className={s.worse?'alert':''}>
        <th scope="row">{s.service}</th><td>{s.requests.toLocaleString()}</td><td>{s.errors.toLocaleString()}</td>
        <td>{fmt(s.errorRate,'% ',3)}</td><td>{fmt(s.avgP95,' ms',1)}</td><td>{money(s.cost)}</td>
        <td>{fmt(s.errorChange,'',3,true)}</td><td>{fmt(s.p95Change,'%',1,true)}</td>
        <td>{s.worse?'↑ Worse':s.errorChange == null || s.p95Change == null?'Incomplete':'OK'}</td>
      </tr>)}</tbody></table></div>
      <p>Red indicates an error rate increase of at least 0.20 percentage points (pp) or a p95 increase of at least 20%.</p>
      </> : <p>{filters.to && filters.from > filters.to ? 'From must be on or before To.' : 'No matching records.'}</p>}
    </section>
    <section><h2>Data issues found ({issues.length})</h2><p>Across the full source file</p>
      <ul>{issues.map(item=><li key={item}>{item}</li>)}</ul></section>
  </main>
}
createRoot(document.getElementById('root')).render(<Dashboard/>)
