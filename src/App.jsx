import { useEffect, useMemo, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import heroImg from './assets/hero.png'
import {
  bannerSlides,
  categories,
  categoryCards,
  curatedCollections,
  deals,
  getCategoryImage,
  products as fallbackProducts,
  quickStats,
  trustPoints,
} from './data/storeData'
import { createProduct, fetchProducts, fetchSalesAnalytics, loginUser, placeOrder, signupUser, updateProduct } from './lib/api'
import './App.css'

function SearchIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.8" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="m16 16 4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
}

function CartIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 6h2.2l1.8 8.2a1.8 1.8 0 0 0 1.76 1.4h7.44a1.8 1.8 0 0 0 1.76-1.38l1.04-5.24H8.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><circle cx="10" cy="18.6" r="1.1" fill="currentColor" /><circle cx="17.5" cy="18.6" r="1.1" fill="currentColor" /></svg>
}

function ArrowIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

function StarIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.8 2.52 5.1 5.63.82-4.08 3.98.96 5.6L12 16.64l-5.03 2.66.96-5.6L3.85 9.72l5.63-.82L12 3.8Z" fill="currentColor" /></svg>
}

function DeliveryIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5h10v6h-10Zm10 2.2h3.2l2.3 2.6v1.2h-5.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><circle cx="8" cy="17.7" r="1.2" fill="currentColor" /><circle cx="17" cy="17.7" r="1.2" fill="currentColor" /></svg>
}

function MinusIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
}

function PlusIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
}

function CloseIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
}

function CheckIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.2 4.2L19 6.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

const sessionStorageKey = 'superbasket-session'
const toneOptions = ['gold', 'sunrise', 'meadow', 'ocean', 'mint', 'blush', 'berry', 'cream', 'toast', 'banana', 'tomato', 'cola', 'chips']
const stockStatusOptions = ['In stock', 'Low stock', 'Picked today', 'Tomorrow morning', 'Out of stock']
const analyticsRanges = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: 'all', label: 'All time' },
]

const formatCurrency = (value) => `Rs.${Number(value || 0).toLocaleString('en-IN')}`
const formatPercent = (value) => `${value > 0 ? '+' : ''}${value}%`
const formatShortDate = (value) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

const createEmptyProductForm = () => ({
  id: null,
  sku: '',
  name: '',
  image: '',
  category: categories[1],
  size: '',
  price: '',
  originalPrice: '',
  tone: toneOptions[0],
  rating: '4.5',
  delivery: 'Today, 30 min slot',
  description: '',
  highlights: '',
  quantity: '10',
  stockStatus: 'In stock',
})

