/* KasirApp - simple POS desktop app (Tauri) */
(() => {
  'use strict';

  // ---------- Utilities ----------
  const fmtRp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const todayISO = () => {
    const d = new Date();
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
  };
  const nowStr = () => {
    const d = new Date();
    return d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  };
  const uid = () => 'TRX-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const skuGen = () => 'SKU-' + Math.random().toString(36).slice(2, 7).toUpperCase();
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const $ = (id) => document.getElementById(id);

  function toast(msg, isError = false) {
    const el = $('toast');
    el.textContent = msg;
    el.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.className = 'toast'; }, 2400);
  }

  // ---------- Storage ----------
  const KEY_PRODUCTS = 'kasir_products';
  const KEY_TX = 'kasir_transactions';
  const KEY_STORE = 'kasir_store';

  function load(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; }
    catch { return fallback; }
  }
  function save(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

  // ---------- State ----------
  let products = load(KEY_PRODUCTS, null);
  let transactions = load(KEY_TX, []);
  let storeName = load(KEY_STORE, 'Toko Saya');
  let cart = [];

  function seedProducts() {
    return [
      { id: 'p1', sku: 'SKU-001', name: 'Nasi Goreng', category: 'Makanan', price: 18000, stock: 30 },
      { id: 'p2', sku: 'SKU-002', name: 'Mie Ayam', category: 'Makanan', price: 15000, stock: 25 },
      { id: 'p3', sku: 'SKU-003', name: 'Ayam Geprek', category: 'Makanan', price: 20000, stock: 20 },
      { id: 'p4', sku: 'SKU-004', name: 'Es Teh Manis', category: 'Minuman', price: 5000, stock: 50 },
      { id: 'p5', sku: 'SKU-005', name: 'Es Jeruk', category: 'Minuman', price: 7000, stock: 40 },
      { id: 'p6', sku: 'SKU-006', name: 'Kopi Hitam', category: 'Minuman', price: 8000, stock: 35 },
      { id: 'p7', sku: 'SKU-007', name: 'Roti Bakar', category: 'Snack', price: 12000, stock: 15 },
      { id: 'p8', sku: 'SKU-008', name: 'Kentang Goreng', category: 'Snack', price: 10000, stock: 18 }
    ];
  }

  if (!products) {
    products = seedProducts();
    save(KEY_PRODUCTS, products);
  }

  function persistProducts() { save(KEY_PRODUCTS, products); }
  function persistTx() { save(KEY_TX, transactions); }
  // ---------- Navigation ----------
  const pages = ['dashboard', 'pos', 'products', 'history'];
  const titles = { dashboard: 'Dashboard', pos: 'Kasir', products: 'Produk', history: 'Riwayat Transaksi' };

  function showPage(name) {
    pages.forEach(p => {
      $('page-' + p).classList.toggle('active', p === name);
    });
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.page === name);
    });
    $('pageTitle').textContent = titles[name] || name;
    if (name === 'dashboard') renderDashboard();
    if (name === 'pos') renderPOS();
    if (name === 'products') renderProducts();
    if (name === 'history') renderHistory();
  }

  // ---------- Dashboard ----------
  function renderDashboard() {
    const today = todayISO();
    const todayTx = transactions.filter(t => t.dateISO === today);
    const todaySales = todayTx.reduce((s, t) => s + t.total, 0);
    const totalRevenue = transactions.reduce((s, t) => s + t.total, 0);
    const lowStock = products.filter(p => Number(p.stock) <= 5).length;

    $('statTodaySales').textContent = fmtRp(todaySales);
    $('statTodaySalesNote').textContent = todayTx.length + ' transaksi';
    $('statTodayCount').textContent = String(todayTx.length);
    $('statProducts').textContent = String(products.length);
    $('statLowStock').textContent = lowStock + ' stok menipis';
    $('statTotalRevenue').textContent = fmtRp(totalRevenue);

    const recent = [...transactions].slice(-8).reverse();
    const tbody = $('recentTxBody');
    if (recent.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty">Belum ada transaksi.</td></tr>';
      return;
    }
    tbody.innerHTML = recent.map(t => `
      <tr>
        <td><strong>${esc(t.id)}</strong></td>
        <td>${esc(t.timeStr)}</td>
        <td>${t.items.reduce((a,i)=>a+i.qty,0)} item</td>
        <td><span class="badge">${esc(t.paymentMethod)}</span></td>
        <td><strong>${fmtRp(t.total)}</strong></td>
      </tr>
    `).join('');
  }
  // ---------- POS ----------
  function getCategories() {
    return [...new Set(products.map(p => (p.category || 'Lainnya').trim()).filter(Boolean))].sort();
  }

  function renderPOS() {
    // categories
    const sel = $('posCategory');
    const current = sel.value || 'all';
    const cats = getCategories();
    sel.innerHTML = '<option value="all">Semua kategori</option>' +
      cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if ([...sel.options].some(o => o.value === current)) sel.value = current;
    renderPOSProducts();
    renderCart();
  }

  function renderPOSProducts() {
    const q = $('posSearch').value.trim().toLowerCase();
    const cat = $('posCategory').value;
    const grid = $('posProductGrid');
    const filtered = products.filter(p => {
      const matchQ = !q || p.name.toLowerCase().includes(q) || (p.sku||'').toLowerCase().includes(q);
      const matchCat = cat === 'all' || p.category === cat;
      return matchQ && matchCat;
    });
    if (filtered.length === 0) {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1;">Produk tidak ditemukan.</div>';
      return;
    }
    grid.innerHTML = filtered.map(p => {
      const out = Number(p.stock) <= 0;
      const low = Number(p.stock) > 0 && Number(p.stock) <= 5;
      return `
        <div class="product-card ${out ? 'out' : ''}" data-add="${esc(p.id)}">
          <div class="product-card-cat">${esc(p.category || 'Umum')}</div>
          <div class="product-card-name">${esc(p.name)}</div>
          <div class="product-card-sku">${esc(p.sku || '-')}</div>
          <div class="product-card-bottom">
            <div class="product-card-price">${fmtRp(p.price)}</div>
            <div class="product-card-stock ${low ? 'low' : ''}">${out ? 'Habis' : 'Stok: ' + p.stock}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function addToCart(productId) {
    const p = products.find(x => x.id === productId);
    if (!p) return;
    if (Number(p.stock) <= 0) { toast('Stok produk habis.', true); return; }
    const item = cart.find(c => c.productId === productId);
    if (item) {
      if (item.qty >= Number(p.stock)) { toast('Stok tidak mencukupi.', true); return; }
      item.qty += 1;
    } else {
      cart.push({ productId: p.id, name: p.name, price: Number(p.price), qty: 1 });
    }
    renderCart();
  }

  function changeQty(productId, delta) {
    const item = cart.find(c => c.productId === productId);
    if (!item) return;
    const p = products.find(x => x.id === productId);
    const newQty = item.qty + delta;
    if (newQty <= 0) {
      cart = cart.filter(c => c.productId !== productId);
    } else if (p && newQty > Number(p.stock)) {
      toast('Stok tidak mencukupi.', true);
      return;
    } else {
      item.qty = newQty;
    }
    renderCart();
  }

  function cartSubtotal() { return cart.reduce((s, i) => s + i.price * i.qty, 0); }

  function calcTotal() {
    const sub = cartSubtotal();
    const discount = Math.max(0, Number($('cartDiscount').value) || 0);
    const taxPct = Math.max(0, Number($('cartTax').value) || 0);
    const afterDiscount = Math.max(0, sub - discount);
    const tax = Math.round(afterDiscount * (taxPct / 100));
    return { sub, discount, taxPct, tax, total: afterDiscount + tax };
  }

  function renderCart() {
    const wrap = $('cartItems');
    if (cart.length === 0) {
      wrap.innerHTML = '<div class="empty-cart">Keranjang masih kosong.</div>';
    } else {
      wrap.innerHTML = cart.map(item => `
        <div class="cart-item">
          <div class="cart-item-info">
            <div class="cart-item-name">${esc(item.name)}</div>
            <div class="cart-item-price">${fmtRp(item.price)}</div>
          </div>
          <div class="cart-qty">
            <button class="qty-btn" data-qty="${esc(item.productId)}" data-delta="-1">-</button>
            <span class="qty-num">${item.qty}</span>
            <button class="qty-btn" data-qty="${esc(item.productId)}" data-delta="1">+</button>
          </div>
          <div class="cart-item-total">${fmtRp(item.price * item.qty)}</div>
        </div>
      `).join('');
    }
    const { sub, total } = calcTotal();
    $('cartSubtotal').textContent = fmtRp(sub);
    $('cartTotal').textContent = fmtRp(total);
    updateChange();
  }

  function updateChange() {
    const { total } = calcTotal();
    const method = $('paymentMethod').value;
    const cashRow = $('cashRow');
    cashRow.style.display = method === 'Tunai' ? 'flex' : 'none';
    const cash = method === 'Tunai' ? (Number($('cashReceived').value) || 0) : total;
    const change = Math.max(0, cash - total);
    $('changeAmount').textContent = fmtRp(method === 'Tunai' ? change : 0);
  }
  function checkout() {
    if (cart.length === 0) { toast('Keranjang masih kosong.', true); return; }
    const { sub, discount, taxPct, tax, total } = calcTotal();
    const method = $('paymentMethod').value;
    const cash = method === 'Tunai' ? (Number($('cashReceived').value) || 0) : total;

    if (method === 'Tunai' && cash < total) {
      toast('Uang diterima kurang dari total.', true);
      return;
    }

    // Validate stock
    for (const item of cart) {
      const p = products.find(x => x.id === item.productId);
      if (!p || Number(p.stock) < item.qty) {
        toast(`Stok "${item.name}" tidak mencukupi.`, true);
        renderPOS();
        return;
      }
    }

    // Deduct stock
    cart.forEach(item => {
      const p = products.find(x => x.id === item.productId);
      if (p) p.stock = Number(p.stock) - item.qty;
    });
    persistProducts();

    const tx = {
      id: uid(),
      dateISO: todayISO(),
      timeStr: nowStr(),
      items: cart.map(i => ({ name: i.name, price: i.price, qty: i.qty })),
      subtotal: sub,
      discount,
      taxPct,
      tax,
      total,
      paymentMethod: method,
      cashReceived: method === 'Tunai' ? cash : total,
      change: method === 'Tunai' ? Math.max(0, cash - total) : 0
    };
    transactions.push(tx);
    persistTx();

    cart = [];
    $('cartDiscount').value = 0;
    $('cartTax').value = 0;
    $('cashReceived').value = 0;
    renderPOS();
    renderDashboard();
    showReceipt(tx);
    toast('Transaksi berhasil disimpan.');
  }

  function showReceipt(tx) {
    const store = storeName;
    const itemsHtml = tx.items.map(it => `
      <div class="receipt-item">
        <div class="receipt-item-name">${esc(it.name)}</div>
        <div class="receipt-row"><span>${it.qty} x ${fmtRp(it.price)}</span><span>${fmtRp(it.qty * it.price)}</span></div>
      </div>
    `).join('');

    $('receiptContent').innerHTML = `
      <div class="receipt-center">
        <div class="receipt-title">${esc(store)}</div>
        <div class="receipt-muted">Struk Pembayaran</div>
      </div>
      <hr class="receipt-hr" />
      <div class="receipt-row"><span>No</span><span>${esc(tx.id)}</span></div>
      <div class="receipt-row"><span>Tanggal</span><span>${esc(tx.timeStr)}</span></div>
      <div class="receipt-row"><span>Metode</span><span>${esc(tx.paymentMethod)}</span></div>
      <hr class="receipt-hr" />
      ${itemsHtml}
      <hr class="receipt-hr" />
      <div class="receipt-row"><span>Subtotal</span><span>${fmtRp(tx.subtotal)}</span></div>
      <div class="receipt-row"><span>Diskon</span><span>-${fmtRp(tx.discount)}</span></div>
      <div class="receipt-row"><span>Pajak (${tx.taxPct}%)</span><span>${fmtRp(tx.tax)}</span></div>
      <div class="receipt-row receipt-total"><span>TOTAL</span><span>${fmtRp(tx.total)}</span></div>
      <div class="receipt-row"><span>Bayar</span><span>${fmtRp(tx.cashReceived)}</span></div>
      <div class="receipt-row"><span>Kembali</span><span>${fmtRp(tx.change)}</span></div>
      <hr class="receipt-hr" />
      <div class="receipt-foot">Terima kasih atas kunjungan Anda!</div>
    `;
    openModal('receiptModal');
  }
  // ---------- Products ----------
  function renderProducts() {
    const q = $('productSearch').value.trim().toLowerCase();
    const tbody = $('productTableBody');
    const filtered = products.filter(p =>
      !q || p.name.toLowerCase().includes(q) || (p.sku||'').toLowerCase().includes(q) || (p.category||'').toLowerCase().includes(q)
    );
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty">Tidak ada produk.</td></tr>';
      return;
    }
    tbody.innerHTML = filtered.map(p => {
      const low = Number(p.stock) <= 5;
      return `
        <tr>
          <td>${esc(p.sku || '-')}</td>
          <td><strong>${esc(p.name)}</strong></td>
          <td><span class="badge">${esc(p.category || '-')}</span></td>
          <td>${fmtRp(p.price)}</td>
          <td>${low ? `<span class="badge ${Number(p.stock) <= 0 ? 'red' : 'orange'}">${p.stock}</span>` : esc(String(p.stock))}</td>
          <td>
            <button class="btn btn-ghost btn-sm" data-edit-product="${esc(p.id)}">Edit</button>
            <button class="btn btn-ghost btn-sm danger" data-del-product="${esc(p.id)}">Hapus</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function openProductModal(product = null) {
    $('productModalTitle').textContent = product ? 'Edit Produk' : 'Tambah Produk';
    $('productId').value = product ? product.id : '';
    $('productName').value = product ? product.name : '';
    $('productSku').value = product ? (product.sku || '') : '';
    $('productCategory').value = product ? (product.category || '') : '';
    $('productPrice').value = product ? product.price : '';
    $('productStock').value = product ? product.stock : '';
    openModal('productModal');
  }

  function saveProduct(e) {
    e.preventDefault();
    const id = $('productId').value.trim();
    const name = $('productName').value.trim();
    const sku = $('productSku').value.trim() || skuGen();
    const category = $('productCategory').value.trim() || 'Umum';
    const price = Math.max(0, Number($('productPrice').value) || 0);
    const stock = Math.max(0, Math.floor(Number($('productStock').value) || 0));

    if (!name) { toast('Nama produk wajib diisi.', true); return; }

    if (id) {
      const p = products.find(x => x.id === id);
      if (p) Object.assign(p, { name, sku, category, price, stock });
      toast('Produk diperbarui.');
    } else {
      products.push({ id: 'p' + Date.now().toString(36), name, sku, category, price, stock });
      toast('Produk ditambahkan.');
    }
    persistProducts();
    closeModal('productModal');
    renderProducts();
    renderPOS();
    renderDashboard();
  }

  function deleteProduct(id) {
    const p = products.find(x => x.id === id);
    if (!p) return;
    showConfirm('Hapus Produk', `Hapus produk "${p.name}"?`, () => {
      products = products.filter(x => x.id !== id);
      cart = cart.filter(c => c.productId !== id);
      persistProducts();
      renderProducts();
      renderPOS();
      renderCart();
      renderDashboard();
      toast('Produk dihapus.');
    });
  }
  // ---------- History ----------
  function renderHistory() {
    const date = $('historyDate').value;
    const q = $('historySearch').value.trim().toLowerCase();
    const tbody = $('historyTableBody');
    let list = [...transactions].reverse();
    if (date) list = list.filter(t => t.dateISO === date);
    if (q) list = list.filter(t => t.id.toLowerCase().includes(q));
    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty">Tidak ada transaksi.</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(t => `
      <tr>
        <td><strong>${esc(t.id)}</strong></td>
        <td>${esc(t.timeStr)}</td>
        <td>${t.items.reduce((a,i)=>a+i.qty,0)} item</td>
        <td><span class="badge">${esc(t.paymentMethod)}</span></td>
        <td><strong>${fmtRp(t.total)}</strong></td>
        <td><button class="btn btn-ghost btn-sm" data-view-tx="${esc(t.id)}">Lihat</button></td>
      </tr>
    `).join('');
  }

  function viewTx(id) {
    const tx = transactions.find(t => t.id === id);
    if (tx) showReceipt(tx);
  }

  // ---------- Modals ----------
  function openModal(id) { $(id).classList.add('show'); }
  function closeModal(id) { $(id).classList.remove('show'); }

  function showConfirm(title, message, onOk) {
    $('confirmTitle').textContent = title;
    $('confirmMessage').textContent = message;
    openModal('confirmModal');
    const ok = $('confirmOk');
    const cancel = $('confirmCancel');
    const close = $('closeConfirmModal');
    const cleanup = () => {
      ok.onclick = null; cancel.onclick = null; close.onclick = null;
      closeModal('confirmModal');
    };
    ok.onclick = () => { cleanup(); onOk(); };
    cancel.onclick = cleanup;
    close.onclick = cleanup;
  }
  // ---------- Events & Init ----------
  function bindEvents() {
    // Nav
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => showPage(btn.dataset.page));
    });
    $('btnQuickPos').addEventListener('click', () => showPage('pos'));
    $('btnSeeAllHistory').addEventListener('click', () => showPage('history'));

    // POS
    $('posSearch').addEventListener('input', renderPOSProducts);
    $('posCategory').addEventListener('change', renderPOSProducts);
    $('posProductGrid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-add]');
      if (!card) return;
      if (card.classList.contains('out')) return;
      addToCart(card.getAttribute('data-add'));
    });
    $('cartItems').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-qty]');
      if (!btn) return;
      changeQty(btn.getAttribute('data-qty'), Number(btn.getAttribute('data-delta')));
    });
    $('cartDiscount').addEventListener('input', () => { renderCart(); });
    $('cartTax').addEventListener('input', () => { renderCart(); });
    $('paymentMethod').addEventListener('change', updateChange);
    $('cashReceived').addEventListener('input', updateChange);
    $('btnClearCart').addEventListener('click', () => {
      if (cart.length === 0) return;
      showConfirm('Kosongkan Keranjang', 'Yakin ingin mengosongkan keranjang?', () => { cart = []; renderCart(); });
    });
    $('btnCheckout').addEventListener('click', checkout);

    // Products
    $('btnAddProduct').addEventListener('click', () => openProductModal(null));
    $('productSearch').addEventListener('input', renderProducts);
    $('productForm').addEventListener('submit', saveProduct);
    $('closeProductModal').addEventListener('click', () => closeModal('productModal'));
    $('cancelProductModal').addEventListener('click', () => closeModal('productModal'));
    $('productTableBody').addEventListener('click', (e) => {
      const edit = e.target.closest('[data-edit-product]');
      const del = e.target.closest('[data-del-product]');
      if (edit) {
        const p = products.find(x => x.id === edit.getAttribute('data-edit-product'));
        if (p) openProductModal(p);
      }
      if (del) deleteProduct(del.getAttribute('data-del-product'));
    });

    // History
    $('historyDate').addEventListener('change', renderHistory);
    $('historySearch').addEventListener('input', renderHistory);
    $('btnResetHistoryFilter').addEventListener('click', () => {
      $('historyDate').value = '';
      $('historySearch').value = '';
      renderHistory();
    });
    $('historyTableBody').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-view-tx]');
      if (btn) viewTx(btn.getAttribute('data-view-tx'));
    });

    // Receipt
    $('closeReceiptModal').addEventListener('click', () => closeModal('receiptModal'));
    $('closeReceiptBtn').addEventListener('click', () => closeModal('receiptModal'));
    $('btnPrintReceipt').addEventListener('click', () => window.print());

    // Store name
    $('btnEditStore').addEventListener('click', () => {
      const name = window.prompt('Nama toko:', storeName);
      if (name && name.trim()) {
        storeName = name.trim();
        save(KEY_STORE, storeName);
        $('storeNameDisplay').textContent = storeName;
        toast('Nama toko diperbarui.');
      }
    });

    // Modal backdrop close
    ['productModal', 'receiptModal', 'confirmModal'].forEach(id => {
      $(id).addEventListener('click', (e) => {
        if (e.target === $(id)) closeModal(id);
      });
    });
  }

  function init() {
    $('todayDate').textContent = new Date().toLocaleDateString('id-ID', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
    $('storeNameDisplay').textContent = storeName;
    bindEvents();
    renderDashboard();
    renderPOS();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
