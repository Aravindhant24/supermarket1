import { randomBytes } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Router } from 'express'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { Product } from '../models/Product.js'
import { seedProducts } from '../data/seedProducts.js'

const router = Router()
const isMongoConnected = () => mongoose.connection.readyState === 1
const productsFilePath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data/products.json')

const readLocalProducts = async () => {
  try {
    const fileContent = await readFile(productsFilePath, 'utf8')
    const products = JSON.parse(fileContent)
    return Array.isArray(products) && products.length > 0 ? products : seedProducts
  } catch (error) {
    if (error.code === 'ENOENT') {
      return seedProducts
    }

    throw error
  }
}

const writeLocalProducts = async (products) => {
  await writeFile(productsFilePath, JSON.stringify(products, null, 2))
}

const sanitizeHighlights = (highlights) => {
  if (Array.isArray(highlights)) {
    return highlights.map((item) => String(item).trim()).filter(Boolean)
  }

  if (typeof highlights === 'string') {
    return highlights.split(',').map((item) => item.trim()).filter(Boolean)
  }

  return []
}

const calculateDiscount = (price, originalPrice) => {
  if (!originalPrice || originalPrice <= price) {
    return 0
  }

  return Math.round(((originalPrice - price) / originalPrice) * 100)
}

const buildProductPayload = (body, context = {}) => {
  const price = Number(body.price)
  const originalPrice = Number(body.originalPrice)
  const rating = Number(body.rating)
  const quantity = Number(body.inventory?.quantity ?? body.quantity)
  const highlights = sanitizeHighlights(body.highlights)
  const available = quantity > 0
  const stockStatus = body.inventory?.stockStatus?.trim() || body.stockStatus?.trim() || (available ? 'In stock' : 'Out of stock')

  const product = {
    id: context.id ?? Number(body.id),
    sku: body.sku?.trim(),
    name: body.name?.trim(),
    image: body.image?.trim(),
    category: body.category?.trim(),
    size: body.size?.trim(),
    price,
    originalPrice,
    discount: Number.isFinite(Number(body.discount)) ? Number(body.discount) : calculateDiscount(price, originalPrice),
    tone: body.tone?.trim(),
    rating,
    delivery: body.delivery?.trim(),
    description: body.description?.trim(),
    highlights,
    inventory: {
      available,
      stockStatus,
      quantity,
    },
  }

  if (
    !Number.isFinite(product.id) ||
    !product.sku ||
    !product.name ||
    !product.image ||
    !product.category ||
    !product.size ||
    !Number.isFinite(product.price) ||
    !Number.isFinite(product.originalPrice) ||
    !product.tone ||
    !Number.isFinite(product.rating) ||
    !product.delivery ||
    !product.description ||
    product.highlights.length === 0 ||
    !Number.isFinite(product.inventory.quantity)
  ) {
    return { error: 'Complete all product fields before saving.' }
  }

  return { product }
}

router.get('/', async (req, res, next) => {
  try {
    if (!isMongoConnected()) {
      const products = await readLocalProducts()
      return res.json({
        source: 'local-file',
        products,
      })
    }

    const products = await Product.find().sort({ id: 1 }).lean()

    if (products.length === 0) {
      return res.json({
        source: 'seed',
        products: seedProducts,
      })
    }

    return res.json({
      source: 'mongodb',
      products,
    })
  } catch (error) {
    return next(error)
  }
})

router.get('/:productId', async (req, res, next) => {
  try {
    const numericId = Number(req.params.productId)
    const product = Number.isNaN(numericId) || !isMongoConnected()
      ? null
      : await Product.findOne({ id: numericId }).lean()

    if (product) {
      return res.json(product)
    }

    const fallbackProducts = isMongoConnected() ? seedProducts : await readLocalProducts()
    const fallbackProduct = fallbackProducts.find((item) => item.id === numericId)

    if (!fallbackProduct) {
      return res.status(404).json({ message: 'Product not found' })
    }

    return res.json(fallbackProduct)
  } catch (error) {
    return next(error)
  }
})

