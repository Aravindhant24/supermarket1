import mongoose from 'mongoose'

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: Number, required: true },
    name: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const orderSchema = new mongoose.Schema(
  {
    customer: {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      mobile: { type: String, required: true, trim: true },
    },
    address: {
      fullName: { type: String, required: true, trim: true },
      mobile: { type: String, required: true, trim: true },
      street: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      pincode: { type: String, required: true, trim: true },
    },
    paymentMethod: { type: String, required: true, trim: true },
    items: { type: [orderItemSchema], required: true, validate: [(items) => items.length > 0, 'At least one item is required'] },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    status: { type: String, required: true, default: 'Placed' },
    source: { type: String, required: true, default: 'web' },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

export const Order = mongoose.models.Order ?? mongoose.model('Order', orderSchema)
