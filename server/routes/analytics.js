import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { Router } from 'express'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'

const router = Router()
const isMongoConnected = () => mongoose.connection.readyState === 1
const baseDir = path.dirname(fileURLToPath(import.meta.url))
const ordersFilePath = path.resolve(baseDir, '../data/orders.json')
const productsFilePath = path.resolve(baseDir, '../data/products.json')

const readJsonArray = async (filePath) => {
  try {
    const fileContent = await readFile(filePath, 'utf8')
    const items = JSON.parse(fileContent)
    return Array.isArray(items) ? items : []
  } catch (error) {
    if (error.code === 'ENOENT') {
      return []
    }

    throw error
  }
}

const readLocalOrders = async () => readJsonArray(ordersFilePath)
const readLocalProducts = async () => readJsonArray(productsFilePath)

const normalizeRangeDays = (rangeParam) => {
  if (!rangeParam || rangeParam === 'all') {
    return null
  }

  const parsedRange = Number(rangeParam)
  return Number.isFinite(parsedRange) && parsedRange > 0 ? parsedRange : 30
}

const formatDayKey = (dateValue) => new Date(dateValue).toISOString().slice(0, 10)

const getPeriodBounds = (orders, rangeDays) => {
  const timestamps = orders
    .map((order) => new Date(order.createdAt || order.updatedAt || 0).getTime())
    .filter((timestamp) => Number.isFinite(timestamp) && timestamp > 0)

  const latestTimestamp = timestamps.length > 0 ? Math.max(...timestamps) : Date.now()
  const endDate = new Date(latestTimestamp)

  if (!rangeDays) {
    return {
      endDate,
      startDate: null,
      label: 'All time',
    }
  }

  const startDate = new Date(endDate)
  startDate.setDate(startDate.getDate() - (rangeDays - 1))

  return {
    startDate,
    endDate,
    label: `Last ${rangeDays} days`,
  }
}

const filterOrdersByRange = (orders, startDate, endDate) => {
  const startTimestamp = startDate ? startDate.getTime() : null
  const endTimestamp = endDate.getTime()

  return orders.filter((order) => {
    const timestamp = new Date(order.createdAt || order.updatedAt || 0).getTime()

    if (!Number.isFinite(timestamp) || timestamp <= 0) {
      return !startTimestamp
    }

    if (startTimestamp && timestamp < startTimestamp) {
      return false
    }

    return timestamp <= endTimestamp
  })
}

const buildPeriodComparison = (orders, periodStartDate, periodEndDate) => {
  const currentRevenue = orders.reduce((sum, order) => sum + (order.total || 0), 0)
  const currentOrders = orders.length
  const currentItems = orders.reduce(
    (sum, order) => sum + (order.items || []).reduce((itemSum, item) => itemSum + (item.quantity || 0), 0),
    0,
  )

  const daySpan = periodStartDate
    ? Math.max(1, Math.ceil((periodEndDate.getTime() - periodStartDate.getTime()) / (24 * 60 * 60 * 1000)) + 1)
    : 30

  const previousEndDate = new Date(periodStartDate ?? periodEndDate)
  previousEndDate.setDate(previousEndDate.getDate() - 1)

  const previousStartDate = new Date(previousEndDate)
  previousStartDate.setDate(previousStartDate.getDate() - (daySpan - 1))

  return {
    currentRevenue,
    currentOrders,
    currentItems,
    previousStartDate,
    previousEndDate,
  }
}

const percentageDelta = (currentValue, previousValue) => {
  if (previousValue === 0) {
    return currentValue > 0 ? 100 : 0
  }

  return Math.round(((currentValue - previousValue) / previousValue) * 100)
}

