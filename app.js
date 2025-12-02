// Use backend API URL - defaults to localhost:3000 if frontend is served separately
// If frontend is served by the backend (port 3000), use same origin, otherwise use localhost:3000
const API_BASE_URL = window.location.port === '3000' || window.location.port === '' 
  ? `${window.location.origin}/api` 
  : 'http://localhost:3000/api';
const statusOptions = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

const state = {
  products: [],
  suppliers: [],
  orders: [],
};

const elements = {
  tabs: document.querySelectorAll('.tab'),
  panels: document.querySelectorAll('.panel'),
  toast: document.getElementById('toast'),
  // forms
  productForm: document.getElementById('product-form'),
  supplierForm: document.getElementById('supplier-form'),
  orderForm: document.getElementById('order-form'),
  // tables
  productTableBody: document.getElementById('product-table-body'),
  supplierTableBody: document.getElementById('supplier-table-body'),
  orderTableBody: document.getElementById('order-table-body'),
  // counts
  productCount: document.getElementById('product-count'),
  supplierCount: document.getElementById('supplier-count'),
  orderCount: document.getElementById('order-count'),
  // filters
  productSearch: document.getElementById('product-search'),
  supplierSearch: document.getElementById('supplier-search'),
  orderStatusFilter: document.getElementById('order-status-filter'),
  // order form helpers
  orderItemsContainer: document.getElementById('order-items-container'),
  orderItemTemplate: document.getElementById('order-item-template'),
  orderSupplierSelect: document.getElementById('order-supplier'),
  addOrderItemBtn: document.getElementById('add-order-item'),
};

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

function showToast(message, type = 'success') {
  if (!elements.toast) return;
  elements.toast.textContent = message;
  if (type === 'error') {
    elements.toast.style.background = 'linear-gradient(135deg, var(--danger) 0%, var(--rose) 100%)';
    elements.toast.setAttribute('data-type', 'error');
  } else {
    elements.toast.style.background = 'linear-gradient(135deg, var(--success) 0%, var(--teal) 100%)';
    elements.toast.removeAttribute('data-type');
  }
  elements.toast.classList.add('show');
  setTimeout(() => elements.toast.classList.remove('show'), 2500);
}

async function request(path, options = {}) {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({}));
      throw new Error(error.error || `Request failed: ${res.status} ${res.statusText}`);
    }
    return res.json();
  } catch (error) {
    // Handle network errors (CORS, connection refused, etc.)
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(`Cannot connect to API at ${API_BASE_URL}. Make sure the backend server is running on port 3000.`);
    }
    throw error;
  }
}

async function fetchProducts(search = '') {
  const query = new URLSearchParams({ limit: 50 });
  if (search) query.set('search', search);
  const data = await request(`/products?${query.toString()}`);
  state.products = data.products;
  renderProducts();
  populateProductOptions();
}

async function fetchSuppliers(search = '') {
  const query = new URLSearchParams({ limit: 50 });
  if (search) query.set('search', search);
  const data = await request(`/suppliers?${query.toString()}`);
  state.suppliers = data.suppliers;
  renderSuppliers();
  populateSupplierOptions();
}

async function fetchOrders() {
  const query = new URLSearchParams({ limit: 50, sortOrder: 'desc' });
  if (elements.orderStatusFilter.value) {
    query.set('status', elements.orderStatusFilter.value);
  }
  const data = await request(`/orders?${query.toString()}`);
  state.orders = data.orders;
  renderOrders();
}

function renderProducts() {
  elements.productCount.textContent = `${state.products.length} item${state.products.length === 1 ? '' : 's'}`;
  elements.productTableBody.innerHTML = state.products
    .map(
      (product) => `
      <tr>
        <td>${product.sku}</td>
        <td>${product.name}</td>
        <td>${currency.format(product.price)}</td>
        <td>${product.stock}</td>
        <td>
          <div class="table-actions">
            <button data-action="edit-product" data-id="${product._id}">Edit</button>
            <button class="danger" data-action="delete-product" data-id="${product._id}">Delete</button>
          </div>
        </td>
      </tr>
    `,
    )
    .join('');
}

