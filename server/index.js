import express from 'express'
import { createServer } from 'vite'
import input from '../service-usage.json' with { type: 'json' }
import { cleanData, filterRows, summarize } from './data.js'

const app = express()
const { rows, issues } = cleanData(input)
const options = [...new Set(rows.map(r => r.service))].sort()
app.get('/api/usage', (req,res) => res.json(filterRows(rows, req.query)))
app.get('/api/summary', (req,res) => res.json({
  ...summarize(filterRows(rows, req.query)), issues, options
}))

const server = app.listen(3000, '127.0.0.1', () => console.log('http://127.0.0.1:3000'))
const vite = await createServer({ server: { middlewareMode: true, hmr: { server } } })
app.use(vite.middlewares)