router.post('/', async (req, res, next) => {
  try {
    if (isMongoConnected()) {
      const products = await Product.find().sort({ id: 1 }).lean()
      const nextId = (products.at(-1)?.id || 0) + 1
      const { product, error } = buildProductPayload(req.body, { id: nextId })

      if (error) {
        return res.status(400).json({ message: error })
      }

      const existingSku = await Product.findOne({ sku: product.sku }).lean()
      if (existingSku) {
        return res.status(409).json({ message: 'A product already exists with this SKU.' })
      }

      const createdProduct = await Product.create(product)

      return res.status(201).json({
        message: 'Product created successfully',
        source: 'mongodb',
        product: createdProduct.toObject(),
      })
    }

    const products = await readLocalProducts()
    const nextId = (products.at(-1)?.id || 0) + 1
    const { product, error } = buildProductPayload(req.body, { id: nextId })

    if (error) {
      return res.status(400).json({ message: error })
    }

    if (products.some((entry) => entry.sku === product.sku)) {
      return res.status(409).json({ message: 'A product already exists with this SKU.' })
    }

    const localProduct = {
      ...product,
      localId: randomBytes(8).toString('hex'),
      createdAt: new Date().toISOString(),
    }

    products.push(localProduct)
    await writeLocalProducts(products)

    return res.status(201).json({
      message: 'Product created successfully',
      source: 'local-file',
      product: localProduct,
    })
  } catch (error) {
    return next(error)
  }
})

router.put('/:productId', async (req, res, next) => {
  try {
    const numericId = Number(req.params.productId)

    if (Number.isNaN(numericId)) {
      return res.status(400).json({ message: 'Invalid product id.' })
    }

    if (isMongoConnected()) {
      const existingProduct = await Product.findOne({ id: numericId }).lean()

      if (!existingProduct) {
        return res.status(404).json({ message: 'Product not found.' })
      }

      const { product, error } = buildProductPayload(req.body, { id: numericId })

      if (error) {
        return res.status(400).json({ message: error })
      }

      const duplicateSku = await Product.findOne({ sku: product.sku, id: { $ne: numericId } }).lean()
      if (duplicateSku) {
        return res.status(409).json({ message: 'A product already exists with this SKU.' })
      }

      const updatedProduct = await Product.findOneAndUpdate({ id: numericId }, product, { new: true, runValidators: true }).lean()

      return res.json({
        message: 'Product updated successfully',
        source: 'mongodb',
        product: updatedProduct,
      })
    }

    const products = await readLocalProducts()
    const productIndex = products.findIndex((entry) => entry.id === numericId)

    if (productIndex === -1) {
      return res.status(404).json({ message: 'Product not found.' })
    }

    const { product, error } = buildProductPayload(req.body, { id: numericId })

    if (error) {
      return res.status(400).json({ message: error })
    }

    if (products.some((entry, index) => index !== productIndex && entry.sku === product.sku)) {
      return res.status(409).json({ message: 'A product already exists with this SKU.' })
    }

    const updatedProduct = {
      ...products[productIndex],
      ...product,
      updatedAt: new Date().toISOString(),
    }

    products[productIndex] = updatedProduct
    await writeLocalProducts(products)

    return res.json({
      message: 'Product updated successfully',
      source: 'local-file',
      product: updatedProduct,
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/seed', async (req, res, next) => {
  try {
    if (!isMongoConnected()) {
      return res.status(503).json({
        message: 'MongoDB is not connected. Add MONGODB_URI before seeding.',
      })
    }

    const existingCount = await Product.countDocuments()

    if (existingCount > 0) {
      return res.status(409).json({
        message: 'Products already exist in MongoDB',
        count: existingCount,
      })
    }

    const createdProducts = await Product.insertMany(seedProducts)

    return res.status(201).json({
      message: 'Seeded products into MongoDB',
      count: createdProducts.length,
    })
  } catch (error) {
    return next(error)
  }
})

export default router
