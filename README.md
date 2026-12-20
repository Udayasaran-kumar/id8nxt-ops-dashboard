# ID8NXT service health

Use Node.js 22.12+ (tested on Node 24). From the project directory run

```sh
npm install && npm start
```

Open http://127.0.0.1:3000. Stop with Ctrl+C. Run `npm test` for Vitest and `npm run build` to check the client build. This is a local development server.

## Walkthrough

1. Express loads the JSON once at startup. Restart after changing the file. The pure `cleanData(input)` in server/data.js copies records and returns `{ rows, issues }`. The original stays intact, so each correction is reproducible.
2. Both routes filter the same sorted data. Try `GET /api/usage?service=web-gateway&from=2026-10-19&to=2026-10-19&q=south` for a cleaned row. Service is exact, ISO dates are inclusive and q searches service or region ignoring case. All filters are optional and combined with AND.
3. `GET /api/summary` accepts the same filters. It returns overall metrics, services with totals and changes, the largest positive error-rate change (worst), window dates, and unfiltered issues and service options. Cost is added in integer cents. A group with no valid cost returns null.
4. Express serves Vite on the same port. React requests a summary when filters change and cancels stale requests. Cards and table share that response. Null metrics show “no data”. The issue list covers the whole file so filtering cannot hide corrections.

## Six issues in October 2026

- Oct 5 media-resize and Oct 15 auth-api each lack p95. Keep null and omit those observations from the latency mean. Keep their other metrics.
- Oct 9 search cost was −$130.28. Flag it and set only that field to null. Reported cost covers known valid amounts only.
- Oct 12 payments-api appeared twice with identical fields. Keep one copy. Compare all fields before applying corrections.
- Oct 19 Payments-API had 588,035 requests, 46 ms p95 and $147.03 cost. These match the missing web-gateway record's usual profile. A separate payments-api row exists. Apply the confirmed correction only to this spelling and date and record it.
- Oct 25 ledger followed Oct 26 rows. Sort ascending by ISO date before choosing windows.

The 241 input records become 240 rows across eight services. For the full file expect 168,255 errors in 44,817,354 requests (0.375%) and $16,860.28 in valid cost.

## Why search is red

Totals cover the selected range. Trends end on the latest matching date, so historical data works without using today's clock. For this file compare Oct 24–30 with Oct 17–23. Each window includes the same weekdays. Weekend traffic roughly halves, so raw errors can fall even while reliability worsens.

A service turns red when either condition holds.

- **Error rate** equals 100 × total errors / total requests per window. Subtract the previous rate from the recent rate. Flag an increase of at least 0.20 percentage points (for example 1.00% to 1.20%). This weights requests equally and avoids large relative swings near zero.
- **Latency** uses the arithmetic mean of daily p95 values, which cannot recover the pooled percentile. Flag a relative increase of at least 20%, calculated as 100 × (recent mean − previous mean) / previous mean. A relative threshold accommodates services with different baseline speeds.

These are configurable-in-code heuristics, chosen to ignore small movements. Compare each metric independently only with seven valid days in each window and a positive denominator. An available metric can still trigger red. Otherwise missing comparisons show Incomplete. The worst card ranks positive error-rate changes independently of the red threshold.

Search alone crosses the thresholds at +1.85 percentage points and about +220% latency.

## With more time

I would calibrate the thresholds against each service's historical incidents and service-level objectives to reduce false alerts.
