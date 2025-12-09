const state = {
    products: [],
    cart: [],
    tempProduct: null,
    tempSize: 'M',
    tempQty: 1,
    tempMult: 1,
    tempType: 'Dine In',
    editingIndex: null
};

document.addEventListener('DOMContentLoaded', () => {
    pos.fetchProducts();
    document.getElementById('rec-date').innerText = new Date().toLocaleDateString();
});

const pos = {
    // --- FETCH & RENDER ---
    fetchProducts: async () => {
        const { data, error } = await supabase.from('products').select('*');
        if (data) {
            state.products = data;
            pos.renderGrid(data);
        } else {
            ui.showToast("Error loading menu: " + (error?.message || "Unknown error"), "error");
        }
    },

    renderGrid: (data) => {
        const fallbackImg = 'https://cdn-icons-png.flaticon.com/512/3081/3081162.png';
        document.getElementById('product-grid').innerHTML = data.map(p => {
            const img = p.image_url && p.image_url.length > 5 ? p.image_url : fallbackImg;
            return `
            <div class="card" onclick="pos.openOptions(${p.id})">
                <img src="${img}" onerror="this.src='${fallbackImg}'">
                <h4>${p.name}</h4>
                <div class="price">₱${p.price}</div>
            </div>`;
        }).join('');
    },

    filterSearch: () => {
        const q = document.getElementById('search-input').value.toLowerCase();
        pos.renderGrid(state.products.filter(p => p.name.toLowerCase().includes(q)));
    },

    // --- OPTIONS MODAL ---
    openOptions: (id, editIndex = null) => {
        let product, qty, size, mult, type;

        if (editIndex !== null) {
            const item = state.cart[editIndex];
            product = state.products.find(p => p.name === item.name); 
            if (!product) return; // Guard clause
            qty = item.qty;
            size = item.size;
            mult = size === 'M' ? 1 : 1.2;
            type = item.type;
            state.editingIndex = editIndex;
        } else {
            product = state.products.find(p => p.id === id);
            qty = 1; size = 'M'; mult = 1; 
            type = 'Dine In';
            state.editingIndex = null;
        }

        state.tempProduct = product;
        state.tempQty = qty;
        state.tempSize = size;
        state.tempMult = mult;
        state.tempType = type;
        
        document.getElementById('opt-title').innerText = product.name + (state.editingIndex !== null ? " (Editing)" : "");
        document.getElementById('opt-qty').innerText = qty;
        pos.updateOptPrice();
        
        // Reset and set active size button
        document.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('active'));
        Array.from(document.querySelectorAll('.opt-btn')).find(b => b.innerText === size)?.classList.add('active');

        // Set Type buttons
        document.getElementById('btn-dine').classList.remove('active');
        document.getElementById('btn-take').classList.remove('active');
        if(type === 'Dine In') document.getElementById('btn-dine').classList.add('active');
        else document.getElementById('btn-take').classList.add('active');
        
        const confirmBtn = document.querySelector('.btn-confirm');
        confirmBtn.innerHTML = state.editingIndex !== null ? 
            `Save Changes - ₱<span id="opt-price"></span>` : 
            `Add to Order - ₱<span id="opt-price"></span>`;
            
        pos.updateOptPrice(); // Update price inside button
        ui.openModal('product-modal');
    },

    setSize: (s, m) => {
        state.tempSize = s; 
        state.tempMult = m;
        
        // Visual update for buttons
        document.querySelectorAll('.opt-btn').forEach(b => {
           if(b.innerText === s) b.classList.add('active');
           else if(['M','L'].includes(b.innerText)) b.classList.remove('active');
        });
        pos.updateOptPrice();
    },

    setQty: (n) => {
        if (state.tempQty + n > 0) {
            state.tempQty += n;
            document.getElementById('opt-qty').innerText = state.tempQty;
            pos.updateOptPrice();
        }
    },

    setTempType: (t) => {
        state.tempType = t;
        if(t === 'Dine In') {
            document.getElementById('btn-dine').classList.add('active');
            document.getElementById('btn-take').classList.remove('active');
        } else {
            document.getElementById('btn-take').classList.add('active');
            document.getElementById('btn-dine').classList.remove('active');
        }
    },

    updateOptPrice: () => {
        const total = (state.tempProduct.price * state.tempMult) * state.tempQty;
        const priceEl = document.getElementById('opt-price');
        if(priceEl) priceEl.innerText = total.toFixed(2);
    },

    confirmAdd: () => {
        const newItem = {
            id: state.tempProduct.id,
            name: state.tempProduct.name,
            price: state.tempProduct.price * state.tempMult,
            qty: state.tempQty,
            size: state.tempSize,
            type: state.tempType
        };

        if (state.editingIndex !== null) {
            state.cart[state.editingIndex] = newItem;
            ui.showToast("Item updated successfully", "success");
            state.editingIndex = null;
        } else {
            state.cart.push(newItem);
            ui.showToast("Item added to cart", "success");
        }

        pos.renderCart();
        ui.closeModal('product-modal');
    },

    // --- CART LOGIC ---
    toggleItemType: (index) => {
        const item = state.cart[index];
        item.type = item.type === 'Dine In' ? 'Take Out' : 'Dine In';
        pos.renderCart();
    },

    renderCart: () => {
        const list = document.getElementById('cart-list');
        let total = 0;
        
        list.innerHTML = state.cart.map((item, i) => {
            total += (item.price * item.qty);
            const isTakeOut = item.type === 'Take Out';
            const iconClass = isTakeOut ? 'bx-shopping-bag' : 'bx-dish';
            const btnClass = isTakeOut ? 'take-out' : 'dine-in';
            const label = isTakeOut ? 'To Go' : 'Dine In';

            return `
            <div class="cart-item">
                <div>
                    <div class="cart-item-header">
                        <button class="type-toggle ${btnClass}" onclick="pos.toggleItemType(${i})" title="Switch Type">
                            <i class='bx ${iconClass}'></i> ${label}
                        </button>
                        <span><b>${item.qty}</b> ${item.name} (${item.size})</span>
                    </div>
                </div>
                <div style="display:flex; gap:10px; align-items:center; margin-top:5px;">
                    ₱${(item.price * item.qty).toFixed(2)}
                    <i class='bx bxs-pencil' style="cursor:pointer; color:var(--primary); font-size:1.1rem;" onclick="pos.openOptions(null, ${i})"></i>
                    <i class='bx bx-trash' style="cursor:pointer; color:var(--red); font-size:1.1rem;" onclick="pos.removeItem(${i})"></i>
                </div>
            </div>`;
        }).join('');

        document.getElementById('cart-total').innerText = '₱' + total.toFixed(2);
    },

    removeItem: (i) => { 
        if(confirm("Remove item?")) {
            state.cart.splice(i, 1); 
            pos.renderCart(); 
        }
    },
    
    clearCart: () => { 
        if(state.cart.length > 0 && confirm("Clear entire order?")) {
            state.cart = []; 
            pos.renderCart(); 
        }
    },

    // --- PAYMENT & DATABASE LOGIC ---
    processPayment: async () => {
        // 1. Check Empty Cart
        if (state.cart.length === 0) {
            ui.showToast("Cart is empty. Add items to charge.", "error");
            return;
        }

        // 2. Validate Name
        const nameInput = document.getElementById('customer-name');
        const name = nameInput.value.trim();

        if (!name) {
            ui.showToast("Customer Name is Required", "error");
            nameInput.focus();
            nameInput.style.border = "2px solid #ef5350";
            return;
        }
        nameInput.style.border = "1px solid #ddd"; 

        // 3. Calculate Totals and Determine Order Type
        const total = state.cart.reduce((sum, i) => sum + (i.price * i.qty), 0);
        let hasDine = state.cart.some(i => i.type === 'Dine In');
        let hasTake = state.cart.some(i => i.type === 'Take Out');
        let finalType = (hasDine && hasTake) ? 'Mixed' : (hasDine ? 'Dine In' : 'Take Out');

        // 4. Save to Database (Status: Pending)
        const { data, error } = await supabase.from('orders').insert({
            customer_name: name,
            total_amount: total,
            items: state.cart,
            order_type: finalType,
            status: 'pending' 
        }).select();

        // 5. Handle Response
        if (data && data.length > 0) {
            ui.showToast("Order Placed Successfully!", "success");
            pos.generateReceipt(data[0]);
        } else {
            ui.showToast("Database Error: " + (error ? error.message : "Failed to save order."), "error");
        }
    },

    generateReceipt: (order) => {
        const today = new Date();
        document.getElementById('rec-date').innerText = today.toLocaleDateString();
        document.getElementById('rec-time').innerText = today.toLocaleTimeString();
        document.getElementById('rec-id').innerText = order.id;
        document.getElementById('rec-name').innerText = order.customer_name;
        document.getElementById('rec-total').innerText = order.total_amount.toFixed(2);

        document.getElementById('rec-items').innerHTML = state.cart.map(i => {
            let typeLabel = "";
            if (i.type === 'Take Out') typeLabel = " (To Go)";
            return `
            <div class="rec-item">
                <span>${i.qty} x ${i.name} (${i.size})${typeLabel}</span>
                <span>${(i.price * i.qty).toFixed(2)}</span>
            </div>
            `;
        }).join('');

        ui.openModal('receipt-modal');
    },

    finishOrder: () => {
        ui.closeModal('receipt-modal');
        document.getElementById('customer-name').value = '';
        state.cart = [];
        pos.renderCart();
    }
};

const ui = {
    openModal: (id) => document.getElementById(id).classList.remove('hidden'),
    closeModal: (id) => document.getElementById(id).classList.add('hidden'),
    
    showToast: (msg, type) => {
        const container = document.getElementById('toast-container');
        if(!container) return;

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        let icon = type === 'success' ? "<i class='bx bx-check-circle'></i>" : "<i class='bx bx-error-circle'></i>";
        toast.innerHTML = `${icon} <span>${msg}</span>`;
        
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
};