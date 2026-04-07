import mongoose from 'mongoose'

const inventorySchema = new mongoose.Schema(
  {
    available: { type: Boolean, default: true },
    stockStatus: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const productSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true, unique: true, index: true },
    sku: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    image: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    size: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, required: true, min: 0 },
    tone: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 0, max: 5 },
    delivery: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    highlights: [{ type: String, required: true, trim: true }],
    inventory: { type: inventorySchema, required: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

export const Product = mongoose.models.Product ?? mongoose.model('Product', productSchema)
