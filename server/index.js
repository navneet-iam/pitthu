import express from 'express'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import rapier from '@dimforge/rapier3d-compat'
import { manage } from './rooms.js'

const dev = process.env.NODE_ENV !== 'production'
const port = Number(process.env.PORT || 3000)
const standalone = process.argv.includes('--backend')
const web = express()
web.disable('x-powered-by')
web.get('/health', (_req, res) => res.json({ ok: true }))
if (!standalone) {
  const { default: next } = await import('next')
  const app = next({ dev, port })
  await app.prepare()
  const handle = app.getRequestHandler()
  web.use((req, res) => handle(req, res))
}
await rapier.init()
const http = createServer(web)
const options = { maxHttpBufferSize: 4096, pingInterval: 5000, pingTimeout: 7000 }
if (standalone) {
  const origins = (process.env.FRONTEND_ORIGIN || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => new URL(value).origin)
  if (!origins.length) console.warn('Set FRONTEND_ORIGIN to enable browser connections.')
  options.cors = { origin: origins, methods: ['GET', 'POST'] }
  // CORS covers the polling transport. Check the WebSocket handshake too.
  options.allowRequest = (req, done) => done(null, origins.includes(req.headers.origin))
}
const io = new Server(http, options)
manage(io, rapier)
http.listen(port, '0.0.0.0', () =>
  console.log('Pitthu ' + (standalone ? 'backend ' : '') + 'ready on port ' + port),
)
