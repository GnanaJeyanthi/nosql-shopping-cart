const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const bodyParser = require('body-parser');
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/shopping_cart';

mongoose.connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(() => {
    console.log('✅ Connected to MongoDB successfully!');
    initializeProducts();
})
.catch((err) => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
});

// Product Schema
const productSchema = new mongoose.Schema({
    productId: {
        type: Number,
        required: true,
        unique: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        required: true,
        enum: ['Electronics', 'Accessories', 'Clothing', 'Home', 'Books', 'Sports']
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    stock: {
        type: Number,
        required: true,
        min: 0,
        default: 0
    }
}, {
    timestamps: true
});

const Product = mongoose.model('Product', productSchema);

// Order Schema (for transaction history)
const orderSchema = new mongoose.Schema({
    orderNumber: {
        type: String,
        required: true,
        unique: true
    },
    userId: {
        type: String,
        required: true
    },
    userName: {
        type: String,
        required: true
    },
    items: [{
        productId: Number,
        name: String,
        category: String,
        price: Number,
        quantity: Number,
        subtotal: Number
    }],
    totalAmount: {
        type: Number,
        required: true
    },
    paidAmount: {
        type: Number,
        required: true
    },
    change: {
        type: Number,
        default: 0
    },
    paymentStatus: {
        type: String,
        enum: ['Completed', 'Pending', 'Failed'],
        default: 'Completed'
    },
    orderDate: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Create indexes for better query performance
orderSchema.index({ orderNumber: 1 });
orderSchema.index({ orderDate: -1 });

const Order = mongoose.model('Order', orderSchema);

// Initialize sample products
async function initializeProducts() {
    try {
        const count = await Product.countDocuments();
        if (count === 0) {
            const sampleProducts = [
                { productId: 1, name: "Laptop", category: "Electronics", price: 45000, stock: 10 },
                { productId: 2, name: "Mobile Phone", category: "Electronics", price: 25000, stock: 15 },
                { productId: 3, name: "Headphones", category: "Accessories", price: 2500, stock: 25 },
                { productId: 4, name: "Keyboard", category: "Accessories", price: 1500, stock: 30 },
                { productId: 5, name: "Mouse", category: "Accessories", price: 800, stock: 40 },
                { productId: 6, name: "Monitor", category: "Electronics", price: 12000, stock: 8 },
                { productId: 7, name: "Webcam", category: "Electronics", price: 3500, stock: 12 },
                { productId: 8, name: "USB Cable", category: "Accessories", price: 200, stock: 50 },
                { productId: 9, name: "T-Shirt", category: "Clothing", price: 500, stock: 100 },
                { productId: 10, name: "Jeans", category: "Clothing", price: 1200, stock: 50 },
                { productId: 11, name: "Sneakers", category: "Clothing", price: 2500, stock: 30 },
                { productId: 12, name: "Table Lamp", category: "Home", price: 800, stock: 20 },
                { productId: 13, name: "Pillow", category: "Home", price: 400, stock: 45 },
                { productId: 14, name: "Wall Clock", category: "Home", price: 600, stock: 25 },
                { productId: 15, name: "Novel Book", category: "Books", price: 300, stock: 60 },
                { productId: 16, name: "Programming Book", category: "Books", price: 800, stock: 35 },
                { productId: 17, name: "Notebook", category: "Books", price: 100, stock: 100 },
                { productId: 18, name: "Cricket Bat", category: "Sports", price: 2000, stock: 15 },
                { productId: 19, name: "Football", category: "Sports", price: 800, stock: 30 },
                { productId: 20, name: "Yoga Mat", category: "Sports", price: 500, stock: 40 }
            ];
            await Product.insertMany(sampleProducts);
            console.log('✅ Sample products added to database');
        }
    } catch (error) {
        console.error('Error initializing products:', error);
    }
}

// Routes

// Serve index.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Get all products with filtering
app.get('/api/products', async (req, res) => {
    try {
        const { category, search } = req.query;
        let query = {};

        if (category && category !== 'all') {
            query.category = category;
        }

        if (search) {
            query.name = { $regex: search, $options: 'i' };
        }

        const products = await Product.find(query).sort({ productId: 1 });
        
        res.json({
            success: true,
            products: products,
            count: products.length
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

// Get single product by ID
app.get('/api/products/:id', async (req, res) => {
    try {
        const product = await Product.findOne({ productId: parseInt(req.params.id) });
        
        if (!product) {
            return res.status(404).json({ 
                success: false, 
                message: 'Product not found' 
            });
        }
        
        res.json({ success: true, product });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

// Add new product
app.post('/api/products', async (req, res) => {
    try {
        const { name, category, price, stock } = req.body;

        // Validation
        if (!name || !category || price === undefined || stock === undefined) {
            return res.status(400).json({ 
                success: false, 
                message: 'All fields are required' 
            });
        }

        // Get the highest productId and increment
        const lastProduct = await Product.findOne().sort({ productId: -1 });
        const newProductId = lastProduct ? lastProduct.productId + 1 : 1;

        const newProduct = new Product({
            productId: newProductId,
            name: name.trim(),
            category: category,
            price: parseFloat(price),
            stock: parseInt(stock)
        });

        await newProduct.save();

        res.status(201).json({ 
            success: true, 
            message: 'Product added successfully',
            product: newProduct 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

// Update product
app.put('/api/products/:id', async (req, res) => {
    try {
        const productId = parseInt(req.params.id);
        const { name, category, price, stock } = req.body;

        const updateData = {};
        if (name) updateData.name = name.trim();
        if (category) updateData.category = category;
        if (price !== undefined) updateData.price = parseFloat(price);
        if (stock !== undefined) updateData.stock = parseInt(stock);

        const product = await Product.findOneAndUpdate(
            { productId: productId },
            updateData,
            { new: true, runValidators: true }
        );

        if (!product) {
            return res.status(404).json({ 
                success: false, 
                message: 'Product not found' 
            });
        }

        res.json({ 
            success: true, 
            message: 'Product updated successfully',
            product 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

// Delete product
app.delete('/api/products/:id', async (req, res) => {
    try {
        const productId = parseInt(req.params.id);
        const product = await Product.findOneAndDelete({ productId: productId });

        if (!product) {
            return res.status(404).json({ 
                success: false, 
                message: 'Product not found' 
            });
        }

        res.json({ 
            success: true, 
            message: 'Product deleted successfully',
            product 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

// Validate cart
app.post('/api/cart/validate', async (req, res) => {
    try {
        const { cart } = req.body;

        if (!cart || !Array.isArray(cart)) {
            return res.status(400).json({ 
                success: false, 
                message: 'Invalid cart data' 
            });
        }

        const validationErrors = [];

        for (let item of cart) {
            const product = await Product.findOne({ productId: item.id });
            
            if (!product) {
                validationErrors.push({
                    productId: item.id,
                    error: 'Product not found'
                });
                continue;
            }

            if (item.quantity > product.stock) {
                validationErrors.push({
                    productId: item.id,
                    productName: product.name,
                    error: `Insufficient stock. Available: ${product.stock}, Requested: ${item.quantity}`
                });
            }
        }

        if (validationErrors.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Cart validation failed',
                errors: validationErrors 
            });
        }

        res.json({ 
            success: true, 
            message: 'Cart is valid' 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

// Process payment
app.post('/api/payment/process', async (req, res) => {
    try {
        const { cart, paidAmount, userId, userName } = req.body;

        console.log('Payment processing started:', { cart, paidAmount, userId, userName });

        // Validation
        if (!cart || !Array.isArray(cart) || cart.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Cart is empty'
            });
        }

        if (!paidAmount || paidAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid payment amount'
            });
        }

        if (!userId || !userName) {
            return res.status(400).json({
                success: false,
                message: 'User information is required'
            });
        }

        // Calculate total and prepare order items
        let total = 0;
        const orderItems = [];
        const stockErrors = [];

        for (let item of cart) {
            const product = await Product.findOne({ productId: item.id });

            if (!product) {
                console.error('Product not found:', item.id);
                return res.status(404).json({
                    success: false,
                    message: `Product ${item.id} not found`
                });
            }

            if (item.quantity > product.stock) {
                stockErrors.push({
                    productName: product.name,
                    available: product.stock,
                    requested: item.quantity
                });
            }

            const subtotal = product.price * item.quantity;
            total += subtotal;

            orderItems.push({
                productId: product.productId,
                name: product.name,
                category: product.category,
                price: product.price,
                quantity: item.quantity,
                subtotal: subtotal
            });
        }

        if (stockErrors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Insufficient stock for some items',
                errors: stockErrors
            });
        }

        // Validate payment amount
        if (paidAmount < total) {
            const shortage = total - paidAmount;
            return res.status(400).json({
                success: false,
                message: 'Insufficient payment',
                total: total.toFixed(2),
                paid: paidAmount.toFixed(2),
                shortage: shortage.toFixed(2)
            });
        }

        // Start transaction - Update stock for each product
        for (let item of cart) {
            const result = await Product.findOneAndUpdate(
                { productId: item.id },
                { $inc: { stock: -item.quantity } },
                { new: true }
            );
            console.log('Stock updated for product:', item.id, 'New stock:', result.stock);
        }

        // Create order record
        const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
        const change = paidAmount - total;

        const order = new Order({
            orderNumber: orderNumber,
            userId: userId,
            userName: userName,
            items: orderItems,
            totalAmount: total,
            paidAmount: paidAmount,
            change: change,
            paymentStatus: 'Completed'
        });

        await order.save();
        console.log('Order saved successfully:', orderNumber);

        res.json({
            success: true,
            message: 'Payment successful',
            orderNumber: orderNumber,
            total: total.toFixed(2),
            paid: paidAmount.toFixed(2),
            change: change.toFixed(2),
            purchasedItems: cart.length
        });
    } catch (error) {
        console.error('Payment processing error:', error);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get all categories
app.get('/api/categories', async (req, res) => {
    try {
        const categories = await Product.distinct('category');
        res.json({ 
            success: true, 
            categories 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

// Get stock information
app.get('/api/stock', async (req, res) => {
    try {
        const products = await Product.find().sort({ productId: 1 });
        const stockInfo = products.map(p => ({
            id: p.productId,
            name: p.name,
            category: p.category,
            stock: p.stock,
            status: p.stock === 0 ? 'Out of Stock' : p.stock < 10 ? 'Low Stock' : 'In Stock'
        }));
        
        res.json({ 
            success: true, 
            stock: stockInfo 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

// Get products by category
app.get('/api/products/category/:category', async (req, res) => {
    try {
        const category = req.params.category;
        const products = await Product.find({ 
            category: { $regex: new RegExp('^' + category + '$', 'i') }
        }).sort({ productId: 1 });
        
        res.json({ 
            success: true, 
            category,
            products: products,
            count: products.length
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

// Get order history
app.get('/api/orders', async (req, res) => {
    try {
        const { userId, role } = req.query;
        let query = {};

        // If user role, filter by userId
        if (role === 'user' && userId) {
            query.userId = userId;
        }
        // If admin role, show all orders (no filter)

        const orders = await Order.find(query).sort({ orderDate: -1 }).limit(50);
        res.json({
            success: true,
            orders: orders,
            count: orders.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get single order
app.get('/api/orders/:orderNumber', async (req, res) => {
    try {
        const order = await Order.findOne({ orderNumber: req.params.orderNumber });
        
        if (!order) {
            return res.status(404).json({ 
                success: false, 
                message: 'Order not found' 
            });
        }
        
        res.json({ 
            success: true, 
            order 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ 
        success: false, 
        message: 'Something went wrong!',
        error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ 
        success: false, 
        message: 'Route not found' 
    });
});

// Start server
app.listen(PORT, () => {
    console.log('='.repeat(70));
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
    console.log(`📊 MongoDB URI: ${MONGODB_URI}`);
    console.log('='.repeat(70));
    console.log('📦 Available endpoints:');
    console.log(`   GET    /                          - Main application`);
    console.log(`   GET    /api/products              - Get all products`);
    console.log(`   GET    /api/products/:id          - Get product by ID`);
    console.log(`   POST   /api/products              - Add new product`);
    console.log(`   PUT    /api/products/:id          - Update product`);
    console.log(`   DELETE /api/products/:id          - Delete product`);
    console.log(`   POST   /api/cart/validate         - Validate cart`);
    console.log(`   POST   /api/payment/process       - Process payment`);
    console.log(`   GET    /api/categories            - Get all categories`);
    console.log(`   GET    /api/stock                 - Get stock info`);
    console.log(`   GET    /api/products/category/:c  - Get by category`);
    console.log(`   GET    /api/orders                - Get order history`);
    console.log(`   GET    /api/orders/:orderNumber   - Get single order`);
    console.log('='.repeat(70));
    console.log(`📱 Open your browser: http://localhost:${PORT}`);
    console.log('='.repeat(70));
});

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down gracefully...');
    await mongoose.connection.close();
    console.log('✅ MongoDB connection closed');
    process.exit(0);
});

module.exports = app;