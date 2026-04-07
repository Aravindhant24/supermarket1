const apiBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export async function fetchProducts() {
  const response = await fetch(`${apiBaseUrl}/products`)

  if (!response.ok) {
    throw new Error(`Failed to fetch products: ${response.status}`)
  }

  return response.json()
}

export async function createProduct(payload) {
  const response = await fetch(`${apiBaseUrl}/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || `Failed to create product: ${response.status}`)
  }

  return data
}

export async function updateProduct(productId, payload) {
  const response = await fetch(`${apiBaseUrl}/products/${productId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || `Failed to update product: ${response.status}`)
  }

  return data
}

export async function signupUser(payload) {
  const response = await fetch(`${apiBaseUrl}/auth/signup`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || `Failed to sign up: ${response.status}`)
  }

  return data
}

export async function loginUser(payload) {
  const response = await fetch(`${apiBaseUrl}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || `Failed to login: ${response.status}`)
  }

  return data
}

export async function placeOrder(payload) {
  const response = await fetch(`${apiBaseUrl}/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || `Failed to place order: ${response.status}`)
  }

  return data
}

export async function fetchSalesAnalytics(range = '30') {
  const searchParams = new URLSearchParams()

  if (range && range !== 'all') {
    searchParams.set('range', range)
  }

  const queryString = searchParams.toString()
  const response = await fetch(`${apiBaseUrl}/analytics/sales-summary${queryString ? `?${queryString}` : ''}`)

  if (!response.ok) {
    throw new Error(`Failed to fetch analytics: ${response.status}`)
  }

  return response.json()
}

export { apiBaseUrl }