function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('Grocery')
  const [catalogProducts, setCatalogProducts] = useState(fallbackProducts)
  const [selectedProductId, setSelectedProductId] = useState(fallbackProducts[0].id)
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [activeSlide, setActiveSlide] = useState(0)
  const [cartPulse, setCartPulse] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [currentUser, setCurrentUser] = useState(null)
  const [cartItems, setCartItems] = useState([
    { productId: 2, quantity: 1 },
    { productId: 10, quantity: 2 },
  ])

  useEffect(() => {
    try {
      const savedSession = window.localStorage.getItem(sessionStorageKey)
      if (!savedSession) return
      const parsedUser = JSON.parse(savedSession)
      if (parsedUser?.email) {
        setCurrentUser(parsedUser)
      }
    } catch (error) {
      console.warn('Unable to restore session:', error)
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadProducts = async () => {
      try {
        const response = await fetchProducts()

        if (!isMounted || !Array.isArray(response.products) || response.products.length === 0) {
          return
        }

        setCatalogProducts(response.products)
        setSelectedProductId((currentId) =>
          response.products.some((product) => product.id === currentId) ? currentId : response.products[0].id,
        )
      } catch (error) {
        console.warn('Falling back to local product data:', error)
      }
    }

    loadProducts()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setActiveSlide((currentSlide) => (currentSlide + 1) % bannerSlides.length)
    }, 4200)

    return () => window.clearInterval(intervalId)
  }, [])

  useEffect(() => {
    if (!toastMessage) return undefined
    const timeoutId = window.setTimeout(() => setToastMessage(''), 1800)
    return () => window.clearTimeout(timeoutId)
  }, [toastMessage])

  useEffect(() => {
    if (!cartPulse) return undefined
    const timeoutId = window.setTimeout(() => setCartPulse(false), 650)
    return () => window.clearTimeout(timeoutId)
  }, [cartPulse])

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return catalogProducts.filter((product) => {
      const matchesCategory = activeCategory === 'All' || product.category === activeCategory
      const matchesQuery =
        normalizedQuery === '' ||
        product.name.toLowerCase().includes(normalizedQuery) ||
        product.category.toLowerCase().includes(normalizedQuery) ||
        product.sku.toLowerCase().includes(normalizedQuery)
      return matchesCategory && matchesQuery
    })
  }, [activeCategory, catalogProducts, query])

  const findProductById = (productId) => catalogProducts.find((product) => product.id === Number(productId))
  const getProductVisual = (product) => product?.image || getCategoryImage(product?.category)

  const selectedProduct = findProductById(selectedProductId) ?? filteredProducts[0] ?? catalogProducts[0] ?? fallbackProducts[0]
  const cartEntries = cartItems
    .map((item) => {
      const product = findProductById(item.productId)
      return product ? { ...item, product, lineTotal: item.quantity * product.price } : null
    })
    .filter(Boolean)

  const cartProductCount = cartItems.reduce((total, item) => total + item.quantity, 0)
  const subtotal = cartEntries.reduce((total, entry) => total + entry.lineTotal, 0)
  const deliveryFee = subtotal >= 700 || subtotal === 0 ? 0 : 49
  const savings = cartEntries.reduce((total, entry) => total + (entry.product.originalPrice - entry.product.price) * entry.quantity, 0)
  const total = subtotal + deliveryFee
  const activeBanner = bannerSlides[activeSlide]
  const isLoggedIn = Boolean(currentUser?.email)

  const goToProduct = (product) => {
    setSelectedProductId(product.id)
    setActiveCategory(product.category)
    navigate(`/product/${product.id}`)
  }

  const addToCart = (product, options = {}) => {
    const { openCart = true, message = `${product.name} added to basket` } = options
    setCartItems((currentItems) => {
      const existingItem = currentItems.find((item) => item.productId === product.id)
      if (existingItem) {
        return currentItems.map((item) =>
          item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item,
        )
      }
      return [...currentItems, { productId: product.id, quantity: 1 }]
    })
    setSelectedProductId(product.id)
    setCartPulse(true)
    setToastMessage(message)
    if (openCart) setIsCartOpen(true)
  }

  const updateQuantity = (productId, nextQuantity) => {
    const product = findProductById(productId)
    if (nextQuantity <= 0) {
      setCartItems((currentItems) => currentItems.filter((item) => item.productId !== productId))
      if (product) setToastMessage(`${product.name} removed from basket`)
      return
    }
    setCartItems((currentItems) =>
      currentItems.map((item) => (item.productId === productId ? { ...item, quantity: nextQuantity } : item)),
    )
  }

  const requireLoginForCheckout = () => {
    if (isLoggedIn) {
      navigate('/checkout')
      return true
    }

    setToastMessage('Login to continue to checkout')
    navigate('/login', { state: { redirectTo: '/checkout' } })
    return false
  }

  const handleAuthSuccess = (user) => {
    setCurrentUser(user)
    try {
      window.localStorage.setItem(sessionStorageKey, JSON.stringify(user))
    } catch (error) {
      console.warn('Unable to save session:', error)
    }
  }

  const handleLogout = () => {
    setCurrentUser(null)
    window.localStorage.removeItem(sessionStorageKey)
    setToastMessage('Logged out successfully')
    navigate('/')
  }

  const handleOrderPlaced = (message) => {
    setCartItems([])
    setIsCartOpen(false)
    setToastMessage(message || 'Order placed successfully')
    navigate('/')
  }

  const handleProductSaved = (savedProduct, message) => {
    setCatalogProducts((currentProducts) => {
      const existingIndex = currentProducts.findIndex((product) => product.id === savedProduct.id)
      if (existingIndex === -1) {
        return [...currentProducts, savedProduct].sort((left, right) => left.id - right.id)
      }

      const nextProducts = [...currentProducts]
      nextProducts[existingIndex] = savedProduct
      return nextProducts
    })
    setSelectedProductId(savedProduct.id)
    setActiveCategory(savedProduct.category)
    setToastMessage(message || `${savedProduct.name} saved`)
  }

  return (
    <div className={`page-shell ${isCartOpen ? 'cart-open' : ''}`}>
      <div className="offer-bar">Free delivery on orders above Rs.1000. Fresh deals are live now.</div>

      <header className="site-header">
        <button type="button" className="brand-mark brand-button" onClick={() => navigate('/')}>
          <div className="brand-badge"><CartIcon /></div>
          <div className="brand-text"><span>Super</span>Basket</div>
        </button>

        <label className="search-bar" aria-label="Search products">
          <SearchIcon />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search for products, categories..." />
        </label>

        <div className="header-actions">
          {isLoggedIn ? (
            <>
              <button type="button" className="header-link" onClick={() => navigate('/analytics')}><span>Analytics</span></button>
              <div className="header-link user-status">
                <span>{currentUser.name || currentUser.email}</span>
              </div>
              <button type="button" className="header-link" onClick={handleLogout}><span>Logout</span></button>
            </>
          ) : (
            <>
              <button type="button" className="header-link" onClick={() => navigate('/login')}><span>Login</span></button>
              <button type="button" className="header-link signup-link" onClick={() => navigate('/signup')}><span>Sign Up</span></button>
            </>
          )}
          <button type="button" className={`header-link cart-link ${cartPulse ? 'cart-bump' : ''}`} onClick={() => setIsCartOpen(true)}><CartIcon /><span>Cart</span><strong>{cartProductCount}</strong></button>
        </div>
      </header>

      <div className="nav-row">
        <nav className="category-nav" aria-label="Store categories">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className={category === activeCategory ? 'active' : ''}
              onClick={() => {
                setActiveCategory(category)
                navigate('/shop')
              }}
            >
              {category}
            </button>
          ))}
        </nav>
      </div>

      <main key={location.pathname} className="page-content route-stage">
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                activeBanner={activeBanner}
                activeSlide={activeSlide}
                setActiveSlide={setActiveSlide}
                setActiveCategory={setActiveCategory}
                setSelectedProductId={setSelectedProductId}
                navigate={navigate}
              />
            }
          />
          <Route
            path="/shop"
            element={
              <ShopPage
                activeCategory={activeCategory}
                filteredProducts={filteredProducts}
                selectedProduct={selectedProduct}
                setActiveCategory={setActiveCategory}
                setSelectedProductId={setSelectedProductId}
                addToCart={addToCart}
                goToProduct={goToProduct}
                getProductVisual={getProductVisual}
              />
            }
          />
          <Route path="/product/:productId" element={<ProductPage selectedProduct={selectedProduct} setSelectedProductId={setSelectedProductId} addToCart={addToCart} findProductById={findProductById} onBuyNow={requireLoginForCheckout} getProductVisual={getProductVisual} />} />
          <Route path="/checkout" element={isLoggedIn ? <CheckoutPage cartEntries={cartEntries} subtotal={subtotal} deliveryFee={deliveryFee} total={total} currentUser={currentUser} onOrderPlaced={handleOrderPlaced} /> : <Navigate to="/login" replace />} />
          <Route path="/analytics" element={isLoggedIn ? <AnalyticsPage /> : <Navigate to="/login" replace />} />
          <Route path="/admin/products" element={isLoggedIn ? <AdminProductsPage products={catalogProducts} onProductSaved={handleProductSaved} /> : <Navigate to="/login" replace />} />
          <Route path="/login" element={<AuthPage mode="login" onAuthSuccess={handleAuthSuccess} />} />
          <Route path="/signup" element={<AuthPage mode="signup" onAuthSuccess={handleAuthSuccess} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="site-footer">
        <div className="footer-brand">
          <div className="brand-mark compact"><div className="brand-badge"><CartIcon /></div><div className="brand-text"><span>Super</span>Basket</div></div>
          <p>SuperBasket is your one-stop destination for groceries, essentials and everyday savings, bringing a familiar supermarket experience to your home.</p>
        </div>
        <div className="footer-links"><h4>Customer Service</h4><a href="/">Help Center</a><a href="/">Track Order</a><a href="/">Return Policy</a><a href="/">Shipping Info</a></div>
        <div className="footer-links"><h4>About Us</h4><a href="/">Our Story</a><a href="/">Careers</a><a href="/">Store Locator</a><a href="/">Contact Us</a></div>
        <div className="footer-newsletter"><h4>Newsletter</h4><p>Subscribe to get special offers and once-in-a-lifetime deals.</p><form className="newsletter-form"><input type="email" placeholder="Your email" /><button type="submit">Join</button></form></div>
      </footer>

      <div className={`toast-shell ${toastMessage ? 'visible' : ''}`}><div className="toast-card"><CheckIcon /><span>{toastMessage}</span></div></div>
      <div className={`cart-overlay ${isCartOpen ? 'visible' : ''}`} onClick={() => setIsCartOpen(false)} />
      <CartDrawer
        isCartOpen={isCartOpen}
        cartProductCount={cartProductCount}
        cartEntries={cartEntries}
        subtotal={subtotal}
        deliveryFee={deliveryFee}
        savings={savings}
        total={total}
        updateQuantity={updateQuantity}
        closeCart={() => setIsCartOpen(false)}
        goToCheckout={() => {
          setIsCartOpen(false)
          requireLoginForCheckout()
        }}
      />
    </div>
  )
}