function renderSuppliers() {
  elements.supplierCount.textContent = `${state.suppliers.length} supplier${state.suppliers.length === 1 ? '' : 's'}`;
  elements.supplierTableBody.innerHTML = state.suppliers
    .map(
      (supplier) => `
      <tr>
        <td>${supplier.name}</td>
        <td>${supplier.contact?.email ?? '—'}</td>
        <td>${supplier.contact?.phone ?? '—'}</td>
        <td>
          <div class="table-actions">
            <button class="danger" data-action="delete-supplier" data-id="${supplier._id}">Delete</button>
          </div>
        </td>
      </tr>
    `,
    )
    .join('');
}

function renderOrders() {
  elements.orderCount.textContent = `${state.orders.length} order${state.orders.length === 1 ? '' : 's'}`;
  elements.orderTableBody.innerHTML = state.orders
    .map((order) => {
      const items = order.items
        .map((item) => `${item.productId?.name ?? 'Unknown'} × ${item.qty}`)
        .join('<br>');

      const options = statusOptions
        .map(
          (status) =>
            `<option value="${status}" ${order.status === status ? 'selected' : ''}>${status}</option>`,
        )
        .join('');

      return `
      <tr>
        <td>${order._id.slice(-6)}</td>
        <td>${order.supplierId?.name ?? '—'}</td>
        <td>
          <select data-action="update-order-status" data-id="${order._id}">
            ${options}
          </select>
        </td>
        <td>${items || '—'}</td>
        <td>${currency.format(order.totalAmount || 0)}</td>
        <td>
          <div class="table-actions">
            <button data-action="process-order" data-id="${order._id}">Process</button>
            <button class="danger" data-action="delete-order" data-id="${order._id}">Delete</button>
          </div>
        </td>
      </tr>
    `;
    })
    .join('');
}

function populateSupplierOptions() {
  elements.orderSupplierSelect.innerHTML = `<option value="">Select supplier...</option>` +
    state.suppliers
      .map((supplier) => `<option value="${supplier._id}">${supplier.name}</option>`)
      .join('');
}

function populateProductOptions() {
  const options = `<option value="">Select product...</option>` +
    state.products.map((product) => `<option value="${product._id}">${product.name} (${product.sku})</option>`).join('');
  [...elements.orderItemsContainer.querySelectorAll('select[name="productId"]')].forEach((select) => {
    const current = select.value;
    select.innerHTML = options;
    if (current) select.value = current;
  });
}

function addOrderItemRow() {
  const fragment = elements.orderItemTemplate.content.cloneNode(true);
  const row = fragment.querySelector('.order-item-row');
  const select = row.querySelector('select[name="productId"]');
  const removeButton = row.querySelector('[data-action="remove-item"]');

  select.innerHTML = `<option value="">Select product...</option>` +
    state.products.map((product) => `<option value="${product._id}">${product.name} (${product.sku})</option>`).join('');

  removeButton.addEventListener('click', () => {
    row.remove();
    ensureAtLeastOneItem();
  });

  elements.orderItemsContainer.appendChild(row);
}

function ensureAtLeastOneItem() {
  if (!elements.orderItemsContainer.children.length) {
    addOrderItemRow();
  }
}

elements.addOrderItemBtn.addEventListener('click', () => addOrderItemRow());

elements.tabs.forEach((tab) =>
  tab.addEventListener('click', () => {
    elements.tabs.forEach((btn) => btn.classList.remove('active'));
    elements.panels.forEach((panel) => panel.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.tab).classList.add('active');
  }),
);

