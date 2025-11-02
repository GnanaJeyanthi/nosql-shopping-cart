// Sample product data with more products and categories
let products = [];

// Cart array to store selected items
let cart = [];

// Filtered products array
let filteredProducts = [...products];

// Role-based variables
let currentRole = 'admin'; // Default role
let currentUserId = null;
let currentUserName = '';

// Initialize the application
function init() {
    loadProductsFromDB();
    updateCart();
    setRole('admin'); // Set default role
}

// Load products from database
async function loadProductsFromDB() {
    try {
        const response = await fetch('/api/products');
        const data = await response.json();
        
        if (data.success) {
            products = data.products.map(p => ({
                id: p.productId,
                name: p.name,
                category: p.category,
                price: p.price,
                stock: p.stock,
                quantity: 1
            }));
            filteredProducts = [...products];
            loadProducts();
            updateProductCount();
        } else {
            console.error('Failed to load products:', data.message);
        }
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

// Add new product
async function addNewProduct() {
    const name = document.getElementById('newProductName').value.trim();
    const price = parseFloat(document.getElementById('newProductPrice').value);
    const category = document.getElementById('newProductCategory').value;
    const stock = parseInt(document.getElementById('newProductStock').value);
    
    // Validation
    if (!name || !price || !category || !stock) {
        alert('Please fill in all fields!');
        return;
    }
    
    if (price <= 0) {
        alert('Price must be greater than 0!');
        return;
    }
    
    if (stock < 1) {
        alert('Stock must be at least 1!');
        return;
    }
    
    try {
        const response = await fetch('/api/products', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                name: name,
                category: category,
                price: price,
                stock: stock
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Clear form
            document.getElementById('newProductName').value = '';
            document.getElementById('newProductPrice').value = '';
            document.getElementById('newProductCategory').value = '';
            document.getElementById('newProductStock').value = '10';
            
            // Reload products from database
            await loadProductsFromDB();
            
            alert(`Product "${name}" added successfully!`);
        } else {
            alert('Failed to add product: ' + data.message);
        }
    } catch (error) {
        console.error('Error adding product:', error);
        alert('Error adding product. Please try again.');
    }
}

// Delete product
async function deleteProduct(productId) {
    if (confirm('Are you sure you want to delete this product?')) {
        try {
            const response = await fetch(`/api/products/${productId}`, {
                method: 'DELETE'
            });
            
            const data = await response.json();
            
            if (data.success) {
                // Remove from cart if present
                cart = cart.filter(item => item.id !== productId);
                
                // Reload products from database
                await loadProductsFromDB();
                updateCart();
                
                alert('Product deleted successfully!');
            } else {
                alert('Failed to delete product: ' + data.message);
            }
        } catch (error) {
            console.error('Error deleting product:', error);
            alert('Error deleting product. Please try again.');
        }
    }
}

// Filter products by category and search
function filterProducts() {
    const categoryFilter = document.getElementById('categoryFilter').value;
    const searchText = document.getElementById('searchProduct').value.toLowerCase().trim();
    
    filteredProducts = products.filter(product => {
        const matchesCategory = categoryFilter === 'all' || product.category === categoryFilter;
        const matchesSearch = product.name.toLowerCase().includes(searchText);
        return matchesCategory && matchesSearch;
    });
    
    loadProducts();
}

// Reset filters
function resetFilters() {
    document.getElementById('categoryFilter').value = 'all';
    document.getElementById('searchProduct').value = '';
    filterProducts();
}

// Load products into the table
function loadProducts() {
    const productBody = document.getElementById('productBody');
    productBody.innerHTML = '';
    
    if (filteredProducts.length === 0) {
        productBody.innerHTML = '<tr><td colspan="8" class="empty-cart">No products found</td></tr>';
        updateProductCount();
        return;
    }
    
    filteredProducts.forEach(product => {
        const row = document.createElement('tr');
        const isChecked = cart.some(item => item.id === product.id);
        const isOutOfStock = product.stock === 0;
        const isAdmin = currentRole === 'admin';

        row.innerHTML = `
            <td><input type="checkbox" ${isOutOfStock || isAdmin ? 'disabled' : ''} ${isChecked ? 'checked' : ''} onchange="toggleProduct(${product.id})" id="check-${product.id}"></td>
            <td>${product.id}</td>
            <td>${product.name}</td>
            <td><span class="category-badge category-${product.category}">${product.category}</span></td>
            <td>₹${product.price.toFixed(2)}</td>
            <td class="${isOutOfStock ? 'out-of-stock' : 'stock-info'}">${isOutOfStock ? 'Out of Stock' : product.stock}</td>
            <td><input type="number" ${isOutOfStock || isAdmin ? 'disabled' : ''} id="qty-${product.id}" value="${product.quantity}" min="1" max="${product.stock}" step="1" onchange="updateProductQuantity(${product.id})"></td>
            <td>
                <button class="edit-product-btn" onclick="openEditModal(${product.id})">Edit</button>
                <button class="delete-product-btn" onclick="deleteProduct(${product.id})">Delete</button>
            </td>
        `;
        productBody.appendChild(row);
    });
    
    updateProductCount();
}

// Update product count
function updateProductCount() {
    document.getElementById('productCount').textContent = filteredProducts.length;
}

// Update cart count
function updateCartCount() {
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    document.getElementById('cartCount').textContent = totalItems;
}

// Toggle product selection
function toggleProduct(productId) {
    const checkbox = document.getElementById(`check-${productId}`);
    const product = products.find(p => p.id === productId);
    
    if (!product) return;
    
    if (checkbox.checked) {
        const quantity = parseInt(document.getElementById(`qty-${productId}`).value);
        
        if (quantity > product.stock) {
            alert(`Only ${product.stock} items available in stock!`);
            checkbox.checked = false;
            return;
        }
        
        // Add to cart
        const cartItem = {
            id: product.id,
            name: product.name,
            category: product.category,
            price: product.price,
            quantity: quantity,
            maxStock: product.stock
        };
        cart.push(cartItem);
    } else {
        // Remove from cart
        cart = cart.filter(item => item.id !== productId);
    }
    
    updateCart();
}

// Update product quantity in the product list
function updateProductQuantity(productId) {
    const qtyInput = document.getElementById(`qty-${productId}`);
    const product = products.find(p => p.id === productId);
    
    if (!product) return;
    
    let quantity = parseInt(qtyInput.value);
    
    if (quantity < 1) {
        quantity = 1;
        qtyInput.value = 1;
    }
    
    if (quantity > product.stock) {
        quantity = product.stock;
        qtyInput.value = product.stock;
        alert(`Only ${product.stock} items available in stock!`);
    }
    
    // Update in products array
    product.quantity = quantity;
    
    // Update in cart if item is already in cart
    const cartItem = cart.find(item => item.id === productId);
    if (cartItem) {
        cartItem.quantity = quantity;
        updateCart();
    }
}

// Update cart display
function updateCart() {
    const cartBody = document.getElementById('cartBody');
    
    if (cart.length === 0) {
        cartBody.innerHTML = '<tr><td colspan="7" class="empty-cart">Your cart is empty</td></tr>';
        updateTotal();
        updateCartCount();
        return;
    }
    
    cartBody.innerHTML = '';
    cart.forEach(item => {
        const subtotal = item.price * item.quantity;
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${item.id}</td>
            <td>${item.name}</td>
            <td><span class="category-badge category-${item.category}">${item.category}</span></td>
            <td>₹${item.price.toFixed(2)}</td>
            <td>
                <div class="quantity-control">
                    <button class="add-btn" onclick="updateCartQuantity(${item.id}, -1)">-</button>
                    <span>${item.quantity}</span>
                    <button class="add-btn" onclick="updateCartQuantity(${item.id}, 1)">+</button>
                </div>
            </td>
            <td>₹${subtotal.toFixed(2)}</td>
            <td><button class="remove-btn" onclick="removeFromCart(${item.id})">Remove</button></td>
        `;
        cartBody.appendChild(row);
    });
    
    updateTotal();
    updateCartCount();
}

// Update quantity in cart
function updateCartQuantity(productId, change) {
    const cartItem = cart.find(item => item.id === productId);
    if (!cartItem) return;
    
    const newQuantity = cartItem.quantity + change;
    
    if (newQuantity < 1) {
        cartItem.quantity = 1;
        return;
    }
    
    if (newQuantity > cartItem.maxStock) {
        alert(`Only ${cartItem.maxStock} items available in stock!`);
        return;
    }
    
    cartItem.quantity = newQuantity;
    
    // Update the product quantity input as well
    const qtyInput = document.getElementById(`qty-${productId}`);
    if (qtyInput) {
        qtyInput.value = cartItem.quantity;
    }
    
    updateCart();
}

// Remove item from cart
function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    
    // Uncheck the checkbox
    const checkbox = document.getElementById(`check-${productId}`);
    if (checkbox) {
        checkbox.checked = false;
    }
    
    updateCart();
}

// Calculate and update total
function updateTotal() {
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    document.getElementById('totalPrice').textContent = total.toFixed(2);
}

// Process payment
function processPayment() {
    const paidAmount = parseFloat(document.getElementById('paidAmount').value);
    const totalPrice = parseFloat(document.getElementById('totalPrice').textContent);
    const resultDiv = document.getElementById('paymentResult');
    
    if (isNaN(paidAmount) || paidAmount <= 0) {
        resultDiv.className = 'error';
        resultDiv.innerHTML = '⚠️ Please enter a valid amount!';
        return;
    }
    
    if (cart.length === 0) {
        resultDiv.className = 'error';
        resultDiv.innerHTML = '⚠️ Your cart is empty! Please add items before payment.';
        return;
    }
    
    if (paidAmount < totalPrice) {
        const shortage = totalPrice - paidAmount;
        resultDiv.className = 'error';
        resultDiv.innerHTML = `❌ Insufficient payment! You need ₹${shortage.toFixed(2)} more to complete the purchase.`;
    } else if (paidAmount > totalPrice) {
        const change = paidAmount - totalPrice;
        resultDiv.className = 'success';
        resultDiv.innerHTML = `✅ Payment successful! Your change is ₹${change.toFixed(2)}`;
        
        // Save order to database
        saveOrderToDatabase(cart, totalPrice, paidAmount, change);
        
        // Clear cart after successful payment
        setTimeout(() => {
            cart = [];
            document.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = false);
            document.getElementById('paidAmount').value = '';
            updateCart();
            // Reload products from database to show updated stock
            loadProductsFromDB();
            resultDiv.style.display = 'none';
            // Switch to order history tab to show the new order
            showTab('orders');
        }, 3000);
    } else {
        resultDiv.className = 'success';
        resultDiv.innerHTML = '✅ Payment successful! Thank you for your purchase!';
        
        // Save order to database
        saveOrderToDatabase(cart, totalPrice, paidAmount, 0);
        
        // Clear cart after successful payment
        setTimeout(() => {
            cart = [];
            document.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = false);
            document.getElementById('paidAmount').value = '';
            updateCart();
            // Reload products from database to show updated stock
            loadProductsFromDB();
            resultDiv.style.display = 'none';
        }, 3000);
    }
}

// Save order to database via API
async function saveOrderToDatabase(cartItems, total, paid, change) {
    try {
        const response = await fetch('/api/payment/process', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                cart: cartItems,
                paidAmount: paid,
                userId: currentUserId,
                userName: currentUserName
            })
        });

        const data = await response.json();

        if (data.success) {
            console.log('Order saved successfully:', data.orderNumber);
        } else {
            console.error('Failed to save order:', data.message);
        }
    } catch (error) {
        console.error('Error saving order:', error);
    }
}

// Set role and update UI accordingly
function setRole(role, userId = null, userName = '') {
    currentRole = role;
    currentUserId = userId;
    currentUserName = userName;

    // Update UI based on role
    updateUIBasedOnRole();
}

// Set user name for user role
function setUserName() {
    const userName = document.getElementById('userName').value.trim();
    if (userName) {
        currentUserName = userName;
        currentUserId = Date.now(); // Simple ID generation
        alert(`Welcome, ${userName}! You can now place orders and view your order history.`);
    } else {
        alert('Please enter a valid name.');
    }
}

// Update UI elements based on current role
function updateUIBasedOnRole() {
    const addProductSection = document.getElementById('addProductSection');
    const editButtons = document.querySelectorAll('.edit-product-btn, .delete-product-btn');
    const cartSection = document.getElementById('cartSection');
    const paymentSection = document.getElementById('paymentSection');
    const userInfoSection = document.getElementById('userInfoSection');

    if (currentRole === 'admin') {
        // Show admin features, hide user payment features
        if (addProductSection) addProductSection.style.display = 'block';
        editButtons.forEach(btn => btn.style.display = 'inline-block');
        if (cartSection) cartSection.style.display = 'none';
        if (paymentSection) paymentSection.style.display = 'none';
        if (userInfoSection) userInfoSection.style.display = 'none';
    } else if (currentRole === 'user') {
        // Hide admin features, show user payment features
        if (addProductSection) addProductSection.style.display = 'none';
        editButtons.forEach(btn => btn.style.display = 'none');
        if (cartSection) cartSection.style.display = 'block';
        if (paymentSection) paymentSection.style.display = 'block';
        if (userInfoSection) userInfoSection.style.display = 'block';
    }
}

// Initialize on page load
window.onload = init;

// Tab functionality
function showTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Remove active class from all buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Show selected tab
    if (tabName === 'shopping') {
        document.getElementById('shopping-tab').classList.add('active');
        document.querySelectorAll('.tab-btn')[0].classList.add('active');
    } else if (tabName === 'orders') {
        document.getElementById('orders-tab').classList.add('active');
        document.querySelectorAll('.tab-btn')[1].classList.add('active');
        loadOrders(); // Load orders when tab is opened
    }
}

// Load orders from server
async function loadOrders() {
    try {
        const params = new URLSearchParams();
        if (currentRole === 'user' && currentUserId) {
            params.append('userId', currentUserId);
            params.append('role', 'user');
        } else if (currentRole === 'admin') {
            params.append('role', 'admin');
        }

        const response = await fetch(`/api/orders?${params.toString()}`);
        const data = await response.json();

        if (data.success) {
            displayOrders(data.orders);
            updateOrderStats(data.orders);
        } else {
            console.error('Failed to load orders:', data.message);
        }
    } catch (error) {
        console.error('Error loading orders:', error);
    }
}

// Display orders in table
function displayOrders(orders) {
    const ordersBody = document.getElementById('ordersBody');
    
    if (!orders || orders.length === 0) {
        ordersBody.innerHTML = '<tr><td colspan="8" class="empty-cart">No orders yet</td></tr>';
        return;
    }
    
    ordersBody.innerHTML = '';
    orders.forEach(order => {
        const orderDate = new Date(order.orderDate);
        const formattedDate = orderDate.toLocaleDateString('en-IN');
        const formattedTime = orderDate.toLocaleTimeString('en-IN');
        const totalItems = order.items.reduce((sum, item) => sum + item.quantity, 0);
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${order.orderNumber}</strong></td>
            <td>${formattedDate}<br><small>${formattedTime}</small></td>
            <td>${totalItems} items</td>
            <td>₹${order.totalAmount.toFixed(2)}</td>
            <td>₹${order.paidAmount.toFixed(2)}</td>
            <td>₹${order.change.toFixed(2)}</td>
            <td><span class="status-badge status-${order.paymentStatus.toLowerCase()}">${order.paymentStatus}</span></td>
            <td><button class="view-details-btn" onclick='viewOrderDetails(${JSON.stringify(order)})'>View Details</button></td>
        `;
        ordersBody.appendChild(row);
    });
}

// Update order statistics
function updateOrderStats(orders) {
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    const totalItemsSold = orders.reduce((sum, order) => {
        return sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0);
    }, 0);
    
    document.getElementById('totalOrders').textContent = totalOrders;
    document.getElementById('totalRevenue').textContent = `₹${totalRevenue.toFixed(2)}`;
    document.getElementById('totalItemsSold').textContent = totalItemsSold;
}

// View order details in modal
function viewOrderDetails(order) {
    const modal = document.getElementById('orderModal');
    const detailsDiv = document.getElementById('orderDetails');
    
    const orderDate = new Date(order.orderDate);
    const formattedDate = orderDate.toLocaleDateString('en-IN', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    });
    const formattedTime = orderDate.toLocaleTimeString('en-IN');
    
    let itemsHTML = `
        <table class="order-items-table">
            <thead>
                <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Quantity</th>
                    <th>Subtotal</th>
                </tr>
            </thead>
            <tbody>
    `;
    
    order.items.forEach(item => {
        itemsHTML += `
            <tr>
                <td>${item.name}</td>
                <td><span class="category-badge category-${item.category}">${item.category}</span></td>
                <td>₹${item.price.toFixed(2)}</td>
                <td>${item.quantity}</td>
                <td>₹${item.subtotal.toFixed(2)}</td>
            </tr>
        `;
    });
    
    itemsHTML += `
            </tbody>
        </table>
    `;
    
    detailsDiv.innerHTML = `
        <div class="order-detail-section">
            <h3>Order Information</h3>
            <div class="order-info">
                <div class="order-info-item">
                    <strong>Order Number</strong>
                    <span>${order.orderNumber}</span>
                </div>
                <div class="order-info-item">
                    <strong>Date</strong>
                    <span>${formattedDate}</span>
                </div>
                <div class="order-info-item">
                    <strong>Time</strong>
                    <span>${formattedTime}</span>
                </div>
                <div class="order-info-item">
                    <strong>Status</strong>
                    <span class="status-badge status-${order.paymentStatus.toLowerCase()}">${order.paymentStatus}</span>
                </div>
            </div>
        </div>
        
        <div class="order-detail-section">
            <h3>Ordered Items (${order.items.length} products)</h3>
            ${itemsHTML}
        </div>
        
        <div class="payment-summary">
            <h3>Payment Summary</h3>
            <div class="payment-summary-row">
                <span>Subtotal:</span>
                <span>₹${order.totalAmount.toFixed(2)}</span>
            </div>
            <div class="payment-summary-row">
                <span>Paid Amount:</span>
                <span>₹${order.paidAmount.toFixed(2)}</span>
            </div>
            <div class="payment-summary-row">
                <span>Change Returned:</span>
                <span>₹${order.change.toFixed(2)}</span>
            </div>
        </div>
    `;
    
    modal.style.display = 'block';
}