function HomePage({ activeBanner, activeSlide, setActiveSlide, setActiveCategory, setSelectedProductId, navigate }) {
  return (
    <>
      <section className="hero-banner section-reveal">
        <div className="hero-copy">
          <div className="hero-slider-meta"><div className="hero-pill">{activeBanner.eyebrow}</div><span className="hero-slide-count">{String(activeSlide + 1).padStart(2, '0')} / {String(bannerSlides.length).padStart(2, '0')}</span></div>
          <div key={activeSlide} className="hero-slide-content"><h1>{activeBanner.title}</h1><p>{activeBanner.copy}</p></div>
          <div className="hero-actions">
            <button type="button" className="shop-button" onClick={() => { setActiveCategory(activeBanner.targetCategory); setSelectedProductId(activeBanner.targetProductId); navigate('/shop') }}>{activeBanner.primaryLabel}<ArrowIcon /></button>
            <button type="button" className="ghost-button" onClick={() => { setSelectedProductId(activeBanner.targetProductId); navigate(`/product/${activeBanner.targetProductId}`) }}>{activeBanner.secondaryLabel}</button>
          </div>
          <div className="hero-trust">{trustPoints.map((point) => <span key={point}>{point}</span>)}</div>
          <div className="hero-slider-dots" aria-label="Banner slides">{bannerSlides.map((slide, index) => <button key={slide.eyebrow} type="button" className={index === activeSlide ? 'active' : ''} onClick={() => setActiveSlide(index)} aria-label={`Go to slide ${index + 1}`} />)}</div>
        </div>
        <div className="hero-visual" aria-hidden="true"><img src={heroImg} alt="" /><div className="hero-glow"></div></div>
      </section>
      <section className="stats-grid section-reveal" aria-label="Store highlights">{quickStats.map((item) => <article key={item.label} className="stat-card"><strong>{item.value}</strong><span>{item.label}</span></article>)}</section>
      <section className="curation-strip section-reveal" aria-label="Curated collections">{curatedCollections.map((collection) => <article key={collection.title} className="curation-card"><div className="curation-image-wrap"><img src={collection.image} alt="" className="curation-image" /></div><p>{collection.title}</p><span>{collection.caption}</span></article>)}</section>
      <section className="deal-strip section-reveal">{deals.map((deal) => <article key={deal.title} className="deal-card"><span>{deal.tag}</span><h3>{deal.title}</h3><p>{deal.description}</p></article>)}</section>
      <section className="membership-panel section-reveal"><div><span className="membership-tag">SuperBasket Plus</span><h2>Save more on repeat family shopping.</h2><p>Unlock free handling, early access offers and extra discounts on your monthly stock-up orders.</p></div><div className="membership-points"><span>Free delivery on eligible orders</span><span>Members-only combo pricing</span><span>Priority support for replacements</span></div></section>
    </>
  )
}

