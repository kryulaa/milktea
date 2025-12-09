document.addEventListener('DOMContentLoaded', () => {
    admin.fetchOrders();
    admin.fetchMenu();
    
    // Realtime Listener
    supabase.channel('public:orders')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
            admin.fetchOrders();
        })
        .subscribe();
});

const admin = {
    // 1. TABS
    showTab: (id) => {
        document.querySelectorAll('section').forEach(el => el.classList.add('hidden'));
        document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
        document.getElementById(id).classList.remove('hidden');
        
        const btns = document.querySelectorAll('.nav-btn');
        if(id === 'tab-orders') btns[0].classList.add('active');
        if(id === 'tab-menu') btns[1].classList.add('active');
    },

    // 2. ORDERS
    fetchOrders: async () => {
        const { data } = await supabase
            .from('orders')
            .select('*')
            .neq('status', 'completed')
            .neq('status', 'cancelled')
            .order('created_at', { ascending: true });

        const grid = document.getElementById('orders-grid');

        if (!data || data.length === 0) {
            grid.innerHTML = '<p style="color:#777;">No active orders.</p>';
            return;
        }

        grid.innerHTML = data.map(o => {
            const items = (typeof o.items === 'string') ? JSON.parse(o.items) : o.items;
            const itemsHtml = items.map(i => {
                let typeLabel = "";
                if (i.type === 'Take Out') typeLabel = " (To Go)";
                return `<div><b>${i.qty}x</b> ${i.name} <small>(${i.size})${typeLabel}</small></div>`;
            }).join('');
            
            return `
            <div class="order-card">
                <div class="order-header">
                    <span>#${o.id} ${o.customer_name}</span>
                    <span class="order-type-badge">${o.order_type}</span>
                </div>
                <div class="order-items">${itemsHtml}</div>
                <div class="order-actions">
                    <button class="btn-action btn-complete" onclick="admin.updateStatus(${o.id}, 'completed')">Complete</button>
                    <button class="btn-action btn-cancel" onclick="admin.updateStatus(${o.id}, 'cancelled')">Cancel</button>
                </div>
            </div>`;
        }).join('');
    },

    updateStatus: async (id, status) => {
        await supabase.from('orders').update({ status: status }).eq('id', id);
    },

    // 3. MENU MANAGEMENT
    fetchMenu: async () => {
        const { data } = await supabase.from('products').select('*').order('name');
        const list = document.getElementById('menu-list');
        admin.products = data; 

        const fallbackImg = 'https://cdn-icons-png.flaticon.com/512/751/751621.png';

        list.innerHTML = data.map(p => {
            const imgUrl = (p.image_url && p.image_url.trim() !== "") ? p.image_url : fallbackImg;

            return `
            <tr>
                <td>
                    <img src="${imgUrl}" 
                         alt="img"
                         onerror="this.onerror=null; this.src='${fallbackImg}';">
                    <b>${p.name}</b>
                </td>
                <td>₱${p.price}</td>
                <td class="action-cell">
                    <button class="btn-edit" onclick="admin.editProduct(${p.id})">Edit</button>
                    <button class="btn-delete" onclick="admin.deleteProduct(${p.id})">Delete</button>
                </td>
            </tr>
            `;
        }).join('');
    },

    saveProduct: async () => {
        const id = document.getElementById('edit-id').value;
        const name = document.getElementById('p-name').value;
        const price = document.getElementById('p-price').value;
        const img = document.getElementById('p-img').value;

        if(!name || !price) return alert("Name and Price are required.");

        const productData = { name, price, image_url: img };

        let error;
        if(id) {
            const { error: err } = await supabase.from('products').update(productData).eq('id', id);
            error = err;
        } else {

            const { error: err } = await supabase.from('products').insert(productData);
            error = err;
        }

        if(error) alert("Error saving product: " + error.message);
        else {
            admin.resetForm();
            admin.fetchMenu();
        }
    },

    editProduct: (id) => {
        const p = admin.products.find(x => x.id === id);
        document.getElementById('edit-id').value = p.id;
        document.getElementById('p-name').value = p.name;
        document.getElementById('p-price').value = p.price;
        document.getElementById('p-img').value = p.image_url;

        document.getElementById('save-btn').innerText = "Update";
        document.getElementById('cancel-edit').classList.remove('hidden');
    },

    deleteProduct: async (id) => {
        if(confirm("Delete this item?")) {
            await supabase.from('products').delete().eq('id', id);
            admin.fetchMenu();
        }
    },

    resetForm: () => {
        document.getElementById('edit-id').value = '';
        document.getElementById('p-name').value = '';
        document.getElementById('p-price').value = '';
        document.getElementById('p-img').value = '';
        document.getElementById('save-btn').innerText = "+ Add Product";
        document.getElementById('cancel-edit').classList.add('hidden');
    }
};