// Close order modal
function closeOrderModal() {
    document.getElementById('orderModal').style.display = 'none';
}

// Close modal when clicking outside
window.onclick = function(event) {
    const orderModal = document.getElementById('orderModal');
    const editModal = document.getElementById('editModal');
    if (event.target === orderModal) {
        orderModal.style.display = 'none';
    }
    if (event.target === editModal) {
        editModal.style.display = 'none';
    }
}

// Open edit product modal
function openEditModal(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    document.getElementById('editProductId').value = product.id;
    document.getElementById('editProductName').value = product.name;
    document.getElementById('editProductCategory').value = product.category;
    document.getElementById('editProductPrice').value = product.price;
    document.getElementById('editProductStock').value = product.stock;
    
    document.getElementById('editModal').style.display = 'block';
}

// Close edit modal
function closeEditModal() {
    document.getElementById('editModal').style.display = 'none';
}

// Save edited product
async function saveEditedProduct() {
    const productId = parseInt(document.getElementById('editProductId').value);
    const name = document.getElementById('editProductName').value.trim();
    const category = document.getElementById('editProductCategory').value;
    const price = parseFloat(document.getElementById('editProductPrice').value);
    const stock = parseInt(document.getElementById('editProductStock').value);
    
    // Validation
    if (!name || !category || !price || !stock) {
        alert('Please fill in all fields!');
        return;
    }
    
    if (price <= 0) {
        alert('Price must be greater than 0!');
        return;
    }
    
    if (stock < 0) {
        alert('Stock cannot be negative!');
        return;
    }
    
    try {
        const response = await fetch(`/api/products/${productId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                name: name,
                category: category,
                price: price,
                stock: stock
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            closeEditModal();
            
            // Reload products from database
            await loadProductsFromDB();
            
            // Update cart if product is in cart
            const cartItem = cart.find(item => item.id === productId);
            if (cartItem) {
                cartItem.name = name;
                cartItem.category = category;
                cartItem.price = price;
                cartItem.maxStock = stock;
                updateCart();
            }
            
            alert('Product updated successfully!');
        } else {
            alert('Failed to update product: ' + data.message);
        }
    } catch (error) {
        console.error('Error updating product:', error);
        alert('Error updating product. Please try again.');
    }
}