function ShopPage({ activeCategory, filteredProducts, selectedProduct, setActiveCategory, setSelectedProductId, addToCart, goToProduct, getProductVisual }) {
  return (
    <>
      <section className="section-block section-reveal">
        <div className="section-head"><div><h2>Shop by Category</h2><p>Browse essentials for every room in your home.</p></div></div>
        <div className="category-card-row">{categoryCards.map((item) => <button key={item.title} type="button" className={`category-card ${activeCategory === item.title ? 'selected' : ''} ${item.accent ? 'accent' : ''}`} onClick={() => setActiveCategory(item.title)}><span className="category-icon-wrap"><img src={getCategoryImage(item.title)} alt="" className="category-image" /></span><strong>{item.title}</strong><small>{item.caption}</small></button>)}</div>
      </section>
      <section className="section-block section-reveal">
        <div className="section-head"><div className="section-title-inline"><h2>{activeCategory}</h2><span>{filteredProducts.length} items found</span></div></div>
        <div className="shopping-layout">
          <div className="product-grid">{filteredProducts.map((product) => <article key={product.id} className={`product-card ${product.id === selectedProduct.id ? 'selected' : ''}`} onClick={() => setSelectedProductId(product.id)}><div className={`product-media tone-${product.tone}`}><span className="discount-badge">{product.discount}% OFF</span><img src={getProductVisual(product)} alt={product.name} className="product-image" /></div><div className="product-body"><div className="product-meta"><span className="product-category">{product.category}</span><span className="product-rating"><StarIcon />{product.rating}</span></div><h3>{product.name}</h3><p>{product.size}</p></div><div className="product-footer"><div className="price-block"><strong>Rs.{product.price}</strong><span>Rs.{product.originalPrice}</span></div><div className="product-card-actions"><button type="button" className="mini-button" onClick={(event) => { event.stopPropagation(); goToProduct(product) }}>View</button><button type="button" className="add-button" onClick={(event) => { event.stopPropagation(); addToCart(product, { openCart: false }) }}><CartIcon />Add</button></div></div></article>)}</div>
        </div>
      </section>
    </>
  )
}

function ProductPage({ selectedProduct, setSelectedProductId, addToCart, findProductById, onBuyNow, getProductVisual }) {
  const { productId } = useParams()
  const navigate = useNavigate()

  useEffect(() => {
    const product = findProductById(productId)
    if (product) {
      setSelectedProductId(product.id)
    }
  }, [findProductById, productId, setSelectedProductId])

  const product = findProductById(productId) ?? selectedProduct

  return (
    <section className="product-page-card page-transition">
      <div className={`product-page-visual tone-${product.tone}`}><span className="discount-badge">{product.discount}% OFF</span><img src={getProductVisual(product)} alt={product.name} className="product-page-image" /></div>
      <div className="product-page-copy"><span className="product-page-tag">{product.category}</span><h1>{product.name}</h1><p>{product.description}</p><div className="product-page-meta"><div className="details-price-row"><strong>Rs.{product.price}</strong><span>Rs.{product.originalPrice}</span><small>{product.size}</small></div><div className="product-rating"><StarIcon />{product.rating} rating</div></div><div className="delivery-pill"><DeliveryIcon /><span>{product.delivery}</span></div><div className="highlights-list">{product.highlights.map((highlight) => <span key={highlight}>{highlight}</span>)}</div><div className="details-actions"><button type="button" className="shop-button details-primary" onClick={() => addToCart(product)}><CartIcon />Add to Basket</button><button type="button" className="ghost-button details-secondary" onClick={onBuyNow}>Buy Now</button></div></div>
    </section>
  )
}

