import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import companiesRouter from './routes/companies'
import productsRouter from './routes/products'
import usersRouter from './routes/users'
import ordersRouter from './routes/orders'
import quotesRouter from './routes/quotes'
import customersRouter from './routes/customers'
import categoriesRouter from './routes/categories'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 4000

app.use(cors())
app.use(express.json())

app.use('/api/companies', companiesRouter)
app.use('/api/products', productsRouter)
app.use('/api/users', usersRouter)
app.use('/api/orders', ordersRouter)
app.use('/api/quotes', quotesRouter)
app.use('/api/customers', customersRouter)
app.use('/api/categories', categoriesRouter)

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'minenegocio-server' })
})

app.listen(PORT, () => {
  console.log(`MiNegocio server running on port ${PORT}`)
})

export default app