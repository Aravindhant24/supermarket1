import { randomBytes } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Router } from 'express'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { Order } from '../models/Order.js'

const router = Router()
const isMongoConnected = () => mongoose.connection.readyState === 1
const ordersFilePath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data/orders.json')

const readLocalOrders = async () => {
  try {
    const fileContent = await readFile(ordersFilePath, 'utf8')
    const orders = JSON.parse(fileContent)
    return Array.isArray(orders) ? orders : []
  } catch (error) {
    if (error.code === 'ENOENT') {
      return []
    }

    throw error
  }
}

const writeLocalOrders = async (orders) => {
  await writeFile(ordersFilePath, JSON.stringify(orders, null, 2))
}

router.post('/', async (req, res, next) => {
  try {
    const { customer, address, paymentMethod, items, subtotal, deliveryFee, total } = req.body

    if (!customer?.name || !customer?.email || !customer?.mobile) {
      return res.status(400).json({ message: 'Customer details are required.' })
    }

    if (!address?.fullName || !address?.mobile || !address?.street || !address?.city || !address?.pincode) {
      return res.status(400).json({ message: 'Delivery address is required.' })
    }

    if (!paymentMethod) {
      return res.status(400).json({ message: 'Select a payment method.' })
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Add products to place an order.' })
    }

    const orderPayload = {
      customer,
      address,
      paymentMethod,
      items,
      subtotal,
      deliveryFee,
      total,
      status: 'Placed',
      source: 'web',
    }

    if (isMongoConnected()) {
      const order = await Order.create(orderPayload)
      return res.status(201).json({
        message: 'Order placed successfully',
        source: 'mongodb',
        order: {
          id: order._id,
          status: order.status,
          total: order.total,
          paymentMethod: order.paymentMethod,
        },
      })
    }

    const orders = await readLocalOrders()
    const localOrder = {
      id: randomBytes(12).toString('hex'),
      ...orderPayload,
      createdAt: new Date().toISOString(),
    }

    orders.push(localOrder)
    await writeLocalOrders(orders)

    return res.status(201).json({
      message: 'Order placed successfully',
      source: 'local-file',
      order: {
        id: localOrder.id,
        status: localOrder.status,
        total: localOrder.total,
        paymentMethod: localOrder.paymentMethod,
      },
    })
  } catch (error) {
    return next(error)
  }
})

export default router