const buildAnalytics = (orders, products, rangeDays) => {
  const productLookup = new Map(products.map((product) => [product.id, product]))
  const { startDate, endDate, label } = getPeriodBounds(orders, rangeDays)
  const filteredOrders = filterOrdersByRange(orders, startDate, endDate)
  const comparisonPeriod = buildPeriodComparison(filteredOrders, startDate, endDate)
  const previousOrders = filterOrdersByRange(orders, comparisonPeriod.previousStartDate, comparisonPeriod.previousEndDate)

  const totalRevenue = filteredOrders.reduce((sum, order) => sum + (order.total || 0), 0)
  const totalOrders = filteredOrders.length
  const totalItemsSold = filteredOrders.reduce(
    (sum, order) => sum + (order.items || []).reduce((itemSum, item) => itemSum + (item.quantity || 0), 0),
    0,
  )
  const averageOrderValue = totalOrders === 0 ? 0 : Math.round(totalRevenue / totalOrders)
  const averageItemsPerOrder = totalOrders === 0 ? 0 : Number((totalItemsSold / totalOrders).toFixed(1))

  const paymentBreakdownMap = new Map()
  const productSalesMap = new Map()
  const categorySalesMap = new Map()
  const customerMap = new Map()
  const cityMap = new Map()
  const statusMap = new Map()
  const dailyRevenueMap = new Map()

  for (const order of filteredOrders) {
    const paymentMethod = order.paymentMethod || 'Unknown'
    const status = order.status || 'Placed'
    const customerEmail = order.customer?.email || `guest-${order.id || order._id}`
    const customerName = order.customer?.name || order.address?.fullName || 'Customer'
    const city = order.address?.city?.trim() || 'Unknown'
    const orderDay = formatDayKey(order.createdAt || order.updatedAt || endDate)
    const itemCount = (order.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0)

    paymentBreakdownMap.set(paymentMethod, (paymentBreakdownMap.get(paymentMethod) || 0) + 1)
    statusMap.set(status, (statusMap.get(status) || 0) + 1)
    cityMap.set(city, (cityMap.get(city) || 0) + 1)
    dailyRevenueMap.set(orderDay, (dailyRevenueMap.get(orderDay) || 0) + (order.total || 0))

    const existingCustomer = customerMap.get(customerEmail) || {
      email: customerEmail,
      name: customerName,
      orders: 0,
      revenue: 0,
      items: 0,
      lastOrderAt: order.createdAt || order.updatedAt,
    }

    existingCustomer.orders += 1
    existingCustomer.revenue += order.total || 0
    existingCustomer.items += itemCount
    existingCustomer.lastOrderAt = order.createdAt || order.updatedAt || existingCustomer.lastOrderAt
    customerMap.set(customerEmail, existingCustomer)

    for (const item of order.items || []) {
      const product = productLookup.get(item.productId)
      const category = product?.category || 'Uncategorized'
      const existingProduct = productSalesMap.get(item.productId) || {
        productId: item.productId,
        name: item.name,
        category,
        unitsSold: 0,
        revenue: 0,
        stockQuantity: product?.inventory?.quantity ?? 0,
      }

      existingProduct.unitsSold += item.quantity || 0
      existingProduct.revenue += item.lineTotal || 0
      existingProduct.stockQuantity = product?.inventory?.quantity ?? existingProduct.stockQuantity
      productSalesMap.set(item.productId, existingProduct)

      const existingCategory = categorySalesMap.get(category) || {
        category,
        unitsSold: 0,
        revenue: 0,
        orders: 0,
      }

      existingCategory.unitsSold += item.quantity || 0
      existingCategory.revenue += item.lineTotal || 0
      existingCategory.orders += 1
      categorySalesMap.set(category, existingCategory)
    }
  }

  const paymentBreakdown = [...paymentBreakdownMap.entries()]
    .map(([method, count]) => ({ method, count }))
    .sort((left, right) => right.count - left.count)

  const topProducts = [...productSalesMap.values()]
    .sort((left, right) => right.unitsSold - left.unitsSold || right.revenue - left.revenue)
    .slice(0, 5)

  const topCategories = [...categorySalesMap.values()]
    .sort((left, right) => right.revenue - left.revenue)
    .slice(0, 5)

  const customers = [...customerMap.values()].sort((left, right) => right.orders - left.orders || right.revenue - left.revenue)
  const repeatCustomers = customers.filter((customer) => customer.orders > 1)
  const newCustomers = customers.filter((customer) => customer.orders === 1)
  const topCities = [...cityMap.entries()]
    .map(([city, ordersCount]) => ({ city, orders: ordersCount }))
    .sort((left, right) => right.orders - left.orders)
    .slice(0, 5)

  const revenueSeries = [...dailyRevenueMap.entries()]
    .map(([date, revenue]) => ({ date, revenue }))
    .sort((left, right) => left.date.localeCompare(right.date))

  const orderStatus = [...statusMap.entries()]
    .map(([status, count]) => ({ status, count }))
    .sort((left, right) => right.count - left.count)

  const previousRevenue = previousOrders.reduce((sum, order) => sum + (order.total || 0), 0)
  const previousOrdersCount = previousOrders.length
  const previousItems = previousOrders.reduce(
    (sum, order) => sum + (order.items || []).reduce((itemSum, item) => itemSum + (item.quantity || 0), 0),
    0,
  )

  const lowStockDemand = products
    .map((product) => {
      const sales = productSalesMap.get(product.id)
      const unitsSold = sales?.unitsSold || 0
      const stockQuantity = product.inventory?.quantity ?? 0
      const demandLevel = unitsSold >= 5 ? 'High demand' : unitsSold >= 2 ? 'Steady demand' : 'Watch list'

      return {
        productId: product.id,
        name: product.name,
        category: product.category,
        stockQuantity,
        unitsSold,
        demandLevel,
      }
    })
    .filter((product) => product.stockQuantity <= 20 || product.unitsSold >= 3)
    .sort((left, right) => left.stockQuantity - right.stockQuantity || right.unitsSold - left.unitsSold)
    .slice(0, 6)

  const recentOrders = [...filteredOrders]
    .sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0))
    .slice(0, 6)
    .map((order) => ({
      id: order.id || order._id,
      customerName: order.customer?.name || order.address?.fullName || 'Customer',
      total: order.total || 0,
      paymentMethod: order.paymentMethod || 'Unknown',
      createdAt: order.createdAt,
      status: order.status || 'Placed',
      city: order.address?.city || 'Unknown',
      itemCount: (order.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0),
    }))

  return {
    filters: {
      rangeDays: rangeDays ?? 'all',
      label,
    },
    totals: {
      revenue: totalRevenue,
      orders: totalOrders,
      averageOrderValue,
      totalItemsSold,
      averageItemsPerOrder,
    },
    revenueSeries,
    paymentBreakdown,
    topCategories,
    topProducts,
    customerInsights: {
      uniqueCustomers: customers.length,
      repeatCustomers: repeatCustomers.length,
      newCustomers: newCustomers.length,
      repeatRate: customers.length === 0 ? 0 : Math.round((repeatCustomers.length / customers.length) * 100),
      topCities,
    },
    orderStatus,
    lowStockDemand,
    salesComparison: {
      revenueChange: percentageDelta(totalRevenue, previousRevenue),
      orderChange: percentageDelta(totalOrders, previousOrdersCount),
      itemChange: percentageDelta(totalItemsSold, previousItems),
      previousRevenue,
      previousOrders: previousOrdersCount,
      previousItems,
      label: rangeDays ? `vs previous ${rangeDays} days` : 'vs previous 30 days',
    },
    recentOrders,
  }
}

router.get('/sales-summary', async (req, res, next) => {
  try {
    const rangeDays = normalizeRangeDays(req.query.range)
    const [orders, products] = isMongoConnected()
      ? await Promise.all([
        Order.find().lean(),
        Product.find().lean(),
      ])
      : await Promise.all([
        readLocalOrders(),
        readLocalProducts(),
      ])

    return res.json({
      source: isMongoConnected() ? 'mongodb' : 'local-file',
      ...buildAnalytics(orders, products, rangeDays),
    })
  } catch (error) {
    return next(error)
  }
})

export default router
