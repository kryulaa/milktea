const state = { products: [], cart: [], orderType: 'Dine In', modalProduct: null, size: 'S', multiplier: 1, qty: 1 };

document.addEventListener('DOMContentLoaded', () => kiosk.fetchProducts());

const kiosk = {
    goToStep: (stepId) => {
        const allSteps = document.querySelectorAll('.step');
        allSteps.forEach(step => {
            if (step.id === stepId) {
                step.classList.remove('hidden');
                setTimeout(() => step.classList.add('active'), 10);
            } else {
                step.classList.remove('active');
                setTimeout(() => {
                    if (!step.classList.contains('active')) step.classList.add('hidden');
                }, 400);
            }
        });
    },

    selectType: (t) => { state.orderType = t; kiosk.goToStep('step-menu'); },

    fetchProducts: async () => {
        const { data } = await supabase.from('products').select('*');
        if (data) { state.products = data; kiosk.renderGrid(data); }
    },

    renderGrid: (data) => {
        document.getElementById('product-grid').innerHTML = data.map(p => `
            <div class="card" onclick="kiosk.openModal(${p.id})">
                <img src="${p.image_url || 'assets/default.png'}" onerror="this.src='https://via.placeholder.com/150'">
                <h3>${p.name}</h3>
                <div class="price">₱${p.price}</div>
            </div>
        `).join('');
    },

    filter: (cat) => {
        if(cat === 'All') kiosk.renderGrid(state.products);
        else kiosk.renderGrid(state.products.filter(p => p.category === cat));
    },

    openModal: (id) => {
        state.modalProduct = state.products.find(p => p.id === id);
        state.qty = 1; state.size = 'S'; state.multiplier = 1;
        document.getElementById('modal-title').innerText = state.modalProduct.name;
        document.getElementById('modal-qty').innerText = 1;
        kiosk.calcPrice();
        ui.toggleModal('product-modal', true);
    },

    setSize: (s, m) => { state.size = s; state.multiplier = m; kiosk.calcPrice(); },
    updateQty: (n) => { if (state.qty + n > 0) { state.qty += n; document.getElementById('modal-qty').innerText = state.qty; kiosk.calcPrice(); } },
    calcPrice: () => { document.getElementById('modal-price').innerText = (state.modalProduct.price * state.multiplier * state.qty).toFixed(2); },

    addToCart: () => {
        state.cart.push({ ...state.modalProduct, price: state.modalProduct.price * state.multiplier, qty: state.qty, size: state.size });
        kiosk.updateCartUI();
        ui.toggleModal('product-modal', false);
    },

    updateCartUI: () => {
        const total = state.cart.reduce((sum, i) => sum + (i.price * i.qty), 0);
        document.getElementById('cart-count').innerText = state.cart.length;
        document.getElementById('cart-total').innerText = total.toFixed(2);
        
        document.getElementById('cart-list').innerHTML = state.cart.map(i => `
            <div style="display:flex; justify-content:space-between; padding:10px 0; border-bottom:1px dashed #eee;">
                <div><b>${i.qty}x</b> ${i.name} (${i.size})</div>
                <div>₱${(i.price * i.qty).toFixed(2)}</div>
            </div>
        `).join('');
        
        if(state.cart.length > 0) {
            const fab = document.getElementById('fab-cart') || document.getElementById('fab-btn'); // Handle both ID versions
            if(fab) {
                fab.classList.remove('hidden');
                setTimeout(() => fab.classList.add('visible'), 10);
            }
        }
    },

    submitOrder: async () => {
        const name = document.getElementById('customer-name').value;
        if(!name) return ui.toast("Enter name");
        const total = state.cart.reduce((sum, i) => sum + (i.price * i.qty), 0);
        
        const { data, error } = await supabase.from('orders').insert({
            customer_name: name, total_amount: total, items: state.cart, order_type: state.orderType, status: 'pending'
        }).select();

        if(data && data.length > 0) {
            document.getElementById('success-id').innerText = data[0].id;
            ui.toggleModal('success-screen', true);
            state.cart = [];
            document.getElementById('customer-name').value = '';
        } else {
            ui.toast("Error placing order");
            console.error(error);
        }
    }
};

const ui = {
    toggleModal: (id, show) => { document.getElementById(id).classList[show ? 'remove' : 'add']('hidden'); },
    closeModal: () => document.getElementById('product-modal').classList.add('hidden'),
    toast: (msg) => {
        const d = document.createElement('div'); d.className='toast'; d.innerText=msg;
        document.getElementById('toast-container').appendChild(d); setTimeout(()=>d.remove(), 2000);
    }
};