elements.productForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(event.target);
  const payload = Object.fromEntries(formData.entries());
  payload.price = Number(payload.price);
  payload.stock = Number(payload.stock);

  const id = event.target.dataset.id;
  try {
    if (id) {
      await request(`/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Product updated');
    } else {
      await request(`/products`, { method: 'POST', body: JSON.stringify(payload) });
      showToast('Product created');
    }
    event.target.reset();
    delete event.target.dataset.id;
    await fetchProducts(elements.productSearch.value.trim());
  } catch (error) {
    showToast(error.message, 'error');
  }
});

elements.productForm.addEventListener('reset', () => {
  delete elements.productForm.dataset.id;
});

elements.productTableBody.addEventListener('click', async (event) => {
  const action = event.target.dataset.action;
  const id = event.target.dataset.id;
  if (!action || !id) return;

  if (action === 'edit-product') {
    const product = state.products.find((item) => item._id === id);
    if (!product) return;
    elements.productForm.dataset.id = id;
    elements.productForm.sku.value = product.sku;
    elements.productForm.name.value = product.name;
    elements.productForm.price.value = product.price;
    elements.productForm.stock.value = product.stock;
    showToast('Loaded product for editing');
  }

  if (action === 'delete-product') {
    if (!confirm('Delete this product?')) return;
    try {
      await request(`/products/${id}`, { method: 'DELETE' });
      showToast('Product deleted');
      await fetchProducts(elements.productSearch.value.trim());
    } catch (error) {
      showToast(error.message, 'error');
    }
  }
});

elements.supplierForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(event.target);
  const payload = {
    name: formData.get('name'),
    contact: {
      email: formData.get('email'),
      phone: formData.get('phone'),
      address: formData.get('address'),
    },
  };

  try {
    await request(`/suppliers`, { method: 'POST', body: JSON.stringify(payload) });
    showToast('Supplier saved');
    event.target.reset();
    await fetchSuppliers(elements.supplierSearch.value.trim());
  } catch (error) {
    showToast(error.message, 'error');
  }
});

elements.supplierTableBody.addEventListener('click', async (event) => {
  const action = event.target.dataset.action;
  const id = event.target.dataset.id;
  if (action !== 'delete-supplier' || !id) return;
  if (!confirm('Delete this supplier?')) return;
  try {
    await request(`/suppliers/${id}`, { method: 'DELETE' });
    showToast('Supplier deleted');
    await fetchSuppliers(elements.supplierSearch.value.trim());
  } catch (error) {
    showToast(error.message, 'error');
  }
});

elements.orderForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(event.target);
  const items = Array.from(elements.orderItemsContainer.children).map((row) => {
    const productId = row.querySelector('select[name="productId"]').value;
    const qty = Number(row.querySelector('input[name="qty"]').value);
    const price = Number(row.querySelector('input[name="price"]').value);
    return { productId, qty, price };
  });

  if (!items.length || items.some((item) => !item.productId)) {
    showToast('Each order item must include a product', 'error');
    return;
  }

  const payload = {
    supplierId: formData.get('supplierId'),
    items,
  };

  try {
    await request(`/orders`, { method: 'POST', body: JSON.stringify(payload) });
    showToast('Order created');
    event.target.reset();
    elements.orderItemsContainer.innerHTML = '';
    ensureAtLeastOneItem();
    await fetchOrders();
  } catch (error) {
    showToast(error.message, 'error');
  }
});

elements.orderTableBody.addEventListener('change', async (event) => {
  const action = event.target.dataset.action;
  const id = event.target.dataset.id;
  if (action !== 'update-order-status' || !id) return;
  try {
    await request(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: event.target.value }),
    });
    showToast('Order status updated');
    await fetchOrders();
  } catch (error) {
    showToast(error.message, 'error');
  }
});

elements.orderTableBody.addEventListener('click', async (event) => {
  const action = event.target.dataset.action;
  const id = event.target.dataset.id;
  if (!action || !id) return;

  if (action === 'process-order') {
    try {
      await request(`/orders/${id}/process`, { method: 'POST' });
      showToast('Order processed');
      await Promise.all([fetchOrders(), fetchProducts()]);
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  if (action === 'delete-order') {
    if (!confirm('Delete this order?')) return;
    try {
      await request(`/orders/${id}`, { method: 'DELETE' });
      showToast('Order deleted');
      await fetchOrders();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }
});

function debounce(fn, delay = 400) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

elements.productSearch.addEventListener(
  'input',
  debounce((event) => fetchProducts(event.target.value.trim())),
);

elements.supplierSearch.addEventListener(
  'input',
  debounce((event) => fetchSuppliers(event.target.value.trim())),
);

elements.orderStatusFilter.addEventListener('change', () => fetchOrders());

document.querySelectorAll('[data-action="refresh-products"]').forEach((btn) =>
  btn.addEventListener('click', () => fetchProducts(elements.productSearch.value.trim())),
);
document.querySelectorAll('[data-action="refresh-suppliers"]').forEach((btn) =>
  btn.addEventListener('click', () => fetchSuppliers(elements.supplierSearch.value.trim())),
);
document.querySelectorAll('[data-action="refresh-orders"]').forEach((btn) =>
  btn.addEventListener('click', () => fetchOrders()),
);

async function init() {
  ensureAtLeastOneItem();
  try {
    await Promise.all([fetchProducts(), fetchSuppliers()]);
    await fetchOrders();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

init();