function AnalyticsPage() {
  const [analytics, setAnalytics] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [selectedRange, setSelectedRange] = useState('30')

  useEffect(() => {
    let isMounted = true

    const loadAnalytics = async () => {
      try {
        setErrorMessage('')
        const response = await fetchSalesAnalytics(selectedRange)
        if (isMounted) {
          setAnalytics(response)
        }
      } catch (error) {
        if (isMounted) {
          setAnalytics(null)
          setErrorMessage(error.message)
        }
      }
    }

    loadAnalytics()

    return () => {
      isMounted = false
    }
  }, [selectedRange])

  const topRevenue = analytics?.topProducts?.[0]?.revenue || 1
  const topPaymentCount = analytics?.paymentBreakdown?.[0]?.count || 1
  const topCategoryRevenue = analytics?.topCategories?.[0]?.revenue || 1
  const topStatusCount = analytics?.orderStatus?.[0]?.count || 1
  const topSeriesRevenue = Math.max(...(analytics?.revenueSeries?.map((entry) => entry.revenue) || [1]))

  return (
    <section className="analytics-layout page-transition">
      <div className="analytics-header">
        <span className="membership-tag analytics-tag">Sales Analytics</span>
        <h1>Store performance at a glance.</h1>
        <p>Review revenue, order activity, product demand, and payment trends from your recent orders.</p>
        <div className="analytics-filter-row">
          {analyticsRanges.map((range) => (
            <button
              key={range.value}
              type="button"
              className={`payment-chip analytics-filter-chip ${selectedRange === range.value ? 'active' : ''}`}
              onClick={() => setSelectedRange(range.value)}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>
      {errorMessage && <p className="auth-feedback auth-error">{errorMessage}</p>}
      {!analytics && !errorMessage && <p className="auth-feedback auth-success">Loading analytics...</p>}
      {analytics && (
        <>
          <section className="analytics-metrics">
            <article className="analytics-card"><span>Revenue</span><strong>{formatCurrency(analytics.totals.revenue)}</strong><small>{analytics.filters.label}</small></article>
            <article className="analytics-card"><span>Orders</span><strong>{analytics.totals.orders}</strong><small>{formatPercent(analytics.salesComparison.orderChange)} {analytics.salesComparison.label}</small></article>
            <article className="analytics-card"><span>Avg Order Value</span><strong>{formatCurrency(analytics.totals.averageOrderValue)}</strong><small>{analytics.totals.averageItemsPerOrder} items per order</small></article>
            <article className="analytics-card"><span>Total Items Sold</span><strong>{analytics.totals.totalItemsSold}</strong><small>{formatPercent(analytics.salesComparison.itemChange)} {analytics.salesComparison.label}</small></article>
            <article className="analytics-card"><span>Unique Customers</span><strong>{analytics.customerInsights.uniqueCustomers}</strong><small>{analytics.customerInsights.repeatRate}% repeat rate</small></article>
            <article className="analytics-card"><span>Data Source</span><strong>{analytics.source}</strong><small>{formatPercent(analytics.salesComparison.revenueChange)} {analytics.salesComparison.label}</small></article>
          </section>
          <section className="analytics-panel">
            <div className="analytics-panel-head"><h3>Revenue trend</h3><span>{analytics.filters.label}</span></div>
            <div className="trend-chart">
              {analytics.revenueSeries.length === 0 ? <p className="checkout-empty">No revenue trend data yet.</p> : analytics.revenueSeries.map((entry) => <div key={entry.date} className="trend-bar-column"><div className="trend-bar-track"><div className="trend-bar-fill" style={{ height: `${Math.max((entry.revenue / topSeriesRevenue) * 100, 8)}%` }} /></div><strong>{formatCurrency(entry.revenue)}</strong><span>{formatShortDate(entry.date)}</span></div>)}
            </div>
          </section>
          <section className="analytics-grid">
            <div className="analytics-panel">
              <div className="analytics-panel-head"><h3>Top products</h3><span>Units and revenue</span></div>
              <div className="analytics-chart">
                {analytics.topProducts.length === 0 ? <p className="checkout-empty">No product sales yet.</p> : analytics.topProducts.map((product) => <div key={product.productId} className="chart-row"><div className="chart-copy"><strong>{product.name}</strong><span>{product.unitsSold} sold • {product.category}</span></div><div className="chart-bar-track"><div className="chart-bar-fill sales-fill" style={{ width: `${Math.max((product.revenue / topRevenue) * 100, 14)}%` }} /></div><strong>{formatCurrency(product.revenue)}</strong></div>)}
              </div>
            </div>
            <div className="analytics-panel">
              <div className="analytics-panel-head"><h3>Payment methods</h3><span>Order share</span></div>
              <div className="analytics-chart">
                {analytics.paymentBreakdown.length === 0 ? <p className="checkout-empty">No payment data yet.</p> : analytics.paymentBreakdown.map((payment) => <div key={payment.method} className="chart-row"><div className="chart-copy"><strong>{payment.method}</strong><span>{Math.round((payment.count / Math.max(analytics.totals.orders, 1)) * 100)}% of orders</span></div><div className="chart-bar-track"><div className="chart-bar-fill payment-fill" style={{ width: `${Math.max((payment.count / topPaymentCount) * 100, 14)}%` }} /></div><strong>{payment.count}</strong></div>)}
              </div>
            </div>
          </section>
          <section className="analytics-grid">
            <div className="analytics-panel">
              <div className="analytics-panel-head"><h3>Top categories</h3><span>Revenue leaders</span></div>
              <div className="analytics-chart">
                {analytics.topCategories.length === 0 ? <p className="checkout-empty">No category sales yet.</p> : analytics.topCategories.map((category) => <div key={category.category} className="chart-row"><div className="chart-copy"><strong>{category.category}</strong><span>{category.unitsSold} units • {category.orders} line items</span></div><div className="chart-bar-track"><div className="chart-bar-fill category-fill" style={{ width: `${Math.max((category.revenue / topCategoryRevenue) * 100, 14)}%` }} /></div><strong>{formatCurrency(category.revenue)}</strong></div>)}
              </div>
            </div>
            <div className="analytics-panel">
              <div className="analytics-panel-head"><h3>Order status</h3><span>Fulfillment visibility</span></div>
              <div className="analytics-chart">
                {analytics.orderStatus.length === 0 ? <p className="checkout-empty">No order status data yet.</p> : analytics.orderStatus.map((status) => <div key={status.status} className="chart-row"><div className="chart-copy"><strong>{status.status}</strong><span>{Math.round((status.count / Math.max(analytics.totals.orders, 1)) * 100)}% of orders</span></div><div className="chart-bar-track"><div className="chart-bar-fill status-fill" style={{ width: `${Math.max((status.count / topStatusCount) * 100, 14)}%` }} /></div><strong>{status.count}</strong></div>)}
              </div>
            </div>
          </section>
          <section className="analytics-grid analytics-grid-3">
            <div className="analytics-panel">
              <div className="analytics-panel-head"><h3>Customer insights</h3><span>Loyalty and location</span></div>
              <div className="insight-stack">
                <div className="insight-row"><span>Repeat customers</span><strong>{analytics.customerInsights.repeatCustomers}</strong></div>
                <div className="insight-row"><span>New customers</span><strong>{analytics.customerInsights.newCustomers}</strong></div>
                <div className="insight-row"><span>Repeat rate</span><strong>{analytics.customerInsights.repeatRate}%</strong></div>
                <div className="analytics-sublist">
                  <h4>Top cities</h4>
                  {analytics.customerInsights.topCities.length === 0 ? <p className="checkout-empty">No city data yet.</p> : analytics.customerInsights.topCities.map((city) => <div key={city.city} className="analytics-row"><span>{city.city}</span><strong>{city.orders} orders</strong></div>)}
                </div>
              </div>
            </div>
            <div className="analytics-panel">
              <div className="analytics-panel-head"><h3>Low stock demand</h3><span>Reorder signals</span></div>
              <div className="analytics-list compact-list">
                {analytics.lowStockDemand.length === 0 ? <p className="checkout-empty">No stock alerts right now.</p> : analytics.lowStockDemand.map((product) => <div key={product.productId} className="analytics-row"><span>{product.name}<small>{product.demandLevel} • {product.category}</small></span><strong>{product.stockQuantity} left / {product.unitsSold} sold</strong></div>)}
              </div>
            </div>
            <div className="analytics-panel">
              <div className="analytics-panel-head"><h3>Sales comparison</h3><span>{analytics.salesComparison.label}</span></div>
              <div className="insight-stack">
                <div className="insight-row"><span>Revenue change</span><strong>{formatPercent(analytics.salesComparison.revenueChange)}</strong></div>
                <div className="insight-row"><span>Order change</span><strong>{formatPercent(analytics.salesComparison.orderChange)}</strong></div>
                <div className="insight-row"><span>Items sold change</span><strong>{formatPercent(analytics.salesComparison.itemChange)}</strong></div>
                <div className="comparison-note">Previous revenue: {formatCurrency(analytics.salesComparison.previousRevenue)}</div>
              </div>
            </div>
          </section>
          <section className="analytics-panel analytics-recent-panel">
            <h3>Recent orders</h3>
            <div className="analytics-list">
              {analytics.recentOrders.length === 0 ? <p className="checkout-empty">No orders placed yet.</p> : analytics.recentOrders.map((order) => <div key={order.id} className="analytics-row analytics-order-row"><span>{order.customerName} • {order.itemCount} items • {order.paymentMethod}<small>{order.city} • {order.status}</small></span><strong>{formatCurrency(order.total)}</strong></div>)}
            </div>
          </section>
        </>
      )}
    </section>
  )
}

function AdminProductsPage({ products, onProductSaved }) {
  const [formState, setFormState] = useState(createEmptyProductForm())
  const [imagePreview, setImagePreview] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const isEditing = formState.id !== null

  const filteredProducts = useMemo(() => {
    const normalizedTerm = searchTerm.trim().toLowerCase()

    if (!normalizedTerm) {
      return products
    }

    return products.filter((product) =>
      product.name.toLowerCase().includes(normalizedTerm) ||
      product.sku.toLowerCase().includes(normalizedTerm) ||
      product.category.toLowerCase().includes(normalizedTerm),
    )
  }, [products, searchTerm])

  const resetForm = () => {
    setFormState(createEmptyProductForm())
    setImagePreview('')
    setErrorMessage('')
    setSuccessMessage('')
  }

  const updateField = (field) => (event) => {
    const value = event.target.value
    setFormState((currentState) => ({
      ...currentState,
      [field]: value,
    }))
  }

  const handleEdit = (product) => {
    setFormState({
      id: product.id,
      sku: product.sku,
      name: product.name,
      image: product.image,
      category: product.category,
      size: product.size,
      price: String(product.price),
      originalPrice: String(product.originalPrice),
      tone: product.tone,
      rating: String(product.rating),
      delivery: product.delivery,
      description: product.description,
      highlights: product.highlights.join(', '),
      quantity: String(product.inventory.quantity),
      stockStatus: product.inventory.stockStatus,
    })
    setImagePreview(product.image)
    setErrorMessage('')
  }

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]

    if (!file) {
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      setFormState((currentState) => ({
        ...currentState,
        image: result,
      }))
      setImagePreview(result)
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    setIsSubmitting(true)

    const payload = {
      sku: formState.sku,
      name: formState.name,
      image: formState.image,
      category: formState.category,
      size: formState.size,
      price: Number(formState.price),
      originalPrice: Number(formState.originalPrice),
      tone: formState.tone,
      rating: Number(formState.rating),
      delivery: formState.delivery,
      description: formState.description,
      highlights: formState.highlights,
      quantity: Number(formState.quantity),
      stockStatus: formState.stockStatus,
    }

    try {
      const response = isEditing
        ? await updateProduct(formState.id, payload)
        : await createProduct(payload)

      onProductSaved(response.product, response.message)

      if (!isEditing) {
        resetForm()
        setSuccessMessage(response.message)
      } else {
        handleEdit(response.product)
        setSuccessMessage(response.message)
      }
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="admin-layout page-transition">
      <div className="analytics-header">
        <span className="membership-tag analytics-tag">Product Admin</span>
        <h1>Manage the SuperBasket catalog.</h1>
        <p>Add new products, upload a product image, and update inventory details without leaving the app.</p>
      </div>

      <div className="admin-grid">
        <form className="admin-panel admin-form" onSubmit={handleSubmit}>
          <div className="admin-form-head">
            <h2>{isEditing ? 'Edit product' : 'Add product'}</h2>
            <button type="button" className="ghost-button admin-reset" onClick={resetForm}>New Product</button>
          </div>

          <div className="admin-image-upload">
            <div className="admin-image-preview">
              {imagePreview || formState.image ? <img src={imagePreview || formState.image} alt="Product preview" /> : <span>Image preview</span>}
            </div>
            <div className="admin-image-fields">
              <label>Upload image<input type="file" accept="image/*" onChange={handleFileChange} /></label>
              <label>Image URL or data<input type="text" placeholder="/products/new-item.svg or data:image/..." value={formState.image} onChange={updateField('image')} /></label>
            </div>
          </div>

          <div className="admin-form-grid">
            <label>SKU<input type="text" value={formState.sku} onChange={updateField('sku')} /></label>
            <label>Product name<input type="text" value={formState.name} onChange={updateField('name')} /></label>
            <label>Category<select value={formState.category} onChange={updateField('category')}>{categories.filter((category) => category !== 'All').map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
            <label>Pack size<input type="text" value={formState.size} onChange={updateField('size')} /></label>
            <label>Price<input type="number" min="0" step="1" value={formState.price} onChange={updateField('price')} /></label>
            <label>Original price<input type="number" min="0" step="1" value={formState.originalPrice} onChange={updateField('originalPrice')} /></label>
            <label>Tone<select value={formState.tone} onChange={updateField('tone')}>{toneOptions.map((tone) => <option key={tone} value={tone}>{tone}</option>)}</select></label>
            <label>Rating<input type="number" min="0" max="5" step="0.1" value={formState.rating} onChange={updateField('rating')} /></label>
            <label>Delivery promise<input type="text" value={formState.delivery} onChange={updateField('delivery')} /></label>
            <label>Stock quantity<input type="number" min="0" step="1" value={formState.quantity} onChange={updateField('quantity')} /></label>
            <label>Stock status<select value={formState.stockStatus} onChange={updateField('stockStatus')}>{stockStatusOptions.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
            <label className="wide-field">Highlights<input type="text" placeholder="Comma separated highlights" value={formState.highlights} onChange={updateField('highlights')} /></label>
            <label className="wide-field">Description<textarea rows="4" value={formState.description} onChange={updateField('description')} /></label>
          </div>

          {errorMessage && <p className="auth-feedback auth-error">{errorMessage}</p>}
          {successMessage && <p className="auth-feedback auth-success">{successMessage}</p>}

          <button type="submit" className="checkout-button" disabled={isSubmitting}>
            {isSubmitting ? 'Saving product...' : isEditing ? 'Update Product' : 'Create Product'}
          </button>
        </form>

        <div className="admin-panel admin-catalog">
          <div className="admin-form-head">
            <h2>Catalog</h2>
            <label className="admin-search">
              <SearchIcon />
              <input type="search" placeholder="Search products" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />
            </label>
          </div>

          <div className="admin-product-list">
            {filteredProducts.map((product) => (
              <article key={product.id} className="admin-product-card">
                <div className={`admin-product-media tone-${product.tone}`}>
                  <img src={product.image || getCategoryImage(product.category)} alt={product.name} className="admin-product-image" />
                </div>
                <div className="admin-product-copy">
                  <strong>{product.name}</strong>
                  <span>{product.sku} • {product.category}</span>
                  <small>{formatCurrency(product.price)} • {product.inventory.quantity} in stock</small>
                </div>
                <button type="button" className="mini-button" onClick={() => handleEdit(product)}>Edit</button>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function CheckoutPage({ cartEntries, subtotal, deliveryFee, total, currentUser, onOrderPlaced }) {
  const [paymentMethod, setPaymentMethod] = useState('UPI')
  const [address, setAddress] = useState({
    fullName: currentUser.name || '',
    mobile: currentUser.mobile || '',
    street: '',
    city: '',
    pincode: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const paymentMethods = ['UPI', 'Card', 'Cash on delivery']

  const updateAddress = (field) => (event) => {
    setAddress((currentAddress) => ({
      ...currentAddress,
      [field]: event.target.value,
    }))
  }

  const submitOrder = async () => {
    setErrorMessage('')
    setSuccessMessage('')

    if (cartEntries.length === 0) {
      setErrorMessage('Your basket is empty. Add products before placing an order.')
      return
    }

    if (!address.fullName || !address.mobile || !address.street || !address.city || !address.pincode) {
      setErrorMessage('Fill in all delivery details before placing the order.')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await placeOrder({
        customer: {
          name: currentUser.name,
          email: currentUser.email,
          mobile: currentUser.mobile,
        },
        address,
        paymentMethod,
        items: cartEntries.map((entry) => ({
          productId: entry.productId,
          name: entry.product.name,
          quantity: entry.quantity,
          price: entry.product.price,
          lineTotal: entry.lineTotal,
        })),
        subtotal,
        deliveryFee,
        total,
      })

      setSuccessMessage(`${response.message}. Payment: ${response.order.paymentMethod}.`)
      window.setTimeout(() => onOrderPlaced(response.message), 1100)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="checkout-layout page-transition">
      <div className="checkout-card"><div className="section-head checkout-heading"><div><h2>Delivery details</h2><p>Complete your order in a fast checkout flow.</p></div></div><div className="checkout-user-bar"><strong>Logged in as</strong><span>{currentUser.name} • {currentUser.email}</span></div><div className="checkout-form-grid"><label>Full name<input type="text" placeholder="Your name" value={address.fullName} onChange={updateAddress('fullName')} /></label><label>Mobile number<input type="tel" placeholder="+91 98765 43210" value={address.mobile} onChange={updateAddress('mobile')} /></label><label className="wide-field">Address<input type="text" placeholder="Street, apartment, landmark" value={address.street} onChange={updateAddress('street')} /></label><label>City<input type="text" placeholder="Bengaluru" value={address.city} onChange={updateAddress('city')} /></label><label>Pincode<input type="text" placeholder="560001" value={address.pincode} onChange={updateAddress('pincode')} /></label></div><div className="payment-panel"><h3>Payment method</h3><div className="payment-options">{paymentMethods.map((method) => <button key={method} type="button" className={`payment-chip ${paymentMethod === method ? 'active' : ''}`} onClick={() => setPaymentMethod(method)}>{method}</button>)}</div></div>{errorMessage && <p className="auth-feedback auth-error">{errorMessage}</p>}{successMessage && <p className="auth-feedback auth-success">{successMessage}</p>}</div>
      <aside className="checkout-summary-card"><h3>Order summary</h3><div className="checkout-summary-list">{cartEntries.length === 0 ? <p className="checkout-empty">Your basket is empty. Add products to continue.</p> : cartEntries.map((entry) => <div key={entry.productId} className="checkout-line"><span>{entry.product.name} x {entry.quantity}</span><strong>Rs.{entry.lineTotal}</strong></div>)}</div><div className="cart-summary embedded-summary"><div><span>Subtotal</span><strong>Rs.{subtotal}</strong></div><div><span>Delivery</span><strong>{deliveryFee === 0 ? 'Free' : `Rs.${deliveryFee}`}</strong></div><div><span>Payment</span><strong>{paymentMethod}</strong></div><div className="cart-total"><span>Total</span><strong>Rs.{total}</strong></div></div><button type="button" className="checkout-button" onClick={submitOrder} disabled={isSubmitting}>{isSubmitting ? 'Placing order...' : 'Place Order'}</button></aside>
    </section>
  )
}

function AuthPage({ mode, onAuthSuccess }) {
  const isSignup = mode === 'signup'
  const navigate = useNavigate()
  const location = useLocation()
  const [formState, setFormState] = useState({
    name: '',
    email: '',
    password: '',
    mobile: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const updateField = (field) => (event) => {
    setFormState((currentState) => ({
      ...currentState,
      [field]: event.target.value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')

    setIsSubmitting(true)

    try {
      if (isSignup) {
        const response = await signupUser({
          name: formState.name,
          email: formState.email,
          password: formState.password,
          mobile: formState.mobile,
        })

        setSuccessMessage(response.message || 'Account created successfully.')
        setFormState({
          name: '',
          email: '',
          password: '',
          mobile: '',
        })
        window.setTimeout(() => navigate('/login'), 1200)
      } else {
        const response = await loginUser({
          email: formState.email,
          password: formState.password,
        })

        onAuthSuccess?.(response.user)
        setSuccessMessage(`Welcome back, ${response.user.name}.`)
        setFormState((currentState) => ({
          ...currentState,
          password: '',
        }))
        const redirectTo = location.state?.redirectTo || '/'
        window.setTimeout(() => navigate(redirectTo), 1200)
      }
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="auth-layout page-transition">
      <div className="auth-card auth-copy"><span className="membership-tag">{isSignup ? 'Create account' : 'Welcome back'}</span><h1>{isSignup ? 'Join SuperBasket in a minute.' : 'Sign in to continue shopping.'}</h1><p>{isSignup ? 'Save addresses, track orders, manage your basket, and unlock smoother repeat shopping across every visit.' : 'Access your saved basket, delivery addresses, and order history with one account.'}</p><div className="highlights-list"><span>Fast checkout</span><span>Saved deliveries</span><span>Order tracking</span></div></div>
      <form className="auth-card auth-form" onSubmit={handleSubmit}>
        <h2>{isSignup ? 'Create your account' : 'Login to your account'}</h2>
        {isSignup && <label>Full name<input type="text" placeholder="Your full name" value={formState.name} onChange={updateField('name')} /></label>}
        <label>Email address<input type="email" placeholder="you@example.com" value={formState.email} onChange={updateField('email')} /></label>
        <label>Password<input type="password" placeholder="Enter password" value={formState.password} onChange={updateField('password')} /></label>
        {isSignup && <label>Mobile number<input type="tel" placeholder="+91 98765 43210" value={formState.mobile} onChange={updateField('mobile')} /></label>}
        {errorMessage && <p className="auth-feedback auth-error">{errorMessage}</p>}
        {successMessage && <p className="auth-feedback auth-success">{successMessage}</p>}
        <button type="submit" className="checkout-button" disabled={isSubmitting}>{isSubmitting ? 'Please wait...' : isSignup ? 'Create account' : 'Login'}</button>
        <p className="auth-switch">{isSignup ? 'Already have an account?' : "Don't have an account?"} <NavLink to={isSignup ? '/login' : '/signup'}>{isSignup ? 'Login' : 'Create one'}</NavLink></p>
      </form>
    </section>
  )
}

function CartDrawer({ isCartOpen, cartProductCount, cartEntries, subtotal, deliveryFee, savings, total, updateQuantity, closeCart, goToCheckout }) {
  return (
    <aside className={`cart-drawer ${isCartOpen ? 'open' : ''}`}>
      <div className="cart-drawer-head"><div><span>Your Basket</span><strong>{cartProductCount} items ready</strong></div><button type="button" className="icon-button" onClick={closeCart}><CloseIcon /></button></div>
      <div className="cart-drawer-body">{cartEntries.length === 0 ? <div className="cart-empty"><h3>Your basket is empty</h3><p>Add a few everyday picks and they will show up here.</p></div> : cartEntries.map((entry) => <article key={entry.productId} className="cart-item"><div className={`cart-item-media tone-${entry.product.tone}`}><img src={entry.product.image || getCategoryImage(entry.product.category)} alt={entry.product.name} className="cart-thumb-image" /></div><div className="cart-item-copy"><strong>{entry.product.name}</strong><span>{entry.product.size}</span><small>Rs.{entry.lineTotal}</small></div><div className="qty-stepper"><button type="button" className="icon-button" onClick={() => updateQuantity(entry.productId, entry.quantity - 1)}><MinusIcon /></button><span>{entry.quantity}</span><button type="button" className="icon-button" onClick={() => updateQuantity(entry.productId, entry.quantity + 1)}><PlusIcon /></button></div></article>)}</div>
      <div className="cart-summary"><div><span>Subtotal</span><strong>Rs.{subtotal}</strong></div><div><span>Delivery</span><strong>{deliveryFee === 0 ? 'Free' : `Rs.${deliveryFee}`}</strong></div><div><span>You saved</span><strong className="saving-text">Rs.{savings}</strong></div><div className="cart-total"><span>Total</span><strong>Rs.{total}</strong></div><button type="button" className="checkout-button" onClick={goToCheckout}>Proceed to Checkout</button></div>
    </aside>
  )
}

export default App
