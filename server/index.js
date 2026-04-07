import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import mongoose from 'mongoose'
import authRouter from './routes/auth.js'
import analyticsRouter from './routes/analytics.js'
import ordersRouter from './routes/orders.js'
import productsRouter from './routes/products.js'

dotenv.config()

const app = express()
const port = Number(process.env.PORT) || 5000
const mongoUri = process.env.MONGODB_URI

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
  }),
)
app.use(express.json())

let dbState = 'disconnected'
let dbMessage = 'MongoDB URI not configured'

if (mongoUri) {
  mongoose
    .connect(mongoUri)
    .then(() => {
      dbState = 'connected'
      dbMessage = 'MongoDB connected'
      console.log('MongoDB connected')
    })
    .catch((error) => {
      dbState = 'error'
      dbMessage = error.message
      console.error('MongoDB connection error:', error.message)
    })
} else {
  console.warn('MONGODB_URI not found. API will serve seed data until MongoDB is configured.')
}

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    database: dbState,
    message: dbMessage,
  })
})

app.use('/api/products', productsRouter)
app.use('/api/auth', authRouter)
app.use('/api/orders', ordersRouter)
app.use('/api/analytics', analyticsRouter)

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' })
})

app.use((error, req, res, next) => {
  console.error(error)
  res.status(500).json({
    message: 'Internal server error',
    detail: error.message,
  })
})

app.listen(port, () => {
  console.log(`SuperBasket API running on http://localhost:${port}`)
})
