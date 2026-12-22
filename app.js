function estimatedOrderRevenue(o) {
  return o.final != null
    ? o.final
    : Math.max(0, o.est - (o.discount || 0)) + (o.deliveryFee || 0);
}

function formatOrderDelivery(order) {
  const zone = order.deliveryZoneName
    ? `ค่าจัดส่งโซน ${esc(order.deliveryZoneName)} (${esc(order.deliveryPostalCode)})`
    : 'ค่าจัดส่ง';
  return `${zone} ${money(order.deliveryFee || 0)}`;
}

const CATS = ['ทั้งหมด','ผัก','ผลไม้','ไก่'];
const BEST_SELLER_IDS = [1, 2, 5, 7];
const IMAGE_BUCKET = 'market-product-images';
const supabaseClient = window.supabase && window.MARKET_SUPABASE_URL && window.MARKET_SUPABASE_PUBLISHABLE_KEY
  ? window.supabase.createClient(window.MARKET_SUPABASE_URL, window.MARKET_SUPABASE_PUBLISHABLE_KEY)
  : null;
let databaseReady = false;
const products = [
  {
    id: 1,
    cat: 'ผัก',
    name: 'ผักคะน้า',
    price: 30,
    unit: 'กำ',
    stock: 40,
    kw: 'คะน้า,ผักใบเขียว',
    emoji: '🥬',
    image: 'images/chinese-kale.png',
    desc: 'ผักคะน้าสดใหม่ เหมาะสำหรับทำอาหาร'
  },
  {
    id: 2,
    cat: 'ผัก',
    name: 'มะเขือเทศ',
    price: 40,
    unit: 'กก.',
    stock: 20,
    kw: 'มะเขือ',
    emoji: '🍅',
    image: 'images/tomato.png',
    desc: 'มะเขือเทศสด เหมาะสำหรับทำอาหาร'
  },
  {
    id: 3,
    cat: 'ผัก',
    name: 'แครอท',
    price: 35,
    unit: 'กก.',
    stock: 25,
    kw: 'หัวแครอท',
    emoji: '🥕',
    image: 'images/carrot.png',
    desc: 'แครอทสด มีสีสันสวยงาม'
  },
  {
    id: 4,
    cat: 'ผัก',
    name: 'แตงกวา',
    price: 25,
    unit: 'กก.',
    stock: 30,
    kw: 'แตง',
    emoji: '🥒',
    image: 'images/cucumber.png',
    desc: 'แตงกวาสด กรอบ อร่อย'
  },
  {
    id: 5,
    cat: 'ผลไม้',
    name: 'กล้วย',
    price: 45,
    unit: 'กก.',
    stock: 15,
    kw: 'กล้วย',
    emoji: '🍌',
    image: 'images/banana.png',
    desc: 'กล้วยหอมสุกกำลังดี'
  },
  {
    id: 6,
    cat: 'ผลไม้',
    name: 'ส้มเขียวหวาน',
    price: 60,
    unit: 'กก.',
    stock: 18,
    kw: 'ส้ม',
    emoji: '🍊',
    image: 'images/tangerine.png',
    desc: 'ส้มเขียวหวาน หวานฉ่ำ'
  },
  {
    id: 7,
    cat: 'ไก่',
    name: 'อกไก่',
    price: 90,
    unit: 'กก.',
    stock: 12,
    w: true,
    prepOptions: true,
    kw: 'ไก่อก,เนื้อไก่,สันในไก่',
    emoji: '🍗',
    image: 'images/chicken-breast.png',
    desc: 'อกไก่สด แช่เย็น'
  },
  {
    id: 8,
    cat: 'ไก่',
    name: 'สะโพกไก่',
    price: 80,
    unit: 'กก.',
    stock: 10,
    w: true,
    prepOptions: true,
    kw: 'ไก่สะโพก,น่องติดสะโพก',
    emoji: '🍗',
    image: 'images/chicken-thigh.png',
    desc: 'สะโพกไก่สด แช่เย็น'
  },
  {
    id: 9,
    cat: 'ไก่',
    name: 'ปีกไก่',
    price: 85,
    unit: 'กก.',
    stock: 10,
    w: true,
    prepOptions: true,
    kw: 'ไก่ปีก,ปีกบน',
    emoji: '🍗',
    image: 'images/chicken-wings.png',
    desc: 'ไก่สด แช่เย็น'
  },
  {
    id: 10,
    cat: 'ผลไม้',
    name: 'องุ่น',
    price: 75,
    unit: 'กก.',
    stock: 10,
    w: true,
    prepOptions: true,
    kw: 'องุ่นหวาน,แช่เย็น',
    emoji: '🍇',
    image: 'images/grapes.png',
    desc: 'องุ่นหวาน แช่เย็น'
  }
];

const ST = {pending:'กำลังจัดเตรียม',
      confirmed:'กำลังจัดเตรียม',
      preparing:'กำลังจัดเตรียม',
      weighed:'ชั่งแล้ว',
      delivering:'กำลังจัดส่ง',
      delivered:'ส่งแล้ว',
      cancelled:'ยกเลิก'};
const CUSTOMER_STATUS_OPTIONS = ['กำลังจัดเตรียม','ชั่งแล้ว','กำลังจัดส่ง','ส่งแล้ว'];
const ADMIN_STATUS_VALUES = ['preparing','weighed','delivering','delivered'];
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, 
      c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const byId = id => products.find(p => p.id === id);
const THEME_STORAGE_KEY = 'marketTheme';
const localDateKey = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const isProductExpired = p => Boolean(p && p.expiryDate && p.expiryDate < localDateKey(new Date()));
const step = p => p.w ? 0.5 : 1;
const r2 = n => Math.round(n * 100) / 100;
const money = n => Number(n).toLocaleString('th-TH',
      {maximumFractionDigits:2}) + ' บาท';
const pic = p => p.image ? `<img src="${p.image}" alt="${esc(p.name)}" onerror="this.outerHTML='<div class=emo>${p.emoji}</div>'">` : `<div class="emo">${p.emoji}</div>`;
const qtyText = (p,q) => (p.w ? '≈ ' : '') + q + ' ' + p.unit;

function setDarkMode(enabled, persist = true) {
  const theme = enabled ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = enabled ? '#17231a' : '#f5f3eb';
  const toggle = $('darkModeToggle');
  if (toggle) toggle.checked = enabled;
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch(error) {
      console.error('Could not save theme preference', error);
      toast('บันทึกการตั้งค่าไม่ได้');
    }
  }
}

function openSettings() {
  closeCornerMenus();
  setDarkMode(document.documentElement.dataset.theme !== 'dark');
}

function closeSettings() {
  showPage('home');
}

try {
  setDarkMode(localStorage.getItem(THEME_STORAGE_KEY) === 'dark', false);
} catch(error) {
  console.error('Could not load theme preference', error);
  setDarkMode(false, false);
}

let cart = [], 
      cat = 'ทั้งหมด', 
      q = '', 
      shopProductIds = null,
      selected = 1, 
      adminMode = false, 
      orders = [],
      orderQuery = '',
      orderFilter = 'ทั้งหมด',
      adminView = 'dashboard',
      adminManagementView = 'list',
      expandedProductIds = new Set(),
      historyQuery = '',
      activityLog = [],
      savedAddress = null,
      currentUser = null,
      authMode = 'login',
      coupons = [],
      deliveryZones = [],
      deliveryZonesReady = false,
      activeCouponCode = '',
      couponMessageText = '',
      couponWalletCategory = 'all',
      couponWalletFilter = 'all',
      couponWalletHistory = false,
      couponWalletReturnPage = 'checkout',
      storeContact = null,
      contactMessages = [],
      storeNotifications = [],
      unreadNotificationCount = 0,
      notificationChannel = null,
      notificationUserId = null,
      notificationLoadError = '',
      memberProfiles = [],
      memberQuery = '',
      salesReport = null,
      salesReportError = '',
      chatHistory = [],
      chatSending = false,
      chatStatusError = '';
const FAVORITES_STORAGE_KEY = 'marketFavorites';
let favorites = [];
try {
  const storedFavorites = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || '[]');
  favorites = Array.isArray(storedFavorites)
    ? storedFavorites.map(Number).filter(id => Number.isFinite(id))
    : [];
} catch(error) {
  favorites = [];
}
const save = () => {
  try { localStorage.setItem('activityLog', JSON.stringify(activityLog)); } catch(e) {}
};

const NEW_PRODUCT_DRAFT_KEY = 'marketNewProductDraft';
const NEW_PRODUCT_DRAFT_FIELDS = {
  name:'newProductName',
  cat:'newProductCat',
  price:'newProductPrice',
  unit:'newProductUnit',
  stock:'newProductStock',
  expiry:'newProductExpiry',
  weight:'newProductWeight'
};

function readNewProductDraft() {
  try {
    const stored = JSON.parse(localStorage.getItem(NEW_PRODUCT_DRAFT_KEY) || 'null');
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  } catch(error) {
    return {};
  }
}

let newProductDraft = readNewProductDraft();

function persistNewProductDraft() {
  try {
    if (Object.keys(newProductDraft).length) {
      localStorage.setItem(NEW_PRODUCT_DRAFT_KEY, JSON.stringify(newProductDraft));
    } else {
      localStorage.removeItem(NEW_PRODUCT_DRAFT_KEY);
    }
  } catch(error) {
    console.error('Could not save product draft', error);
  }
}

function captureNewProductDraft() {
  const draft = {};
  for (const [key, id] of Object.entries(NEW_PRODUCT_DRAFT_FIELDS)) {
    const input = $(id);
    if (!input) return;
    if (input.type === 'checkbox') {
      if (input.checked) draft[key] = true;
    } else if (input.tagName === 'SELECT') {
      if (input.selectedIndex > 0) draft[key] = input.value;
    } else if (input.value !== '') {
      draft[key] = input.value;
    }
  }
  newProductDraft = draft;
  persistNewProductDraft();
}

function restoreNewProductDraft() {
  for (const [key, id] of Object.entries(NEW_PRODUCT_DRAFT_FIELDS)) {
    const input = $(id);
    if (!input || !(key in newProductDraft)) continue;
    const value = newProductDraft[key];
    if (input.type === 'checkbox') {
      input.checked = value === true;
    } else if (input.tagName === 'SELECT') {
      if ([...input.options].some(option => option.value === String(value))) input.value = String(value);
    } else {
      input.value = String(value);
    }
  }
}

function clearNewProductDraft() {
  newProductDraft = {};
  persistNewProductDraft();
  for (const id of Object.values(NEW_PRODUCT_DRAFT_FIELDS)) {
    const input = $(id);
    if (!input) continue;
    if (input.type === 'checkbox') input.checked = false;
    else if (input.tagName === 'SELECT') input.selectedIndex = 0;
    else input.value = '';
  }
  const image = $('newProductImage');
  if (image) image.value = '';
}

function handleNewProductDraftEvent(event) {
  const id = event.target && event.target.id;
  if (id && Object.values(NEW_PRODUCT_DRAFT_FIELDS).includes(id)) captureNewProductDraft();
}
document.addEventListener('input', handleNewProductDraftEvent);
document.addEventListener('change', handleNewProductDraftEvent);

function setBackendStatus(message, isError = false) {
  const status = $('backendStatus');
  if (!status) return;
  status.textContent = message;
  status.classList.toggle('error', isError);
  status.hidden = !message;
}

const ERROR_TH = {
  'Invalid login credentials': 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
  'Email not confirmed': 'ยังไม่ได้ยืนยันอีเมล กรุณาตรวจกล่องจดหมาย',
  'User already registered': 'อีเมลนี้สมัครสมาชิกแล้ว',
  // สั่งซื้อ
  'Sign in is required': 'กรุณาเข้าสู่ระบบก่อน',
  'Customer name, phone, and address are required': 'กรุณากรอกชื่อ เบอร์โทร และที่อยู่ให้ครบ',
  'A valid five-digit postal code is required': 'กรุณากรอกรหัสไปรษณีย์ 5 หลักให้ถูกต้อง',
  'Delivery is not available for this postal code': 'ยังไม่ให้บริการจัดส่งในรหัสไปรษณีย์นี้',
  'Invalid payment method': 'วิธีชำระเงินไม่ถูกต้อง',
  'Invalid substitution policy': 'ตัวเลือกกรณีสินค้าหมดไม่ถูกต้อง',
  'At least one order item is required': 'ตะกร้าว่าง กรุณาเลือกสินค้าก่อนสั่งซื้อ',
  'Duplicate products are not allowed': 'มีสินค้าซ้ำในตะกร้า',
  'Invalid product quantity': 'จำนวนสินค้าไม่ถูกต้อง',
  'Product is unavailable': 'สินค้าบางรายการไม่พร้อมขายแล้ว',
  'Coupon is invalid, expired, or exhausted': 'คูปองไม่ถูกต้อง หมดอายุ หรือถูกใช้ครบแล้ว',
  'Order does not meet coupon minimum': 'ยอดสั่งซื้อไม่ถึงขั้นต่ำของคูปอง',

  // ยกเลิกออเดอร์
  'Order unavailable': 'ไม่พบออเดอร์นี้',
  'Only pending orders can be cancelled': 'ยกเลิกได้เฉพาะออเดอร์ที่ร้านยังไม่รับ กรุณาติดต่อร้าน',
  'Delivered orders cannot be cancelled': 'ออเดอร์ที่ส่งสำเร็จแล้วยกเลิกไม่ได้',

  // เปลี่ยนสถานะ / ใส่น้ำหนัก (หลังร้าน)
  'Admin only': 'เฉพาะผู้ดูแลร้านเท่านั้น',
  'Admin access required': 'เฉพาะผู้ดูแลร้านเท่านั้น',
  'Invalid status': 'สถานะไม่ถูกต้อง',
  'Order not found': 'ไม่พบออเดอร์',
  'Cancelled orders cannot be changed': 'ออเดอร์ที่ยกเลิกแล้วเปลี่ยนสถานะไม่ได้',
  'Enter actual weight for all weighed items first': 'กรุณาใส่น้ำหนักจริงของสินค้าชั่งน้ำหนักให้ครบก่อน',
  'Invalid actual quantity': 'น้ำหนักไม่ถูกต้อง',
  'Order cannot be weighed in current status': 'สถานะปัจจุบันของออเดอร์ใส่น้ำหนักไม่ได้',
  'Accepted quote cannot be changed': 'ลูกค้ายอมรับยอดแล้ว แก้น้ำหนักไม่ได้',
  'A pending quote is awaiting customer response': 'กำลังรอลูกค้าตอบรับยอดใหม่ แก้น้ำหนักไม่ได้',
  'Weighed product was not found': 'ไม่พบสินค้าชั่งน้ำหนักรายการนี้',
  'Product not found': 'ไม่พบสินค้า',
  'Insufficient stock for actual weight': 'สต็อกไม่พอสำหรับน้ำหนักจริง',
  'Coupon snapshot is missing for this order': 'ข้อมูลคูปองของออเดอร์นี้ไม่ครบ',
  'Customer must accept quote before delivery': 'ลูกค้ายังไม่ยอมรับยอดใหม่ จึงจัดส่งไม่ได้',
  'Accepted quote is required before delivery': 'ลูกค้ายังไม่ยอมรับยอดใหม่ จึงจัดส่งไม่ได้'
};

function thaiErrorMessage(message) {
  const text = String(message || '');
  if (ERROR_TH[text]) return ERROR_TH[text];
  if (text.startsWith('Invalid status change')) {
    return 'เปลี่ยนสถานะข้ามขั้นหรือย้อนกลับไม่ได้ ต้องเปลี่ยนทีละขั้น';
  }
  const stock = text.match(/^Insufficient stock for (.+)$/);
  if (stock) return `สินค้า ${stock[1]} เหลือไม่พอ`;
  if (/permission denied/i.test(text)) return 'ไม่มีสิทธิ์ทำรายการนี้';
  if (/failed to fetch|networkerror/i.test(text)) return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต';
  if (/jwt expired/i.test(text)) return 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่';
  return text;
}

function reportBackendError(context, error) {
  console.error(context, error);
  const raw = error && error.message ? error.message : String(error || 'Unknown error');
  const message = thaiErrorMessage(raw);
  setBackendStatus(`${context}: ${message}`, true);
  toast(`${context}: ${message}`);
}


function productFromDatabase(row) {
  const localImage = products.find(p => p.id === Number(row.id));
  const image = row.image_path
    ? supabaseClient.storage.from(IMAGE_BUCKET).getPublicUrl(row.image_path).data.publicUrl
    : normalizeLocalProductImage(row.image_url || (localImage && localImage.image) || '');
  return {
    id:Number(row.id),
    cat:row.category,
    name:row.name,
    price:Number(row.price),
    unit:row.unit,
    stock:Number(row.stock),
    w:Boolean(row.is_weight),
    kw:row.keywords || row.name,
    emoji:row.emoji || '🛒',
    image,
    imageUrl:row.image_url || '',
    imagePath:row.image_path || null,
    desc:row.description || '',
    expiryDate:row.expires_on || '',
    active:Boolean(row.is_active)
  };
}

function normalizeLocalProductImage(image) {
  if (typeof image !== 'string' || !image.startsWith('images/')) return image;
  const [path, ...query] = image.split('?');
  const filename = path.slice('images/'.length).toLowerCase().replace(/\s+/g, '-');
  return `images/${filename}${query.length ? `?${query.join('?')}` : ''}`;
}

async function loadProductsFromDatabase() {
  const {data, error} = await supabaseClient
    .from('market_products')
    .select('*')
    .order('id');
  if (error) throw error;
  products.splice(0, products.length, ...data.map(productFromDatabase));
  renderProducts();
}

async function loadCouponsFromDatabase() {
  const {data, error} = await supabaseClient
    .from('coupons')
    .select('*')
    .order('code');
  if (error) throw error;
  coupons = data.map(coupon => ({
    id:coupon.id,
    code:coupon.code,
    kind:coupon.discount_type,
    value:Number(coupon.discount_value),
    minOrder:Number(coupon.min_order) || 0,
    maxDiscount:coupon.max_discount == null ? null : Number(coupon.max_discount),
    usageLimit:coupon.usage_limit == null ? null : Number(coupon.usage_limit),
    usedCount:Number(coupon.used_count) || 0,
    expiresAt:coupon.expires_at || '',
    active:Boolean(coupon.is_active)
  }));
}

async function loadDeliveryZonesFromDatabase() {
  deliveryZonesReady = false;
  deliveryZones = [];
  let data;
  try {
    const result = await supabaseClient
      .from('market_delivery_zones')
      .select('id,name,fee,active,market_delivery_zone_postcodes(postal_code)')
      .order('name');
    if (result.error) throw result.error;
    data = result.data;
  } catch(error) {
    if ($('checkout').classList.contains('active')) renderCheckout();
    throw error;
  }
  deliveryZones = data.map(zone => ({
    id:Number(zone.id),
    name:zone.name,
    fee:Number(zone.fee),
    active:Boolean(zone.active),
    postalCodes:(zone.market_delivery_zone_postcodes || []).map(postcode => postcode.postal_code)
  }));
  deliveryZonesReady = true;
  if ($('checkout').classList.contains('active')) renderCheckout();
}

async function loadOrdersFromDatabase() {
  if (!currentUser) {
    orders = [];
    renderHomeOrderStatus();
    return;
  }
  const {data, error} = await supabaseClient
    .from('market_orders')
    .select('*, market_order_items(*)')
    .order('created_at', {ascending:false});
  if (error) throw error;
  orders = data.map(o => {
    const items = (o.market_order_items || []).map(i => ({
      id:Number(i.id),
      productId:Number(i.product_id),
      name:i.name,
      cat:i.category,
      unit:i.unit,
      price:Number(i.price),
      qty:Number(i.quantity),
      actual:i.actual_quantity == null ? null : Number(i.actual_quantity),
      w:Boolean(i.is_weight)
    }));
    return {
      id:Number(o.id),
      orderDate:o.order_date,
      orderNumber:Number(o.order_number),
      userId:o.user_id,
      name:o.customer_name,
      phone:o.customer_phone,
      address:o.shipping_address,
      slot:o.delivery_slot,
      sub:o.substitution_policy,
      chickenPrep:o.chicken_prep,
      pay:o.payment_method === 'PromptPay' ? 'PromptPay (จำลอง)' : o.payment_method,
      deliveryFee:Number(o.delivery_fee),
      deliveryPostalCode:o.delivery_postal_code || '',
      deliveryZoneName:o.delivery_zone_name || '',
      note:o.note,
      couponCode:o.coupon_code || '',
      discount:Number(o.discount),
      est:Number(o.subtotal),
      final:(Boolean(o.quote_required) && o.accepted_quote_id == null) || items.some(i => i.w && i.actual == null) ? null : Number(o.final_total),
      status:o.status,
      etaMinutes:o.eta_minutes,
      etaStart:o.eta_start,
      quoteRequired:Boolean(o.quote_required),
      acceptedQuoteId:o.accepted_quote_id == null ? null : Number(o.accepted_quote_id),
      createdAt:o.created_at,
      updatedAt:o.updated_at,
      items,
      quotes:[]
    };
  });

  // Quote tables intentionally have no direct SELECT grants. Read each order's
  // quote history through the owner/admin-checked RPC instead.
  await Promise.all(orders.filter(order => order.quoteRequired).map(async order => {
    const {data:quoteData, error:quoteError} = await supabaseClient.rpc(
      'market_get_order_quotes', {p_order_id:order.id}
    );
    if (quoteError) throw quoteError;
    order.quotes = Array.isArray(quoteData?.quotes) ? quoteData.quotes : [];
  }));

  renderHomeOrderStatus();
}

function quoteStatusLabel(status) {
  return ({
    awaiting_customer:'รอลูกค้าตอบรับ',
    accepted:'ลูกค้ายอมรับแล้ว',
    rejected:'ลูกค้าปฏิเสธ',
    expired:'หมดอายุ',
    voided:'ยกเลิกใบเสนอราคา'
  })[status] || status || 'ไม่ทราบสถานะ';
}

function renderOrderQuotes(order, adminView = false) {
  const quotes = Array.isArray(order.quotes) ? order.quotes : [];
  if (!quotes.length) {
    return order.quoteRequired
      ? '<div class="quote-panel"><small>ออเดอร์นี้ต้องรอใบเสนอราคาหลังร้านชั่งน้ำหนักสินค้า</small></div>'
      : '';
  }

  const latestId = Number(quotes[0].id);
  return `<section class="quote-panel" style="margin:12px 0;padding:12px;border:1px solid var(--border-color, #ddd);border-radius:12px">
    <strong>ใบเสนอราคา${adminView ? ' / ประวัติ' : ''}</strong>
    ${quotes.map(quote => {
      const isLatest = Number(quote.id) === latestId;
      const expiresAt = quote.expires_at ? new Date(quote.expires_at) : null;
      const isLive = quote.status === 'awaiting_customer' && expiresAt && expiresAt.getTime() > Date.now();
      const canRespond = !adminView && isLatest && isLive && order.status === 'weighed' && !order.acceptedQuoteId;
      const displayStatus = quote.status === 'awaiting_customer' && expiresAt && expiresAt.getTime() <= Date.now()
        ? 'expired'
        : quote.status;
      const itemsHtml = (quote.items || []).map(item => `
        <div>${esc(item.name)} — ${esc(item.billable_quantity)} ${esc(item.unit || '')} × ${money(Number(item.unit_price) || 0)} = ${money(Number(item.line_total) || 0)}</div>
      `).join('');
      return `<div class="quote-revision" style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-color, #ddd)">
        <div><b>ฉบับที่ ${esc(quote.revision)}</b> · ${esc(quoteStatusLabel(displayStatus))}</div>
        ${itemsHtml}
        <small>ยอดสินค้า ${money(Number(quote.subtotal) || 0)}${Number(quote.discount) ? ` − ส่วนลด ${money(Number(quote.discount))}` : ''} + ค่าจัดส่ง ${money(Number(quote.delivery_fee) || 0)}</small>
        <p><b>ยอดสุทธิ ${money(Number(quote.final_total) || 0)}</b></p>
        <small>หมดเขต: ${expiresAt && !Number.isNaN(expiresAt.getTime()) ? esc(expiresAt.toLocaleString('th-TH')) : 'ไม่ระบุ'}</small>
        ${canRespond ? `<div class="order-actions" style="margin-top:8px">
          <button type="button" onclick="respondToQuote(${Number(quote.id)},true)">ยอมรับใบเสนอราคา</button>
          <button type="button" class="danger" onclick="respondToQuote(${Number(quote.id)},false)">ปฏิเสธ</button>
        </div>` : ''}
      </div>`;
    }).join('')}
  </section>`;
}

async function respondToQuote(quoteId, accept) {
  if (!currentUser) return openAuth();
  const actionText = accept ? 'ยอมรับ' : 'ปฏิเสธ';
  if (!confirm(`ยืนยัน${actionText}ใบเสนอราคานี้หรือไม่?`)) return;
  try {
    const {data, error} = await supabaseClient.rpc('market_respond_to_quote', {
      p_quote_id:quoteId,
      p_accept:accept
    });
    if (error) throw error;
    if (data === 'expired') {
      toast('ใบเสนอราคาหมดอายุแล้ว กรุณาติดต่อร้าน');
    } else if (data === 'accepted') {
      toast('ยอมรับใบเสนอราคาเรียบร้อยแล้ว');
    } else if (data === 'rejected') {
      toast('ปฏิเสธใบเสนอราคาแล้ว');
    } else {
      toast('ระบบตอบกลับใบเสนอราคาแล้ว');
    }
    await loadOrdersFromDatabase();
    renderOrders();
  } catch(error) {
    reportBackendError('ตอบกลับใบเสนอราคาไม่สำเร็จ', error);
  }
}

function renderHomeOrderStatus() {
  const section = $('homeOrderStatus');
  if (!section) return;

  const latestOrders = currentUser
    ? orders.filter(order => order.userId === currentUser.id).slice(0, 1)
    : [];
  section.hidden = latestOrders.length === 0;
  $('homeOrderList').innerHTML = latestOrders.map(order => `
    <article class="home-order-card">
      <div class="home-order-card-heading">
        <strong>ออเดอร์ #${displayOrderNumber(order)}</strong>
        <span class="home-order-status-badge">${esc(ST[order.status] || order.status)}</span>
      </div>
      <p>${order.items.map(item => `${esc(item.name)} × ${esc(item.actual != null ? item.actual : item.qty)} ${esc(item.unit)}`).join(', ')}</p>
      ${orderEta(order) ? `<small>${esc(orderEta(order))}</small>` : ''}
    </article>
  `).join('');
}

async function refreshCurrentProfile() {
  if (!currentUser) return;
  const {data:profile, error} = await supabaseClient
    .from('market_profiles')
    .select('display_name,phone,shipping_address,shipping_postal_code,role')
    .eq('id', currentUser.id)
    .maybeSingle();
  if (error) throw error;
  let savedProfile = profile;
  if (!savedProfile) {
    const {data, error:insertError} = await supabaseClient
      .from('market_profiles')
      .upsert({id:currentUser.id, display_name:currentUser.name}, {onConflict:'id'})
      .select('display_name,phone,shipping_address,shipping_postal_code,role')
      .single();
    if (insertError) throw insertError;
    savedProfile = data;
  }
  currentUser.name = savedProfile.display_name || currentUser.name;
  currentUser.role = savedProfile.role;
  savedAddress = {
    name:currentUser.name,
    phone:savedProfile.phone || '',
    address:savedProfile.shipping_address || '',
    postalCode:savedProfile.shipping_postal_code || ''
  };
  updateAccountButton();
}

function renderContactFormDefaults() {
  if (!currentUser) return;
  if (!$('contactName').value) $('contactName').value = currentUser.name || '';
  if (!$('contactEmail').value) $('contactEmail').value = currentUser.email || '';
  if (!$('contactPhone').value && savedAddress) $('contactPhone').value = savedAddress.phone || '';
}

function renderStoreContact() {
  const details = $('storeContactDetails');
  if (!details) return;
  const contact = storeContact || {};
  const rows = [
    ['โทรศัพท์', contact.phone, value => `tel:${value.replace(/[^\d+]/g, '')}`],
    ['อีเมล', contact.email, value => `mailto:${value}`],
    ['ที่อยู่', contact.address, value => ''],
    ['เวลาทำการ', contact.hours, value => '']
  ];
  const present = rows.filter(([, value]) => String(value || '').trim());
  details.innerHTML = present.length
    ? present.map(([label, value, href]) => {
      const content = href(value)
        ? `<a href="${esc(href(value))}">${esc(value)}</a>`
        : `<span>${esc(value)}</span>`;
      return `<p class="contact-detail-row"><strong>${label}</strong>${content}</p>`;
    }).join('')
    : '<p class="contact-empty">ร้านยังไม่ได้ตั้งค่าข้อมูลติดต่อ กรุณาส่งข้อความถึงร้านผ่านแบบฟอร์ม</p>';
}

async function loadStoreContact() {
  const {data, error} = await supabaseClient
    .from('market_store_contact')
    .select('phone,email,address,hours')
    .eq('id', 1)
    .maybeSingle();
  if (error) throw error;
  storeContact = data || {phone:'', email:'', address:'', hours:''};
  renderStoreContact();
}

async function submitContactMessage(event) {
  event.preventDefault();
  const form = $('contactForm');
  const status = $('contactFormStatus');
  if ($('contactWebsite').value.trim()) {
    status.textContent = 'ส่งข้อความไม่สำเร็จ กรุณาตรวจสอบข้อมูลแล้วลองใหม่';
    return;
  }
  const submitButton = $('contactSubmitButton');
  submitButton.disabled = true;
  status.textContent = 'กำลังส่งข้อความ…';
  try {
    const {error} = await supabaseClient.rpc('market_submit_contact_message', {
      p_name:$('contactName').value.trim(),
      p_email:$('contactEmail').value.trim(),
      p_phone:$('contactPhone').value.trim(),
      p_message:$('contactMessage').value.trim()
    });
    if (error) throw error;
    form.reset();
    renderContactFormDefaults();
    status.textContent = 'ส่งข้อความเรียบร้อยแล้ว เจ้าของร้านจะติดตามข้อความนี้';
    toast('ส่งข้อความถึงร้านแล้ว');
  } catch(error) {
    status.textContent = 'ส่งข้อความไม่สำเร็จ กรุณาลองใหม่ภายหลัง';
    reportBackendError('ส่งข้อความติดต่อร้านไม่สำเร็จ', error);
  } finally {
    submitButton.disabled = false;
  }
}

async function loadContactMessages() {
  const results = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const {data, error} = await supabaseClient
      .from('market_contact_messages')
      .select('id,name,email,phone,message,created_at,resolved_at')
      .order('created_at', {ascending:false})
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    results.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  contactMessages = results;
}

async function saveStoreContact() {
  if (!currentUser || currentUser.role !== 'admin') return toast('บัญชีนี้ไม่มีสิทธิ์จัดการข้อมูลร้าน');
  const values = {
    phone:$('storeContactPhone').value.trim(),
    email:$('storeContactEmail').value.trim(),
    address:$('storeContactAddress').value.trim(),
    hours:$('storeContactHours').value.trim(),
    updated_at:new Date().toISOString()
  };
  if (values.email && !$('storeContactEmail').validity.valid) return toast('กรุณาตรวจสอบอีเมลร้าน');
  try {
    const {error} = await supabaseClient
      .from('market_store_contact')
      .update(values)
      .eq('id', 1);
    if (error) throw error;
    storeContact = {...values};
    renderStoreContact();
    toast('บันทึกข้อมูลติดต่อร้านแล้ว');
  } catch(error) {
    reportBackendError('บันทึกข้อมูลติดต่อร้านไม่สำเร็จ', error);
  }
}

async function setContactMessageResolved(messageId, resolved) {
  if (!currentUser || currentUser.role !== 'admin') return toast('บัญชีนี้ไม่มีสิทธิ์จัดการข้อความ');
  try {
    const {error} = await supabaseClient
      .from('market_contact_messages')
      .update({resolved_at:resolved ? new Date().toISOString() : null})
      .eq('id', messageId);
    if (error) throw error;
    await loadContactMessages();
    renderOrders();
  } catch(error) {
    reportBackendError('อัปเดตสถานะข้อความไม่สำเร็จ', error);
  }
}

async function syncAuthSession(session) {
  const user = session && session.user;
  if (!user) {
    clearAdminRealtime();
    currentUser = null;
    chatHistory = [];
    chatStatusError = '';
    $('messages').innerHTML = '';
    say('AI', 'สวัสดีครับ เข้าสู่ระบบเพื่อเริ่มสนทนากับผู้ช่วยตลาดสด');
    $('contactForm')?.reset();
    $('contactFormStatus').textContent = '';
    savedAddress = null;
    orders = [];
    renderHomeOrderStatus();
    adminMode = false;
    updateAccountButton();
    try { await loadDeliveryZonesFromDatabase(); }
    catch(error) { reportBackendError('โหลดโซนจัดส่งไม่สำเร็จ', error); }
    if ($('orders').classList.contains('active')) renderOrders();
    return;
  }

  if (currentUser && currentUser.id !== user.id) {
    savedAddress = null;
    chatHistory = [];
    chatStatusError = '';
    $('messages').innerHTML = '';
    say('AI', 'สวัสดีครับ สนใจสินค้าอะไรสอบถามได้เลยครับ');
    $('contactForm')?.reset();
    $('contactFormStatus').textContent = '';
  }
  const guestSavedCouponCodes = getSavedCouponCodes('guest');
  currentUser = {
    id:user.id,
    name:user.user_metadata.full_name || user.email || 'ลูกค้า',
    email:user.email || '',
    role:'customer',
    createdAt:user.created_at || null
  };
  if (guestSavedCouponCodes.length) {
    const userSavedCouponCodes = getSavedCouponCodes(user.id);
    saveCouponCodes([...userSavedCouponCodes, ...guestSavedCouponCodes], user.id);
  }
  try { await refreshCurrentProfile(); }
  catch(error) { reportBackendError('โหลดโปรไฟล์ไม่สำเร็จ', error); }
  if ($('contact').classList.contains('active')) renderContactFormDefaults();
  if (currentUser.role === 'admin') {
    setupAdminRealtime().catch(error => reportBackendError('เชื่อมต่อแจ้งเตือนหลังร้านไม่สำเร็จ', error));
  } else {
    clearAdminRealtime();
  }
  try { await loadDeliveryZonesFromDatabase(); }
  catch(error) { reportBackendError('โหลดโซนจัดส่งไม่สำเร็จ', error); }
  if (adminMode && currentUser.role !== 'admin') {
    adminMode = false;
    showPage('shop');
  }
  try {
    await loadOrdersFromDatabase();
    if ($('orders').classList.contains('active')) renderOrders();
  } catch (loadError) {
    reportBackendError('โหลดออเดอร์ไม่สำเร็จ', loadError);
  }
}

async function initializeSupabase() {
  if (!supabaseClient) {
    setBackendStatus('ตั้งค่า Supabase ไม่ครบ ตรวจ supabase-config.js และการโหลด SDK', true);
    return;
  }
  setBackendStatus('กำลังเชื่อมต่อฐานข้อมูล…');
  // ต้องลงทะเบียนก่อน await ใด ๆ ไม่งั้นจะพลาดสัญญาณ PASSWORD_RECOVERY จากลิงก์รีเซ็ตรหัส
  supabaseClient.auth.onAuthStateChange((event, session) => {
    window.setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') {
        authMode = 'recovery';
        renderAuthMode();
        $('authModal').classList.add('show');
        setTimeout(() => $('authPassword').focus(), 30);
      }
      syncAuthSession(session);
    }, 0);
  });
  try {
    const {data, error} = await supabaseClient.auth.getSession();
    if (error) throw error;
    await Promise.all([loadProductsFromDatabase(), loadCouponsFromDatabase()]);
    databaseReady = true;
    setBackendStatus('เชื่อมต่อฐานข้อมูลแล้ว');
    await syncAuthSession(data.session);
  } catch(error) {
    databaseReady = false;
    if (error && error.code === 'PGRST205') {
      setBackendStatus('ยังไม่พบตารางร้านค้าใน Supabase กรุณารันไฟล์ supabase-schema.sql ใน SQL Editor', true);
      console.error('Supabase schema is not installed', error);
    } else {
      reportBackendError('เชื่อมต่อ Supabase ไม่สำเร็จ', error);
    }
  }
}

function updateAccountButton() {
  const isAdmin = currentUser?.role === 'admin';
  const accountButton = $('bottomAccountButton');
  if (accountButton) {
    accountButton.hidden = false;
    accountButton.setAttribute('aria-label', isAdmin ? 'หลังร้าน' : 'ฉัน');
  }
  const accountLabel = $('bottomAccountLabel');
  if (accountLabel) accountLabel.textContent = isAdmin ? 'หลังร้าน' : 'ฉัน';
  $('appBottomNav')?.classList.toggle('admin-mode', isAdmin);
  const settingsAccountButton = $('settingsAccountButton');
  if (settingsAccountButton) settingsAccountButton.textContent = 'ออกจากระบบ';
  renderAccountPage();
  updateChatAccess();
}

function getAccountInitial(name) {
  const value = String(name || 'ลูกค้า').trim();
  return value ? value.charAt(0).toUpperCase() : 'A';
}

function renderAccountPage() {
  const content = $('accountContent');
  if (!content) return;

  content.hidden = false;
  const isAdmin = currentUser?.role === 'admin';
  $('accountPersonalCard').hidden = !currentUser || isAdmin;
  $('accountAddressCard').hidden = !currentUser || isAdmin;
  if (!currentUser) {
    ['accountHeroAvatar','accountProfileAvatar'].forEach(id => {
      $(id).textContent = '👤';
      $(id).style.backgroundImage = '';
    });
    $('accountHeroName').textContent = 'บัญชีผู้ใช้';
    $('accountHeroEmail').textContent = '';
    $('accountMemberSince').textContent = '';
    $('accountMemberBadge').textContent = '';
    $('accountLoginButton').hidden = false;
    $('accountEditHero').hidden = true;
    $('accountName').value = '';
    $('accountEmail').value = '';
    $('accountPhone').value = '';
    $('accountPostalCode').value = '';
    $('accountAddress').value = '';
    $('accountOrderSummary').textContent = 'เข้าสู่ระบบเพื่อดูประวัติการสั่งซื้อ';
    $('accountHistoryEmpty').hidden = false;
    $('accountOrderList').hidden = true;
    $('accountOrderList').innerHTML = '';
    $('accountAllOrdersButton').hidden = true;
    $('accountSecurityTitle').textContent = 'เข้าสู่ระบบเพื่อดูสถานะ';
    $('accountSecurityDescription').textContent = 'ข้อมูลความปลอดภัยของบัญชีจะแสดงหลังเข้าสู่ระบบ';
    $('settingsBackofficeButton').hidden = true;
    $('settingsAccountButton').textContent = 'เข้าสู่ระบบ';
    $('accountLogoutNavButton').lastChild.textContent = ' เข้าสู่ระบบ';
    return;
  }

  const initial = getAccountInitial(currentUser.name);
  const phone = savedAddress ? savedAddress.phone || '' : '';
  const postalCode = savedAddress ? savedAddress.postalCode || '' : '';
  const address = savedAddress ? savedAddress.address || '' : '';
  const createdAt = currentUser.createdAt ? new Date(currentUser.createdAt) : null;
  const joinedText = createdAt && !Number.isNaN(createdAt.getTime())
    ? `สมัครสมาชิก ${createdAt.toLocaleDateString('th-TH')}`
    : 'สมัครสมาชิกแล้ว';
  const orderCount = currentUser
    ? orders.filter(order => order.userId === currentUser.id).length
    : 0;
  const recentOrders = orders
    .filter(order => order.userId === currentUser.id)
    .slice(0, 3);
  const accountCartCount = $('accountCartCount');
  if (accountCartCount) accountCartCount.textContent = cart.length;

  ['accountHeroAvatar','accountProfileAvatar'].forEach(id => {
    if ($(id)) {
      $(id).textContent = initial;
      $(id).style.backgroundImage = '';
    }
  });
  $('accountHeroName').textContent = currentUser.name || 'ลูกค้า';
  $('accountLoginButton').hidden = true;
  $('accountEditHero').hidden = false;
  $('accountHeroEmail').textContent = currentUser.email || '';
  $('accountMemberSince').textContent = joinedText;
  $('accountMemberBadge').textContent = currentUser.role === 'admin' ? 'ผู้ดูแลระบบ' : 'สมาชิกทั่วไป';
  $('accountName').value = currentUser.name || '';
  $('accountEmail').value = currentUser.email || '';
  $('accountPhone').value = phone;
  $('accountPostalCode').value = postalCode;
  $('accountAddress').value = address;
  $('accountOrderSummary').textContent = orderCount
    ? `มีออเดอร์ทั้งหมด ${orderCount} รายการ`
    : 'ยังไม่มีออเดอร์';
  $('accountSecurityTitle').textContent = 'บัญชีมีความปลอดภัย';
  $('accountSecurityDescription').textContent = 'เข้าใช้งานผ่าน Supabase';
  $('accountLogoutNavButton').lastChild.textContent = ' ออกจากระบบ';
  $('accountHistoryEmpty').hidden = orderCount > 0;
  $('accountOrderList').hidden = orderCount === 0;
  $('accountAllOrdersButton').hidden = orderCount === 0;
  $('accountOrderList').innerHTML = recentOrders.map(order => {
    const status = ST[order.status] || order.status;
    const date = order.createdAt ? new Date(order.createdAt).toLocaleDateString('th-TH') : '';
    return `<article class="account-order-item">
      <div><strong>ออเดอร์ #${esc(displayOrderNumber(order))}</strong><span>${esc(status || '')}</span></div>
      <small>${esc(date)}${date ? ' · ' : ''}${order.items.length} รายการ</small>
      <b>${money(estimatedOrderRevenue(order))}</b>
    </article>`;
  }).join('');
  $('settingsBackofficeButton').hidden = currentUser.role !== 'admin';
  $('settingsAccountButton').textContent = 'ออกจากระบบ';
}

function accountSessionAction() {
  if (currentUser) return logout();
  closeSettings();
  openAuth();
}

function accountPasswordAction() {
  if (!currentUser) return accountSessionAction();
  closeSettings();
  openPasswordReset();
}

async function saveAccountProfile() {
  if (!currentUser) return openAuth();
  const name = $('accountName').value.trim();
  const phone = $('accountPhone').value.replace(/\D/g, '');
  const postalCode = $('accountPostalCode').value.trim();
  const address = $('accountAddress').value.trim();
  if (!name) return toast('กรุณากรอกชื่อผู้ใช้');
  if (phone && !/^0[0-9]{9}$/.test(phone)) return toast('กรุณากรอกเบอร์โทรศัพท์ 10 หลัก');
  if (postalCode && !/^[0-9]{5}$/.test(postalCode)) return toast('รหัสไปรษณีย์ต้องมี 5 หลัก');
  if (!supabaseClient) return toast('ยังไม่ได้ตั้งค่า Supabase');
  try {
    const {error} = await supabaseClient.from('market_profiles').upsert({
      id:currentUser.id,
      display_name:name,
      phone,
      shipping_address:address,
      shipping_postal_code:postalCode
    }, {onConflict:'id'});
    if (error) throw error;
    currentUser.name = name;
    savedAddress = {name, phone, address, postalCode};
    updateAccountButton();
    toast('บันทึกข้อมูลบัญชีเรียบร้อยแล้ว');
  } catch(error) {
    reportBackendError('บันทึกข้อมูลบัญชีไม่สำเร็จ', error);
  }
}

function openPasswordReset() {
  authMode = 'reset';
  renderAuthMode();
  $('authEmail').value = currentUser ? currentUser.email || '' : '';
  $('authModal').classList.add('show');
  setTimeout(() => $('authEmail').focus(), 30);
}

function openAuth() {
  if (currentUser) {
    if (confirm(`ออกจากระบบ ${currentUser.name || currentUser.email} หรือไม่?`)) logout();
    return;
  }
  authMode = 'login';
  renderAuthMode();
  $('authModal').classList.add('show');
  setTimeout(() => $('authEmail').focus(), 30);
}

function closeAuth() {
  $('authModal').classList.remove('show');
  if (authMode === 'reset' || authMode === 'recovery') {
    authMode = 'login';
  }
}

function openAccount() {
  closeCornerMenus();
  if (currentUser?.role === 'admin') return openOrders(true);
  openAuth();
}

function toggleCornerMenu(side) {
  const dropdown = $(side === 'left' ? 'leftMenuDropdown' : 'rightMenuDropdown');
  const isOpen = dropdown.classList.contains('open');
  closeCornerMenus();
  if (!isOpen) {
    dropdown.classList.add('open');
    document.querySelectorAll('.corner-menu-backdrop').forEach(backdrop =>
      backdrop.classList.add('open'));
  }
}

function closeCornerMenus() {
  document.querySelectorAll('.corner-dropdown').forEach(menu => menu.classList.remove('open'));
  document.querySelectorAll('.corner-menu-backdrop').forEach(backdrop =>
    backdrop.classList.remove('open'));
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('settings') && $('settings').classList.contains('active')) closeSettings();
});

function renderAuthMode() {
  const registering = authMode === 'register';
  const resetting = authMode === 'reset';
  const recovering = authMode === 'recovery';
  const subtitle = $('authModal').querySelector('.auth-subtitle');
  $('authTitle').textContent = registering
    ? 'สมัครสมาชิก'
    : resetting
      ? 'ลืมรหัสผ่าน'
      : recovering
        ? 'ตั้งรหัสผ่านใหม่'
        : 'ลงชื่อเข้าใช้';
  subtitle.textContent = recovering
    ? 'กรุณากำหนดรหัสผ่านใหม่ของคุณ'
    : resetting
      ? 'กรอกอีเมลเพื่อรับลิงก์สำหรับรีเซ็ตรหัสผ่าน'
      : 'เข้าสู่ระบบเพื่อสั่งซื้อและดูออเดอร์ของคุณ';
  $('authSubmit').textContent = registering
    ? 'สร้างบัญชี'
    : resetting
      ? 'ส่งลิงก์รีเซ็ตรหัสผ่าน'
      : recovering
        ? 'บันทึกรหัสผ่านใหม่'
        : 'เข้าสู่ระบบ';
  document.querySelectorAll('.auth-name-field').forEach(field =>
    field.classList.toggle('is-visible', registering));
  $('authPassword').autocomplete = registering ? 'new-password' : 'current-password';
  $('forgotPasswordButton').hidden = !authMode || authMode !== 'login';
  $('authFacebookButton').hidden = resetting || recovering;
  $('authEmailLabel').classList.toggle('is-hidden', recovering);
  $('authEmail').classList.toggle('is-hidden', recovering);
  $('authPasswordLabel').classList.toggle('is-hidden', resetting);
  $('authPasswordControl').classList.toggle('is-hidden', resetting);
  setAuthPasswordVisibility(false);
  $('authPasswordLabel').textContent = recovering ? 'รหัสผ่านใหม่' : 'รหัสผ่าน';
  $('authPassword').placeholder = registering || recovering ? 'อย่างน้อย 6 ตัวอักษร' : 'รหัสผ่าน';
  document.querySelector('.auth-switch').hidden = recovering;
  if (resetting) {
    $('authSwitchText').textContent = 'จำรหัสผ่านได้แล้ว?';
    document.querySelector('.auth-switch button').textContent = 'กลับไปเข้าสู่ระบบ';
  } else if (registering) {
    $('authSwitchText').textContent = 'มีบัญชีอยู่แล้ว?';
    document.querySelector('.auth-switch button').textContent = 'ลงชื่อเข้าใช้';
  } else {
    $('authSwitchText').textContent = 'ยังไม่มีบัญชี?';
    document.querySelector('.auth-switch button').textContent = 'สมัครสมาชิก';
  }
}

function setAuthPasswordVisibility(visible) {
  $('authPassword').type = visible ? 'text' : 'password';
  $('authPasswordToggle').textContent = visible ? 'ซ่อน' : 'แสดง';
  $('authPasswordToggle').setAttribute('aria-label', visible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน');
  $('authPasswordToggle').setAttribute('aria-pressed', String(visible));
}

function toggleAuthPasswordVisibility() {
  setAuthPasswordVisibility($('authPassword').type === 'password');
}

function toggleAuthMode() {
  authMode = authMode === 'login' || authMode === 'reset'
    ? (authMode === 'reset' ? 'login' : 'register')
    : 'login';
  renderAuthMode();
}

function requestPasswordReset() {
  authMode = 'reset';
  renderAuthMode();
  $('authEmail').focus();
}

async function submitAuth() {
  const email = $('authEmail').value.trim().toLowerCase();
  const password = $('authPassword').value;
  const name = $('authName').value.trim();
  if (!supabaseClient) return toast('ยังไม่ได้ตั้งค่า Supabase');
  if (authMode !== 'recovery' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return toast('กรุณากรอกอีเมลให้ถูกต้อง');
  }
  if (authMode !== 'reset' && password.length < 6) {
    return toast('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
  }
  if (authMode === 'register' && !name) return toast('กรุณากรอกชื่อผู้ใช้');
  try {
    let result;
    if (authMode === 'reset') {
      result = await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}${window.location.pathname}`
      });
    } else if (authMode === 'recovery') {
      result = await supabaseClient.auth.updateUser({password});
    } else {
      result = authMode === 'register'
        ? await supabaseClient.auth.signUp({
            email,
            password,
            options:{data:{full_name:name}}
          })
        : await supabaseClient.auth.signInWithPassword({email, password});
    }
    if (result.error) throw result.error;
    $('authPassword').value = '';
    if (authMode === 'reset') {
      closeAuth();
      toast('ส่งลิงก์รีเซ็ตรหัสผ่านไปที่อีเมลแล้ว');
      return;
    }
    if (authMode === 'recovery') {
      closeAuth();
      toast('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
      return;
    }
    if (!result.data.session) {
      closeAuth();
      toast('สมัครสมาชิกแล้ว กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ');
      return;
    }
    await syncAuthSession(result.data.session);
    if (!$('customerName').value) $('customerName').value = currentUser.name;
    closeAuth();
    toast(`ยินดีต้อนรับ ${currentUser.name}`);
  } catch(error) {
    const actionMessage = authMode === 'register'
      ? 'สมัครสมาชิกไม่สำเร็จ'
      : authMode === 'reset'
        ? 'ส่งลิงก์รีเซ็ตรหัสผ่านไม่สำเร็จ'
        : authMode === 'recovery'
          ? 'เปลี่ยนรหัสผ่านไม่สำเร็จ'
          : 'เข้าสู่ระบบไม่สำเร็จ';
    reportBackendError(actionMessage, error);
  }
}

async function loginFacebook() {
  if (!supabaseClient) return toast('ยังไม่ได้ตั้งค่า Supabase');
  try {
    const {error} = await supabaseClient.auth.signInWithOAuth({
      provider:'facebook',
      options:{redirectTo:window.location.href}
    });
    if (error) reportBackendError('เข้าสู่ระบบ Facebook ไม่สำเร็จ', error);
  } catch(error) {
    reportBackendError('เข้าสู่ระบบ Facebook ไม่สำเร็จ', error);
  }
}

async function logout() {
  if (!supabaseClient) return toast('ยังไม่ได้ตั้งค่า Supabase');
  try {
    const {error} = await supabaseClient.auth.signOut();
    if (error) throw error;
    currentUser = null;
    orders = [];
    savedAddress = null;
    adminMode = false;
    clearNewProductDraft();
    updateAccountButton();
    toast('ออกจากระบบแล้ว');
  } catch(error) {
    reportBackendError('ออกจากระบบไม่สำเร็จ', error);
  }
}

function toast(t) {
  const e = $('toast'); e.textContent = t; e.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = 'none', 1800);
}

function setActiveBottomNav(page) {
  document.querySelectorAll('.bottom-nav-item').forEach(button => {
    const active = button.dataset.page === page;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
}

function showPage(page, productIds = null) {
  closeCornerMenus();
  if (page === 'settings') {
    if (currentUser?.role === 'admin') openOrders(true);
    else openSettings();
    return;
  }
  const pageId = page;
  document.body.classList.toggle('coupon-wallet-active', pageId === 'coupons');
  if (pageId === 'shop') {
    shopProductIds = Array.isArray(productIds) ? productIds.map(Number) : null;
    cat = 'ทั้งหมด';
    q = '';
    ['homeSearch','search'].forEach(id => {
      const input = $(id);
      if (input) {
        input.value = '';
        input.setAttribute('readonly', '');
      }
    });
    renderProducts();
  }
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  $(pageId).classList.add('active');
  const navPage = {shop:'home', checkout:'cart', coupons:'cart', detail:'home', orders:adminMode ? 'settings' : 'home'}[pageId] || pageId;
  setActiveBottomNav(navPage);
  if (pageId === 'cart') renderCart();
  if (pageId === 'checkout') renderCheckout();
  if (pageId === 'coupons') renderCouponWallet();
  if (pageId === 'orders') renderOrders();
  if (pageId === 'home') {
    cat = 'ทั้งหมด';
    q = '';
    const homeSearch = $('homeSearch');
    if (homeSearch) {
      homeSearch.value = '';
      homeSearch.setAttribute('readonly', '');
    }
    renderProducts();
    renderHomeOrderStatus();
  }
  if (pageId === 'favorites') renderFavorites();
  if (pageId === 'contact') {
    renderContactFormDefaults();
    loadStoreContact().catch(error => {
      $('storeContactDetails').textContent = 'โหลดข้อมูลร้านไม่สำเร็จ กรุณาลองใหม่ภายหลัง';
      reportBackendError('โหลดข้อมูลติดต่อร้านไม่สำเร็จ', error);
    });
  }
  window.scrollTo(0,0);
}

function showBestSellers() {
  showPage('shop', BEST_SELLER_IDS);
}

function showProductCategory(category) {
  if (!CATS.includes(category)) return showPage('shop');
  showPage('shop');
  cat = category;
  renderProducts();
}

function returnToShop() {
  showPage('shop', shopProductIds);
}

function openOrders(a) {
  if (!a && !currentUser) {
    openAuth();
    return toast('กรุณาเข้าสู่ระบบเพื่อดูออเดอร์');
  }
  if (a && (!currentUser || currentUser.role !== 'admin')) {
    return toast('บัญชีนี้ไม่มีสิทธิ์เข้าหลังร้าน');
  }
  adminMode = a;
  loadOrdersFromDatabase().then(renderOrders).catch(error => reportBackendError('โหลดออเดอร์ไม่สำเร็จ', error));
  showPage('orders');
}

function clearAdminRealtime() {
  if (notificationChannel && supabaseClient) {
    const channel = notificationChannel;
    supabaseClient.removeChannel(channel).catch(error => console.error('Could not remove notification channel', error));
  }
  notificationChannel = null;
  notificationUserId = null;
  storeNotifications = [];
  unreadNotificationCount = 0;
}

async function loadStoreNotifications() {
  if (!currentUser || currentUser.role !== 'admin') return;
  const [listResult, countResult] = await Promise.all([
    supabaseClient
      .from('market_store_notifications')
      .select('id,type,message,related_order_id,contact_message_id,created_at,read_at')
      .order('created_at', {ascending:false})
      .limit(100),
    supabaseClient
      .from('market_store_notifications')
      .select('id', {count:'exact', head:true})
      .is('read_at', null)
  ]);
  if (listResult.error) throw listResult.error;
  if (countResult.error) throw countResult.error;
  const realtimeRows = storeNotifications;
  storeNotifications = [...(listResult.data || []), ...realtimeRows]
    .filter((notification, index, list) => list.findIndex(item => item.id === notification.id) === index)
    .sort((a,b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0,100);
  unreadNotificationCount = countResult.count || 0;
  notificationLoadError = '';
  renderNotificationBadge();
}

function renderNotificationBadge() {
  const badge = document.querySelector('[data-notification-badge]');
  if (!badge) return;
  badge.textContent = String(unreadNotificationCount);
  badge.hidden = unreadNotificationCount < 1;
}

function setupAdminRealtime() {
  if (!supabaseClient || !currentUser || currentUser.role !== 'admin') return Promise.resolve();
  if (notificationChannel && notificationUserId === currentUser.id) return Promise.resolve();
  clearAdminRealtime();
  notificationUserId = currentUser.id;
  notificationLoadError = '';
  notificationChannel = supabaseClient
    .channel(`market-store-notifications-${currentUser.id}`)
    .on('postgres_changes', {
      event:'INSERT',
      schema:'public',
      table:'market_store_notifications'
    }, payload => {
      const notification = payload.new;
      if (!storeNotifications.some(item => item.id === notification.id)) unreadNotificationCount += 1;
      storeNotifications = [notification, ...storeNotifications.filter(item => item.id !== notification.id)].slice(0,100);
      if (adminMode && $('orders').classList.contains('active') && adminView === 'notifications') renderOrders();
      else renderNotificationBadge();
      toast(notification.message);
    })
    .subscribe(status => {
      if (['CHANNEL_ERROR','TIMED_OUT'].includes(status) && !notificationLoadError) {
        notificationLoadError = `สถานะการเชื่อมต่อ Realtime: ${status}`;
        reportBackendError('เชื่อมต่อแจ้งเตือนหลังร้านไม่สำเร็จ', notificationLoadError);
      }
    });
  loadStoreNotifications()
    .then(() => {
      if (adminMode && $('orders').classList.contains('active')) renderOrders();
    })
    .catch(error => {
      notificationLoadError = error.message || String(error);
      reportBackendError('โหลดการแจ้งเตือนหลังร้านไม่สำเร็จ', error);
    });
  return Promise.resolve();
}

async function setAdminView(view) {
  if (!currentUser || currentUser.role !== 'admin') return toast('บัญชีนี้ไม่มีสิทธิ์เข้าหลังร้าน');
  adminView = view;
  renderOrders();
  try {
    if (view === 'members') await loadMemberProfiles();
    if (view === 'reports') await loadAdminSalesReport();
    if (view === 'notifications') await loadStoreNotifications();
    if (view === 'contact') await Promise.all([loadStoreContact(), loadContactMessages()]);
    renderOrders();
  } catch(error) {
    reportBackendError('โหลดข้อมูลส่วนหลังร้านไม่สำเร็จ', error);
  }
}

async function showActiveAdminOrders() {
  orderQuery = '';
  orderFilter = 'ทั้งหมด';
  await setAdminView('dashboard');
  $('adminOrderToolbar')?.scrollIntoView({behavior:'smooth', block:'start'});
}

async function setAdminManagementView(view) {
  if (!requireAdminAction()) return;
  if (!['list','add','deliveryZones','coupons'].includes(view)) return;
  adminManagementView = view;
  if (view === 'coupons') {
    try {
      await loadCouponsFromDatabase();
    } catch(error) {
      return reportBackendError('โหลดรายการคูปองไม่สำเร็จ', error);
    }
  }
  renderOrders();
}

function setProductCardExpanded(id, expanded) {
  if (expanded) expandedProductIds.add(id);
  else expandedProductIds.delete(id);
}

async function loadMemberProfiles() {
  const results = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const {data, error} = await supabaseClient
      .from('market_profiles')
      .select('id,display_name,phone,created_at')
      .eq('role', 'customer')
      .order('created_at', {ascending:false})
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    results.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  memberProfiles = results;
}

function defaultSalesReportRange() {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 29);
  return {from:localDateKey(from), to:localDateKey(to)};
}

async function loadAdminSalesReport() {
  if (!currentUser || currentUser.role !== 'admin') return;
  const defaults = defaultSalesReportRange();
  const from = $('reportFrom')?.value || salesReport?.from || defaults.from;
  const to = $('reportTo')?.value || salesReport?.to || defaults.to;
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  const dayCount = Math.floor((end - start) / 86400000) + 1;
  if (!Number.isFinite(dayCount) || dayCount < 1 || dayCount > 366) {
    salesReport = {from, to, rows:[]};
    salesReportError = 'เลือกช่วงวันที่ไม่เกิน 366 วันและวันเริ่มต้นต้องไม่เกินวันสิ้นสุด';
    renderOrders();
    return;
  }
  const endExclusive = new Date(end);
  endExclusive.setDate(endExclusive.getDate() + 1);
  salesReport = {from, to, rows:[], loading:true};
  salesReportError = '';
  renderOrders();
  try {
    const rows = [];
    const pageSize = 1000;
    for (let offset = 0; ; offset += pageSize) {
      const {data, error} = await supabaseClient
        .from('market_orders')
        .select('created_at,subtotal,discount,delivery_fee,final_total,status')
        .gte('created_at', start.toISOString())
        .lt('created_at', endExclusive.toISOString())
        .eq('status', 'delivered')
        .order('created_at', {ascending:true})
        .range(offset, offset + pageSize - 1);
      if (error) throw error;
      rows.push(...(data || []));
      if (offset >= 100000 && data && data.length) throw new Error('ข้อมูลในช่วงวันที่มีจำนวนมากเกินกว่าจะโหลดรายงานได้');
      if (!data || data.length < pageSize) break;
    }
    salesReport = {from, to, rows};
  } catch(error) {
    salesReportError = error.message || String(error);
    throw error;
  } finally {
    if (adminMode && $('orders').classList.contains('active') && adminView === 'reports') renderOrders();
  }
}

async function markStoreNotificationRead(notificationId) {
  try {
    const wasUnread = storeNotifications.some(item => item.id === notificationId && !item.read_at);
    const {error} = await supabaseClient
      .from('market_store_notifications')
      .update({read_at:new Date().toISOString()})
      .eq('id', notificationId);
    if (error) throw error;
    storeNotifications = storeNotifications.map(item =>
      item.id === notificationId ? {...item, read_at:new Date().toISOString()} : item
    );
    if (wasUnread) unreadNotificationCount = Math.max(0, unreadNotificationCount - 1);
    renderOrders();
  } catch(error) {
    reportBackendError('อัปเดตการแจ้งเตือนไม่สำเร็จ', error);
  }
}

async function markAllStoreNotificationsRead() {
  try {
    const readAt = new Date().toISOString();
    const {error} = await supabaseClient
      .from('market_store_notifications')
      .update({read_at:readAt})
      .is('read_at', null);
    if (error) throw error;
    storeNotifications = storeNotifications.map(item => item.read_at ? item : {...item, read_at:readAt});
    unreadNotificationCount = 0;
    renderOrders();
  } catch(error) {
    reportBackendError('ทำเครื่องหมายแจ้งเตือนไม่สำเร็จ', error);
  }
}

function renderMemberRows() {
  const filtered = memberProfiles.filter(profile =>
    `${profile.display_name || ''} ${profile.phone || ''} ${profile.id}`.toLowerCase().includes(memberQuery.toLowerCase())
  );
  return filtered.length ? filtered.map(profile => `
    <tr>
      <td>${esc(profile.display_name || 'ไม่ระบุชื่อ')}<br><small>${esc(profile.id.slice(0,8))}…</small></td>
      <td>${esc(profile.phone || '—')}</td>
      <td>${formatDateTime(profile.created_at)}</td>
    </tr>`).join('') : '<tr><td colspan="3" class="history-empty">ไม่พบสมาชิก</td></tr>';
}

function renderAdminMembers() {
  return `
    <section class="panel history-panel">
      <h2>สมาชิก (${memberProfiles.length})</h2>
      <div class="admin-toolbar"><input value="${esc(memberQuery)}" placeholder="ค้นหาชื่อ เบอร์โทร หรือรหัสสมาชิก" oninput="memberQuery=this.value;document.getElementById('memberRows').innerHTML=renderMemberRows()"></div>
      <table class="history-table">
        <thead><tr><th>สมาชิก</th><th>เบอร์โทรศัพท์</th><th>สมัครเมื่อ</th></tr></thead>
        <tbody id="memberRows">${renderMemberRows()}</tbody>
      </table>
    </section>`;
}

function renderSalesReportBuckets() {
  if (!salesReport) return [];
  const start = new Date(`${salesReport.from}T00:00:00`);
  const end = new Date(`${salesReport.to}T00:00:00`);
  const dayCount = Math.floor((end - start) / 86400000) + 1;
  if (!Number.isFinite(dayCount) || dayCount < 1 || dayCount > 366) return [];
  const monthly = dayCount > 62;
  const buckets = new Map();
  for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
    const day = localDateKey(date);
    const key = monthly ? day.slice(0,7) : day;
    if (!buckets.has(key)) {
      buckets.set(key, {
        key,
        label:monthly
          ? date.toLocaleDateString('th-TH', {month:'short',year:'2-digit'})
          : date.toLocaleDateString('th-TH', {day:'numeric',month:'short'}),
        total:0,
        count:0
      });
    }
  }
  (salesReport.rows || []).forEach(row => {
    const day = localDateKey(new Date(row.created_at));
    const key = monthly ? day.slice(0,7) : day;
    const bucket = buckets.get(key);
    if (!bucket) return;
    const total = row.final_total != null
      ? Number(row.final_total)
      : Math.max(0, Number(row.subtotal) - Number(row.discount)) + Number(row.delivery_fee);
    bucket.total += total;
    bucket.count += 1;
  });
  return [...buckets.values()];
}

function renderAdminReports() {
  const defaults = defaultSalesReportRange();
  const from = salesReport?.from || defaults.from;
  const to = salesReport?.to || defaults.to;
  const rows = salesReport?.rows || [];
  const reportDayCount = salesReport
    ? Math.floor((new Date(`${salesReport.to}T00:00:00`) - new Date(`${salesReport.from}T00:00:00`)) / 86400000) + 1
    : 0;
  const total = rows.reduce((sum,row) => sum + (row.final_total != null
    ? Number(row.final_total)
    : Math.max(0, Number(row.subtotal) - Number(row.discount)) + Number(row.delivery_fee)), 0);
  const buckets = renderSalesReportBuckets();
  const max = Math.max(...buckets.map(bucket => bucket.total), 0);
  return `
    <section class="panel sales-report-panel">
      <h2>รายงานยอดขาย</h2>
      <div class="admin-toolbar sales-report-filter">
        <label>ตั้งแต่ <input id="reportFrom" type="date" value="${esc(from)}"></label>
        <label>ถึง <input id="reportTo" type="date" value="${esc(to)}"></label>
        <button type="button" onclick="loadAdminSalesReport().catch(error=>reportBackendError('โหลดรายงานยอดขายไม่สำเร็จ',error))">แสดงรายงาน</button>
      </div>
      ${salesReportError ? `<p class="report-error" role="alert">${esc(salesReportError)}</p>` : ''}
      ${salesReport?.loading ? '<p role="status">กำลังโหลดรายงาน…</p>' : ''}
      <div class="report-grid">
        <div class="report-card">ยอดขายสุทธิ<strong>${money(total)}</strong></div>
        <div class="report-card">จำนวนออเดอร์<strong>${rows.length}</strong></div>
        <div class="report-card">เฉลี่ยต่อออเดอร์<strong>${money(rows.length ? total / rows.length : 0)}</strong></div>
      </div>
      ${buckets.length ? `
        <div class="sales-chart" role="img" aria-label="กราฟยอดขายตามช่วงวันที่">
          ${buckets.map(bucket => {
            const height = max ? Math.max(3, bucket.total / max * 100) : 0;
            return `<div class="sales-chart-column" title="${esc(bucket.label)}: ${esc(money(bucket.total))}">
              <span class="sales-chart-value">${esc(money(bucket.total))}</span>
              <span class="sales-chart-bar" style="height:${height}%"></span>
              <span class="sales-chart-label">${esc(bucket.label)}</span>
            </div>`;
          }).join('')}
        </div>
        <p class="note">${reportDayCount > 62 ? 'แสดงยอดรวมรายเดือน' : 'แสดงยอดรวมรายวัน'} • นับเฉพาะออเดอร์ที่ส่งสำเร็จ</p>
      ` : '<p class="history-empty">ไม่มีออเดอร์ในช่วงวันที่นี้</p>'}
    </section>`;
}

function renderAdminNotifications() {
  const unread = unreadNotificationCount;
  return `
    <section class="panel history-panel">
      <div class="admin-heading"><h2>การแจ้งเตือนร้าน (${unread} ยังไม่อ่าน)</h2>
        ${unread ? '<button type="button" onclick="markAllStoreNotificationsRead()">อ่านทั้งหมดแล้ว</button>' : ''}
      </div>
      ${notificationLoadError ? `<p class="report-error" role="alert">${esc(notificationLoadError)}</p>` : ''}
      ${storeNotifications.length ? `<div class="store-notification-list">${storeNotifications.map(item => `
        <article class="store-notification ${item.read_at ? 'read' : 'unread'}">
          <div><strong>${esc(item.message)}</strong><small>${formatDateTime(item.created_at)}</small></div>
          ${item.related_order_id ? `<button type="button" onclick="setAdminView('dashboard')">เปิดคำสั่งซื้อ #${displayOrderNumber(orders.find(order => order.id === Number(item.related_order_id)) || {id:item.related_order_id})}</button>` : ''}
          ${!item.read_at ? `<button class="secondary" type="button" onclick="markStoreNotificationRead(${item.id})">อ่านแล้ว</button>` : ''}
        </article>`).join('')}</div>` : '<p class="history-empty">ยังไม่มีการแจ้งเตือน</p>'}
    </section>`;
}

function renderAdminContact() {
  const contact = storeContact || {phone:'',email:'',address:'',hours:''};
  return `
    <section class="panel contact-admin-panel">
      <h2>ข้อมูลติดต่อที่แสดงให้ลูกค้า</h2>
      <div class="contact-admin-grid">
        <label>โทรศัพท์ร้าน<input id="storeContactPhone" type="tel" maxlength="30" value="${esc(contact.phone || '')}"></label>
        <label>อีเมลร้าน<input id="storeContactEmail" type="email" maxlength="254" value="${esc(contact.email || '')}"></label>
        <label>ที่อยู่ร้าน<textarea id="storeContactAddress" maxlength="500">${esc(contact.address || '')}</textarea></label>
        <label>เวลาทำการ<input id="storeContactHours" maxlength="160" value="${esc(contact.hours || '')}"></label>
      </div>
      <button type="button" onclick="saveStoreContact()">บันทึกข้อมูลร้าน</button>
    </section>
    <section class="panel history-panel">
      <h2>ข้อความจากลูกค้า (${contactMessages.length})</h2>
      ${contactMessages.length ? `<div class="contact-message-list">${contactMessages.map(message => `
        <article class="contact-message-card ${message.resolved_at ? 'resolved' : ''}">
          <div class="admin-heading"><strong>${esc(message.name)} • ${esc(message.email)}${message.phone ? ' • ' + esc(message.phone) : ''}</strong>
            <small>${formatDateTime(message.created_at)}</small></div>
          <p>${esc(message.message)}</p>
          <div class="order-actions"><span>${message.resolved_at ? 'จัดการแล้ว' : 'รอติดตาม'}</span>
            <button type="button" class="${message.resolved_at ? 'secondary' : ''}" onclick="setContactMessageResolved(${message.id},${message.resolved_at ? 'false' : 'true'})">${message.resolved_at ? 'เปิดติดตามอีกครั้ง' : 'ทำเครื่องหมายว่าจัดการแล้ว'}</button>
          </div>
        </article>`).join('')}</div>` : '<p class="history-empty">ยังไม่มีข้อความจากลูกค้า</p>'}
    </section>`;
}

function renderProducts() {
  const selectableProducts = shopProductIds
    ? products.filter(p => shopProductIds.includes(p.id) && p.active !== false)
    : products.filter(p => p.active !== false);
  const shopCategories = shopProductIds
    ? ['ทั้งหมด', ...CATS.slice(1).filter(category => selectableProducts.some(p => p.cat === category))]
    : CATS;
  const categoryMarkup = shopCategories.map(c =>
    `<button class="category-chip ${c === cat ? 'active' : ''}" onclick="cat='${c}';renderProducts()">${c === 'ไก่' ? 'ไก่สด' : c}</button>`).join('');
  const categoryNav = $('cats');
  if (categoryNav) categoryNav.innerHTML = categoryMarkup;
  const list = products.filter(p => p.active !== false &&
  (cat === 'ทั้งหมด' || p.cat === cat) && (!q || (p.name + ',' + p.kw + ',' + p.cat).includes(q)));
  const shopList = shopProductIds ? list.filter(p => shopProductIds.includes(p.id)) : list;
  const productsMarkup = productList => productList.length ? productList.map(p => `
    <article class="product">
      <button class="favorite-button ${isFavorite(p.id) ? 'active' : ''}" onclick="toggleFavorite(${p.id})" aria-label="${isFavorite(p.id) ? 'นำออกจากรายการโปรด' : 'เพิ่มในรายการโปรด'} ${esc(p.name)}">${isFavorite(p.id) ? '♥' : '♡'}</button>
      <button class="product-image-button" onclick="viewProduct(${p.id})" aria-label="ดูรายละเอียด ${esc(p.name)}">
        ${pic(p)}
      </button>
      <h3>${esc(p.name)}</h3>
      <div class="product-card-footer">
        <div class="product-card-info">
          <p>฿ ${p.price} / ${esc(p.unit)}</p>
          <small class="product-stock">คงเหลือ ${getAvailableStock(p).toLocaleString('th-TH', {maximumFractionDigits:2})} ${esc(p.unit)}</small>
        </div>
        <button class="product-add-button" ${getAvailableStock(p) <= 0 || isProductExpired(p) ? 'disabled' : ''} onclick="addToCartFromProducts(${p.id})" aria-label="เพิ่ม ${esc(p.name)} ลงตะกร้า">+</button>
      </div>
    </article>`).join('') : '<p class="empty-products">ไม่พบสินค้าที่ค้นหา ลองคำอื่นดูนะครับ</p>';
  const bestSellers = list.filter(p => BEST_SELLER_IDS.includes(p.id));
  $('bestSellers').innerHTML = productsMarkup(bestSellers);
  $('bestSellersSection').hidden = bestSellers.length === 0;
  $('homeNoProducts').hidden = list.length > 0;
  $('products').innerHTML = productsMarkup(shopList);
  updateFavoriteCount();
}

function getAvailableStock(product) {
  const cartItem = cart.find(item => item.id === product.id);
  return Math.max(0, r2(Number(product.stock) - (cartItem ? cartItem.qty : 0)));
}

function renderProductAvailability() {
  renderProducts();
  renderFavorites();
  if ($('detail').classList.contains('active')) {
    const product = byId(selected);
    if (product) {
      $('detailDesc').textContent = product.desc +
        ` (เหลือ ${getAvailableStock(product).toLocaleString('th-TH', {maximumFractionDigits:2})} ${product.unit})`;
    }
  }
}

function isFavorite(id) {
  return favorites.includes(Number(id));
}

function updateFavoriteCount() {
  const count = $('favoriteCount');
  if (count) count.textContent = favorites.length;
}

function saveFavorites() {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  } catch(error) {
    console.error('Could not save favorites', error);
  }
  updateFavoriteCount();
}

function toggleFavorite(id) {
  id = Number(id);
  const product = byId(id);
  if (!product) return;
  if (isFavorite(id)) {
    favorites = favorites.filter(favoriteId => favoriteId !== id);
    toast(`นำ ${product.name} ออกจากรายการโปรดแล้ว`);
  } else {
    favorites.push(id);
    toast(`บันทึก ${product.name} ในรายการโปรดแล้ว`);
  }
  saveFavorites();
  renderProducts();
  renderFavorites();
  updateDetailFavoriteButton();
}

function renderFavorites() {
  const favoriteProducts = favorites
    .map(id => byId(id))
    .filter(p => p && p.active !== false);
  $('favoriteEmpty').hidden = favoriteProducts.length > 0;
  $('favoriteProducts').innerHTML = favoriteProducts.length ? favoriteProducts.map(p => `
    <article class="product">
      <button class="favorite-button active" onclick="toggleFavorite(${p.id})" aria-label="นำออกจากรายการโปรด ${esc(p.name)}">♥</button>
      <button class="product-image-button" onclick="viewProduct(${p.id})" aria-label="ดูรายละเอียด ${esc(p.name)}">
        ${pic(p)}
      </button>
      <h3>${esc(p.name)}</h3>
      <div class="product-card-footer">
        <div class="product-card-info">
          <p>฿ ${p.price} / ${esc(p.unit)}</p>
          <small class="product-stock">คงเหลือ ${getAvailableStock(p).toLocaleString('th-TH', {maximumFractionDigits:2})} ${esc(p.unit)}</small>
        </div>
        <button class="product-add-button" ${getAvailableStock(p) <= 0 || isProductExpired(p) ? 'disabled' : ''} onclick="addToCartFromProducts(${p.id})" aria-label="เพิ่ม ${esc(p.name)} ลงตะกร้า">+</button>
      </div>
    </article>`).join('') : '';
}

function setSearchQuery(value) {
  const term = value.trim();
  const fromHome = $('home').classList.contains('active');

  // ค้นหาจากหน้าแรก: เปิดหน้าสินค้าก่อน เพื่อให้เห็นผลลัพธ์
  if (fromHome && term) {
    showPage('shop'); // showPage ล้างช่องค้นหา จึงต้องใส่ค่ากลับหลังจากนั้น
    q = term;
    ['homeSearch', 'search'].forEach(id => {
      const input = $(id);
      if (input) input.value = value;
    });
    renderProducts();
    const shopInput = $('search');
    if (shopInput) {
      shopInput.removeAttribute('readonly');
      shopInput.focus();
      shopInput.setSelectionRange(value.length, value.length);
    }
    return;
  }

  q = term;
  ['homeSearch', 'search'].forEach(id => {
    const input = $(id);
    if (input && input.value !== value) input.value = value;
  });
  renderProducts();
}


function viewProduct(id) {
  selected = id; const p = byId(id);
  $('detailPic').innerHTML = pic(p);
  $('detailPic').querySelector('img,.emo').style.maxWidth = '250px';
  $('detailName').textContent = p.name;
  $('detailPrice').textContent = `${p.price} บาท/${p.unit}`;
  $('detailDesc').textContent = p.desc +
    ` (เหลือ ${getAvailableStock(p).toLocaleString('th-TH', {maximumFractionDigits:2})} ${p.unit})`;
  $('detailNote').textContent = isProductExpired(p) ? 'สินค้าหมดอายุ ไม่สามารถสั่งซื้อได้'
    : (p.w ? 'สั่งแบบประมาณ ราคาจริงคิดตามน้ำหนักที่ชั่งจริง' : '');
  updateDetailFavoriteButton();
  showPage('detail');
}

function updateDetailFavoriteButton() {
  const button = $('detailFavoriteButton');
  if (!button) return;
  const active = isFavorite(selected);
  button.classList.toggle('active', active);
  button.textContent = active ? '♥ ในรายการโปรด' : '♡ เพิ่มรายการโปรด';
}

function addToCart(id, n) {
  const p = byId(id); n = n || step(p);
  if (!p || p.active === false || isProductExpired(p)) {
    toast('สินค้านี้ไม่พร้อมจำหน่าย');
    return false;
  }
  const it = cart.find(i => i.id === id);
  const want = r2((it ? it.qty : 0) + n);
  if (want > p.stock) { toast(`${p.name} เหลือ ${getAvailableStock(p)} ${p.unit}`); return false; }
  if (it) it.qty = want; else cart.push({id, qty:n});
  refreshCartViews();
  toast(`เพิ่ม ${p.name} แล้ว`);
  return true;
}

function addToCartFromProducts(id) {
  addToCart(id);
}

function changeProductQty(id, dir) {
  const p = byId(id);
  const it = cart.find(i => i.id === id);
  if (!it) return;
  const next = r2(it.qty + dir * step(p));
  if (next > p.stock) return toast(`${p.name} เหลือ ${p.stock} ${p.unit}`);
  if (next <= 0) {
    cart = cart.filter(i => i.id !== id);
  } else {
    it.qty = next;
  }
  refreshCartViews();
}

function removeProductFromCart(id) {
  const p = byId(id);
  cart = cart.filter(i => i.id !== id);
  refreshCartViews();
  toast(`ลบ ${p.name} จากตะกร้าแล้ว`);
}

function refreshCartViews() {
  updateCount();
  renderProductAvailability();
  if ($('cart').classList.contains('active')) renderCart();
  if ($('checkout').classList.contains('active')) renderCheckout();
}

function updateCount() {
  const totalCount = cart.length;
  const accountCartCount = $('accountCartCount');
  if (accountCartCount) accountCartCount.textContent = totalCount;
  $('cartCount').textContent = totalCount;
  $('bottomCartCount').textContent = totalCount;
  $('bottomCartCount').hidden = totalCount === 0;
  $('bottomCartButton').setAttribute('aria-label',
    totalCount ? `ตะกร้า มีสินค้า ${totalCount} รายการ` : 'ตะกร้า');
  const fc = $('floatingCart');
  if (cart.length > 0) {
    fc.classList.add('show');
    $('floatCount').textContent = totalCount;
  } else {
    fc.classList.remove('show');
    $('floatCount').textContent = '0';
  }
}

const total = () => cart.reduce((s,i) => s + byId(i.id).price * i.qty, 0);
function changeQty(id, dir) {
const it = cart.find(i => i.id === id), 
      p = byId(id);
const next = r2(it.qty + dir * step(p));
      if (next > p.stock) return toast(`${p.name} เหลือ ${p.stock} ${p.unit}`);
      it.qty = next;
      if (it.qty <= 0) cart = cart.filter(i => i.id !== id);
  refreshCartViews();
}

function removeItem(id) { cart = cart.filter(i => i.id !== id);
  refreshCartViews();
}

function renderCart() {
  $('cartItems').innerHTML = cart.length ? cart.map(i => {
    const p = byId(i.id);
    return `<article class="cart-item">
      <div class="cart-item-product">
        <div class="cart-item-image">${pic(p)}</div>
        <div><h3>${esc(p.name)}</h3><span>${money(p.price)}/${esc(p.unit)}</span></div>
      </div>
      <div class="cart-item-controls">
        <button class="quantity-button" onclick="changeQty(${p.id},-1)" aria-label="ลดจำนวน ${esc(p.name)}">−</button>
        <strong>${esc(qtyText(p,i.qty))}</strong>
        <button class="quantity-button" onclick="changeQty(${p.id},1)" aria-label="เพิ่มจำนวน ${esc(p.name)}">+</button>
        <button class="cart-remove-button" type="button" onclick="removeProductFromCart(${p.id})" aria-label="ลบ ${esc(p.name)} ออกจากตะกร้า" title="ลบสินค้า">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 10v6m4-6v6"/>
          </svg>
        </button>
      </div>
    </article>`;
  }).join('') : '<p>ยังไม่มีสินค้าในตะกร้า</p>';
  const est = cart.some(i => byId(i.id).w);
  const subtotal = total();
  const discount = couponDiscount(activeCouponCode, subtotal);
  const deliveryZone = getDeliveryZone($('customerPostalCode')?.value);
  const deliveryFee = deliveryZone ? deliveryZone.fee : 0;
  $('cartSubtotal').textContent = `฿ ${subtotal.toLocaleString('th-TH')}`;
  $('cartDelivery').textContent = deliveryZone
    ? money(deliveryFee)
    : (!deliveryZonesReady
      ? 'โหลดโซนจัดส่งไม่สำเร็จ'
      : (deliveryZones.length ? 'คำนวณเมื่อระบุรหัสไปรษณีย์' : 'ยังไม่ได้กำหนดโซนจัดส่ง'));
  $('cartDiscount').textContent = `− ฿ ${discount.toLocaleString('th-TH')}`;
  $('cartTotal').innerHTML = `<span>${est ? 'ยอดประมาณ' : 'รวมทั้งหมด'}</span><strong>฿ ${(subtotal + deliveryFee - discount).toLocaleString('th-TH')}</strong>`;
  $('cartNote').textContent = est ? '* สินค้าขายตามน้ำหนัก ราคาจริงคิดหลังชั่ง อาจเพิ่มหรือลดเล็กน้อย' : '';
}

function getDeliveryZone(postalCode) {
  const value = String(postalCode || '').trim();
  if (!/^[0-9]{5}$/.test(value)) return null;
  return deliveryZones.find(zone => zone.active && zone.postalCodes.includes(value)) || null;
}

function findCoupon(code) {
  return coupons.find(coupon => coupon.code === code);
}

function savedCouponsStorageKey(userId = currentUser ? currentUser.id : 'guest') {
  return `marketSavedCoupons:${userId}`;
}

function getSavedCouponCodes(userId) {
  try {
    const stored = JSON.parse(localStorage.getItem(savedCouponsStorageKey(userId)) || '[]');
    return Array.isArray(stored) ? stored.filter(code => typeof code === 'string') : [];
  } catch(error) {
    console.error('อ่านคูปองที่เก็บไว้ไม่สำเร็จ', error);
    return [];
  }
}

function saveCouponCodes(codes, userId) {
  try {
    localStorage.setItem(savedCouponsStorageKey(userId), JSON.stringify([...new Set(codes)]));
    return true;
  } catch(error) {
    console.error('บันทึกคูปองที่เก็บไว้ไม่สำเร็จ', error);
    toast('บันทึกคูปองไม่สำเร็จ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์');
    return false;
  }
}

function couponUnavailableReason(coupon) {
  if (!coupon || !coupon.active) return 'คูปองปิดใช้งาน';
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) return 'คูปองหมดอายุแล้ว';
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return 'ใช้สิทธิ์ครบแล้ว';
  return '';
}

function couponDescription(coupon) {
  const discount = coupon.kind === 'percent'
    ? `ลด ${coupon.value}%${coupon.maxDiscount == null ? '' : ` สูงสุด ${money(coupon.maxDiscount)}`}`
    : `ลด ${money(coupon.value)}`;
  return `${discount} ${coupon.minOrder > 0 ? `สำหรับคำสั่งซื้อตั้งแต่ ${money(coupon.minOrder)}` : 'ไม่มีขั้นต่ำ'}`;
}

function openCouponWallet() {
  couponWalletReturnPage = $('checkout').classList.contains('active')
    ? 'checkout'
    : $('cart').classList.contains('active') ? 'cart' : 'home';
  couponWalletHistory = false;
  showPage('coupons');
}

function closeCouponWallet() {
  showPage(couponWalletReturnPage);
}

function setCouponWalletCategory(category) {
  if (!['all','percent','fixed','saved'].includes(category)) return;
  couponWalletCategory = category;
  couponWalletFilter = 'all';
  couponWalletHistory = false;
  renderCouponWallet();
}

function setCouponWalletFilter(filter) {
  if (!['all','uncollected','expiring'].includes(filter)) return;
  couponWalletFilter = filter;
  renderCouponWallet();
}

function toggleCouponHistory() {
  couponWalletHistory = !couponWalletHistory;
  renderCouponWallet();
}

function useCouponFromWallet(code) {
  if (!getSavedCouponCodes().includes(code)) return toast('กรุณาเก็บคูปองก่อน');
  if (!cart.length) return toast('เพิ่มสินค้าลงตะกร้าก่อนใช้คูปอง');
  const unavailableReason = couponUnavailableReason(findCoupon(code));
  if (unavailableReason) return toast(unavailableReason);
  couponWalletReturnPage = 'checkout';
  showPage('checkout');
  $('couponCode').value = code;
  applyCoupon();
}

function showCouponTerms(code) {
  const coupon = findCoupon(code);
  if (!coupon) return;
  const expiry = coupon.expiresAt
    ? `หมดอายุ ${new Date(coupon.expiresAt).toLocaleDateString('th-TH')}`
    : 'ไม่มีวันหมดอายุ';
  const usage = coupon.usageLimit === null
    ? 'ไม่จำกัดจำนวนสิทธิ์'
    : `ใช้แล้ว ${coupon.usedCount} จาก ${coupon.usageLimit} สิทธิ์`;
  toast(`${couponDescription(coupon)} · ${expiry} · ${usage}`);
}

function renderCouponWallet() {
  const savedCodes = getSavedCouponCodes();
  const historyCoupons = orders.filter(order =>
    currentUser && order.userId === currentUser.id && order.couponCode && order.discount > 0
  );
  const categories = [
    {key:'all', title:'ทั้งหมด', count:coupons.length},
    {key:'percent', title:'เปอร์เซ็นต์', count:coupons.filter(coupon => coupon.kind === 'percent').length},
    {key:'fixed', title:'ส่วนลดบาท', count:coupons.filter(coupon => coupon.kind === 'fixed').length},
    {key:'saved', title:'เก็บแล้ว', count:coupons.filter(coupon => savedCodes.includes(coupon.code)).length}
  ];
  $('couponWalletTitle').textContent = couponWalletHistory ? 'ประวัติคูปอง' : 'คูปอง';
  $('couponWalletTabs').hidden = couponWalletHistory;
  $('couponWalletFilters').hidden = couponWalletHistory;
  $('couponWalletTabs').innerHTML = categories.map(category => `
    <button type="button" data-category="${category.key}"
      class="${couponWalletCategory === category.key && !couponWalletHistory ? 'active' : ''}"
      aria-pressed="${couponWalletCategory === category.key && !couponWalletHistory}"
      onclick="setCouponWalletCategory('${category.key}')">${category.title} ${category.count}</button>
  `).join('');
  document.querySelectorAll('#couponWalletFilters button').forEach(button => {
    const active = button.dataset.filter === couponWalletFilter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  $('couponWalletList').innerHTML = couponWalletHistory
    ? (!currentUser
      ? '<p class="coupon-wallet-empty">เข้าสู่ระบบเพื่อดูประวัติการใช้คูปอง</p>'
      : (historyCoupons.length ? historyCoupons.map(order => `
        <article class="coupon-history-card">
          <div><strong>ตลาดสดออนไลน์</strong><small>คำสั่งซื้อ #${displayOrderNumber(order)} · ${esc(formatDateTime(order.createdAt))}</small></div>
          <div class="coupon-history-details"><b>${esc(order.couponCode)}</b><span>ใช้ส่วนลด ${money(order.discount)}</span></div>
        </article>
      `).join('') : '<p class="coupon-wallet-empty">ยังไม่มีประวัติการใช้คูปอง</p>'))
    : (() => {
      let visibleCoupons = coupons;
      if (couponWalletCategory === 'percent' || couponWalletCategory === 'fixed') {
        visibleCoupons = visibleCoupons.filter(coupon => coupon.kind === couponWalletCategory);
      } else if (couponWalletCategory === 'saved') {
        visibleCoupons = visibleCoupons.filter(coupon => savedCodes.includes(coupon.code));
      }
      if (couponWalletFilter === 'uncollected') {
        visibleCoupons = visibleCoupons.filter(coupon => !savedCodes.includes(coupon.code));
      } else if (couponWalletFilter === 'expiring') {
        const soon = Date.now() + 3 * 24 * 60 * 60 * 1000;
        visibleCoupons = visibleCoupons.filter(coupon => {
          const expiry = coupon.expiresAt ? new Date(coupon.expiresAt).getTime() : 0;
          return expiry > Date.now() && expiry <= soon;
        });
      }
      return visibleCoupons.length ? visibleCoupons.map(coupon => {
        const saved = savedCodes.includes(coupon.code);
        const unavailableReason = couponUnavailableReason(coupon);
        const expiry = coupon.expiresAt ? new Date(coupon.expiresAt).getTime() : null;
        const remainingUses = coupon.usageLimit === null ? null : Math.max(0, coupon.usageLimit - coupon.usedCount);
        const usagePercent = coupon.usageLimit
          ? Math.min(100, Math.round(coupon.usedCount * 100 / coupon.usageLimit))
          : 0;
        let expiryText = 'ไม่มีวันหมดอายุ';
        if (expiry !== null) {
          const hoursRemaining = Math.ceil((expiry - Date.now()) / 3600000);
          expiryText = hoursRemaining <= 0
            ? 'คูปองหมดอายุแล้ว'
            : hoursRemaining < 24
              ? `หมดอายุใน ${hoursRemaining} ชั่วโมง`
              : `ใช้ได้อีก ${Math.ceil(hoursRemaining / 24)} วัน`;
        }
        const statusText = unavailableReason || (remainingUses === null
          ? expiryText
          : `ใช้ไปแล้ว ${coupon.usedCount}/${coupon.usageLimit} · เหลือ ${remainingUses} สิทธิ์`);
        return `<article class="market-coupon-card ${unavailableReason ? 'unavailable' : ''}">
          <div class="market-coupon-seller">
            <span class="market-coupon-store-icon" aria-hidden="true">⌂</span>
            <strong>ตลาดสดออนไลน์</strong><span aria-hidden="true">›</span>
          </div>
          <div class="market-coupon-ticket">
            <div class="market-coupon-content">
              <div class="market-coupon-badges">
                ${coupon.usageLimit !== null ? '<span>คูปองมีจำนวนจำกัด</span>' : '<span>คูปองร้านค้า</span>'}
                <span>คูปองจากตลาดสดออนไลน์</span>
              </div>
              <strong class="market-coupon-discount">${coupon.kind === 'percent'
                ? `ลด ${coupon.value}%`
                : `ลด ${money(coupon.value)}`}</strong>
              <p>${coupon.minOrder > 0 ? `สำหรับคำสั่งซื้อตั้งแต่ ${money(coupon.minOrder)}` : 'ไม่มีขั้นต่ำ'}</p>
              ${coupon.usageLimit !== null ? `<div class="market-coupon-progress"><span style="width:${usagePercent}%"></span></div>` : ''}
              <small class="${unavailableReason || (expiry !== null && expiry - Date.now() < 24 * 60 * 60 * 1000) ? 'urgent' : ''}">${esc(statusText)}</small>
            </div>
            <button type="button" class="market-coupon-action" ${unavailableReason ? 'disabled' : ''}
              onclick="${saved ? `useCouponFromWallet('${esc(coupon.code)}')` : `collectCoupon('${esc(coupon.code)}')`}">
              ${unavailableReason ? 'ใช้ไม่ได้' : saved ? 'ใช้' : 'เก็บ'}
            </button>
            <div class="market-coupon-terms">ใช้ได้กับคำสั่งซื้อในร้าน <button type="button" onclick="showCouponTerms('${esc(coupon.code)}')">เงื่อนไข</button></div>
          </div>
        </article>`;
      }).join('') : '<p class="coupon-wallet-empty">ไม่พบคูปองในหมวดนี้</p>';
    })();
}

function collectCoupon(code) {
  const coupon = findCoupon(code);
  const unavailableReason = couponUnavailableReason(coupon);
  if (unavailableReason) return toast(unavailableReason);
  const savedCodes = getSavedCouponCodes();
  if (savedCodes.includes(code)) return toast(`เก็บคูปอง ${code} ไว้แล้ว`);
  if (!saveCouponCodes([...savedCodes, code])) return;
  renderCouponWallet();
  if ($('checkout').classList.contains('active')) renderCheckout();
  toast(`เก็บคูปอง ${code} แล้ว`);
}

function clearAppliedCoupon() {
  activeCouponCode = '';
  couponMessageText = '';
  if ($('checkout').classList.contains('active')) renderCheckout();
}

function couponFailureReason(coupon, subtotal) {
  if (!coupon || !coupon.active) return 'ไม่พบรหัสคูปอง หรือคูปองปิดใช้งาน';
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) return 'คูปองหมดอายุแล้ว';
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return 'คูปองถูกใช้ครบจำนวนสิทธิ์แล้ว';
  if (subtotal < coupon.minOrder) return `ต้องซื้อครบ ${money(coupon.minOrder)}`;
  return '';
}

function couponDiscount(code, subtotal) {
  const coupon = findCoupon(code);
  if (couponFailureReason(coupon, subtotal)) return 0;
  const discount = coupon.kind === 'percent'
    ? Math.min(subtotal * coupon.value / 100, coupon.maxDiscount == null ? Infinity : coupon.maxDiscount)
    : coupon.value;
  const maximum = Math.min(
    Math.floor(subtotal),
    coupon.maxDiscount == null ? Infinity : Math.floor(coupon.maxDiscount)
  );
  return Math.min(maximum, Math.round(Math.max(0, discount)));
}

async function applyCoupon() {
  const code = $('couponCode').value;
  if (!code) {
    activeCouponCode = '';
    couponMessageText = 'เลือกคูปองที่เก็บไว้ก่อน';
    if ($('checkout').classList.contains('active')) renderCheckout();
    return;
  }
  if (!getSavedCouponCodes().includes(code)) {
    activeCouponCode = '';
    couponMessageText = 'กรุณาเก็บคูปองก่อนเลือกใช้';
    if ($('checkout').classList.contains('active')) renderCheckout();
    return;
  }
  try {
    const {data, error} = await supabaseClient.from('coupons').select('*').eq('code', code).maybeSingle();
    if (error) throw error;
    if (data) {
      coupons = coupons.filter(coupon => coupon.code !== code);
      coupons.push({
        id:data.id,
        code:data.code,
        kind:data.discount_type,
        value:Number(data.discount_value),
        minOrder:Number(data.min_order) || 0,
        maxDiscount:data.max_discount == null ? null : Number(data.max_discount),
        usageLimit:data.usage_limit == null ? null : Number(data.usage_limit),
        usedCount:Number(data.used_count) || 0,
        expiresAt:data.expires_at || '',
        active:Boolean(data.is_active)
      });
    } else {
      coupons = coupons.filter(coupon => coupon.code !== code);
    }
    activeCouponCode = data ? code : '';
    couponMessageText = data
      ? couponFailureReason(findCoupon(code), total()) || `ใช้คูปอง ${code} แล้ว`
      : 'ไม่พบรหัสคูปอง หรือคูปองปิดใช้งาน';
    refreshCouponViews();
  } catch(error) {
    activeCouponCode = '';
    couponMessageText = 'ตรวจสอบคูปองไม่สำเร็จ กรุณาลองใหม่';
    refreshCouponViews();
    reportBackendError('ตรวจสอบคูปองไม่สำเร็จ', error);
  }
}

function refreshCouponViews() {
  if ($('checkout').classList.contains('active')) renderCheckout();
}

function renderCheckout() {
  if (savedAddress) {
    if (!$('customerName').value) $('customerName').value = savedAddress.name || '';
    if (!$('customerPhone').value) $('customerPhone').value = savedAddress.phone || '';
    if (!$('customerPostalCode').value) $('customerPostalCode').value = savedAddress.postalCode || '';
    if (!$('customerAddress').value) $('customerAddress').value = savedAddress.address || '';
  }
  $('checkoutItems').innerHTML = cart.map(i => {
    const p = byId(i.id);
    return `<div class="checkout-summary-row">
      <span>${esc(p.name)} × ${qtyText(p,i.qty)}</span>
      <span>${money(p.price * i.qty)}</span>
    </div>`;
  }).join('') || `<div class="checkout-empty-state">
    <span aria-hidden="true">🧺</span>
    <strong>ยังไม่มีสินค้าในตะกร้า</strong>
    <small>เลือกสินค้าแล้วกลับมาสั่งซื้อได้เลย</small>
  </div>`;
  $('checkoutSubtotal').innerHTML = `<span>ค่าสินค้า</span><span>${money(total())}</span>`;
  const postalCode = $('customerPostalCode').value.trim();
  const deliveryZone = getDeliveryZone(postalCode);
  const deliveryFee = deliveryZone ? deliveryZone.fee : 0;
  const savedCodes = getSavedCouponCodes();
  const selectedCouponCode = activeCouponCode || $('couponCode').value;
  const savedCoupons = savedCodes.map(code => findCoupon(code)).filter(Boolean);
  $('couponCode').innerHTML = `<option value="">เลือกคูปองที่เก็บไว้</option>${savedCoupons.map(coupon => {
    const unavailableReason = couponUnavailableReason(coupon);
    const optionText = `${coupon.code} — ${couponDescription(coupon)}${unavailableReason ? ` (${unavailableReason})` : ''}`;
    return `<option value="${esc(coupon.code)}" ${unavailableReason ? 'disabled' : ''}>${esc(optionText)}</option>`;
  }).join('')}`;
  $('couponCode').value = savedCoupons.some(coupon => coupon.code === selectedCouponCode)
    ? selectedCouponCode
    : '';
  const discount = couponDiscount(activeCouponCode, total());
  $('checkoutDiscount').innerHTML = discount
    ? `<span>ส่วนลดคูปอง (${esc(activeCouponCode)})</span><span>−${money(discount)}</span>`
    : '';
  $('couponMessage').textContent = activeCouponCode
    ? couponFailureReason(findCoupon(activeCouponCode), total()) || `ใช้คูปอง ${activeCouponCode} แล้ว`
    : couponMessageText;
  $('deliveryFeeText').textContent = !deliveryZonesReady
    ? 'โหลดข้อมูลโซนจัดส่งไม่สำเร็จ กรุณาลองใหม่ภายหลัง'
    : (!deliveryZones.length
      ? 'ร้านยังไม่ได้กำหนดโซนจัดส่ง กรุณาติดต่อร้าน'
    : (!/^[0-9]{5}$/.test(postalCode)
      ? 'กรอกรหัสไปรษณีย์ 5 หลักเพื่อคำนวณค่าจัดส่ง'
      : (deliveryZone
        ? `โซน ${deliveryZone.name} · ค่าจัดส่ง ${money(deliveryFee)}`
        : `ยังไม่รองรับการจัดส่งไปยังรหัสไปรษณีย์ ${postalCode}`)));
  $('checkoutDelivery').innerHTML = deliveryZone
    ? `<span>ค่าจัดส่งโซน ${esc(deliveryZone.name)} (${esc(postalCode)})</span><span>${money(deliveryFee)}</span>`
    : `<span>ค่าจัดส่ง</span><span>${!deliveryZonesReady ? 'โหลดข้อมูลไม่สำเร็จ' : (deliveryZones.length ? 'ระบุรหัสไปรษณีย์' : 'ยังไม่ได้กำหนดโซน')}</span>`;
  $('checkoutTotal').innerHTML = `<span>ยอดรวม</span><span>${money(r2(total() + deliveryFee - discount))}</span>`;
}

const formatDateTime = v => v ? new Date(v).toLocaleString('th-TH', {
  year:'numeric', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'
}) : '-';

function displayOrderNumber(order) {
  return order.orderNumber || order.id;
}

function orderEta(o) {
  if (!o.etaMinutes || !o.etaStart || !['confirmed','preparing','weighed','delivering'].includes(o.status)) return '';
  const elapsed = Math.floor((Date.now() - new Date(o.etaStart).getTime()) / 60000);
  const remaining = Math.max(0, Number(o.etaMinutes) - elapsed);
  if (o.status === 'delivering') return remaining > 0 ? `รถกำลังจัดส่ง ประมาณอีก ${remaining} นาที` : 'กำลังถึงที่หมาย';
  return `ประมาณอีก ${remaining} นาที`;
}

function logActivity(type, detail, orderId) {
  activityLog.unshift({
    id: Date.now() + Math.floor(Math.random()*1000),
    time: new Date().toISOString(),
    type,
    detail,
    orderId: orderId || null
  });
  if (activityLog.length > 500) activityLog = activityLog.slice(0, 500);
}

async function saveAddress() {
  const name = $('customerName').value.trim();
  const phone = $('customerPhone').value.replace(/\D/g, '');
  const address = $('customerAddress').value.trim();
  const postalCode = $('customerPostalCode').value.trim();
  if (!name || !phone || !address || !postalCode) return toast('กรุณากรอกชื่อ เบอร์โทร ที่อยู่ และรหัสไปรษณีย์ก่อนบันทึก');
  if (!/^0[0-9]{9}$/.test(phone)) return toast('กรุณากรอกเบอร์โทรศัพท์ 10 หลัก');
  if (!/^[0-9]{5}$/.test(postalCode)) return toast('รหัสไปรษณีย์ต้องมี 5 หลัก');
  if (!currentUser) return toast('กรุณาเข้าสู่ระบบก่อนบันทึกที่อยู่');
  try {
    const {error} = await supabaseClient.from('market_profiles').upsert({
      id:currentUser.id,
      display_name:name,
      phone,
      shipping_address:address,
      shipping_postal_code:postalCode
    }, {onConflict:'id'});
    if (error) throw error;
  } catch(error) {
    return reportBackendError('บันทึกที่อยู่ไม่สำเร็จ', error);
  }
  currentUser.name = name;
  savedAddress = {name, phone, address, postalCode};
  updateAccountButton();
  toast('บันทึกที่อยู่สำหรับครั้งถัดไปแล้ว');
}

function useSavedAddress() {
  if (!savedAddress) return toast('ยังไม่มีที่อยู่ที่บันทึกไว้');
  $('customerName').value = savedAddress.name || '';
  $('customerPhone').value = savedAddress.phone || '';
  $('customerPostalCode').value = savedAddress.postalCode || '';
  $('customerAddress').value = savedAddress.address || '';
  renderCheckout();
  toast('ใช้ที่อยู่ที่บันทึกไว้แล้ว');
}

function selectPayment(radio) {
  document.querySelectorAll('.payment-option').forEach(option => option.classList.remove('selected'));
  radio.closest('.payment-option').classList.add('selected');
  $('promptpayBox').classList.toggle('show', radio.value === 'PromptPay');
}

async function confirmOrder() {
  if (!currentUser) {
    openAuth();
    return toast('กรุณาเข้าสู่ระบบก่อนยืนยันสั่งซื้อ');
  }
  if (!databaseReady) return toast('ฐานข้อมูลยังไม่พร้อม กรุณาลองใหม่ภายหลัง');
  if (!deliveryZonesReady) return toast('ยังโหลดข้อมูลโซนจัดส่งไม่ได้ กรุณาลองใหม่ภายหลัง');
  const name = $('customerName').value.trim();
  const phone = $('customerPhone').value.replace(/\D/g, '');
  const address = $('customerAddress').value.trim();
  const postalCode = $('customerPostalCode').value.trim();
  const deliveryZone = getDeliveryZone(postalCode);
  const payment = document.querySelector('input[name="payment"]:checked');
  const couponApplies = Boolean(activeCouponCode &&
    !couponFailureReason(findCoupon(activeCouponCode), total()));
  const discount = couponDiscount(activeCouponCode, total());
    if (!cart.length) return toast('กรุณาเลือกสินค้าก่อน');
    if (!name || !phone || !address || !postalCode) return toast('กรุณากรอกชื่อ เบอร์โทร ที่อยู่ และรหัสไปรษณีย์');
    if (!/^0[0-9]{9}$/.test(phone)) return toast('กรุณากรอกเบอร์โทรศัพท์ 10 หลัก');
  if (!/^[0-9]{5}$/.test(postalCode)) return toast('รหัสไปรษณีย์ต้องมี 5 หลัก');
  if (!deliveryZone) return toast(deliveryZones.length
    ? 'ร้านไม่รองรับการจัดส่งไปยังรหัสไปรษณีย์นี้'
    : 'ร้านยังไม่ได้กำหนดโซนจัดส่ง');
  if (cart.some(i => !byId(i.id) || byId(i.id).stock < i.qty || isProductExpired(byId(i.id)))) {
    return toast('มีสินค้าหมดหรือหมดอายุในตะกร้า กรุณาตรวจสอบสินค้าอีกครั้ง');
  }
  let orderId;
  try {
    const {data, error} = await supabaseClient.rpc('market_create_order', {
      p_customer_name:name,
      p_customer_phone:phone,
      p_shipping_address:address,
      p_delivery_slot:$('slot').value,
      p_substitution_policy:$('sub').value,
      p_chicken_prep:cart.some(i => byId(i.id).cat === 'ไก่') ? $('chickenPrep').value : '',
      p_payment_method:payment ? payment.value : 'เก็บเงินปลายทาง',
      p_delivery_postal_code:postalCode,
      p_note:$('note').value.trim(),
      p_coupon_code:couponApplies ? activeCouponCode : null,
      p_items:cart.map(i => ({product_id:i.id, quantity:i.qty}))
    });
    if (error) throw error;
    orderId = data;
  } catch(error) {
    return reportBackendError('สร้างออเดอร์ไม่สำเร็จ', error);
  }
  if (couponApplies) {
    try {
      const {error} = await supabaseClient.rpc('use_coupon', {p_code:activeCouponCode});
      if (error) throw error;
      const coupon = findCoupon(activeCouponCode);
      if (coupon) coupon.usedCount += 1;
    } catch(error) {
      reportBackendError('สร้างออเดอร์แล้ว แต่บันทึกการใช้คูปองไม่สำเร็จ', error);
    }
  }
  try {
    const {error:profileError} = await supabaseClient.from('market_profiles').upsert({
      id:currentUser.id,
      display_name:name,
      phone,
      shipping_address:address,
      shipping_postal_code:postalCode
    }, {onConflict:'id'});
    if (profileError) reportBackendError('บันทึกข้อมูลจัดส่งในโปรไฟล์ไม่สำเร็จ', profileError);
  } catch(error) {
    reportBackendError('บันทึกข้อมูลจัดส่งในโปรไฟล์ไม่สำเร็จ', error);
  }
  currentUser.name = name;
  updateAccountButton();
  savedAddress = {name, phone, address, postalCode};
  logActivity('สร้างออเดอร์', `ลูกค้า ${name} สั่งซื้อสำเร็จ`, orderId);
  save();
  cart = [];
  activeCouponCode = '';
  couponMessageText = '';
  $('couponCode').value = '';
  updateCount();
  try {
    await Promise.all([loadProductsFromDatabase(), loadOrdersFromDatabase()]);
  } catch(error) {
    reportBackendError('สร้างออเดอร์แล้ว แต่โหลดข้อมูลล่าสุดไม่สำเร็จ', error);
  }
  showPage('home');
  $('homeOrderStatus').scrollIntoView({behavior:'smooth', block:'start'});
  const createdOrder = orders.find(order => order.id === Number(orderId));
  toast(createdOrder
    ? `สร้างออเดอร์ #${displayOrderNumber(createdOrder)} สำเร็จ`
    : 'สร้างออเดอร์สำเร็จ');
}

function renderOrders() {
  if (adminMode && (!currentUser || currentUser.role !== 'admin')) {
    adminMode = false;
    return openOrders(false);
  }
  $('ordersTitle').textContent = adminMode ? '🧑‍🍳 ระบบหลังร้าน' : '📦 ออเดอร์ของฉัน';

  if (!adminMode) {
    const myOrders = currentUser ? orders.filter(o => o.userId === currentUser.id) : [];
    $('ordersTitle').textContent = `📦 ออเดอร์ของฉัน (${myOrders.length})`;
    $('orderList').innerHTML = myOrders.length ? myOrders.map(o => `
    <div class="panel order">
    <b>ออเดอร์ #${displayOrderNumber(o)}</b>
    ${esc(o.name)} โทร ${esc(o.phone)}<br>
    <small>${esc(o.address)} | ${esc(o.slot)} | ${esc(o.pay)} | ของหมด: ${o.sub === 'replace' ? 'แทนที่' : 'ตัดออก'}${o.chickenPrep ? ' | ไก่: ' + esc(o.chickenPrep) : ''}${o.couponCode ? ' | คูปอง ' + esc(o.couponCode) : ''}${o.note ? ' | ' + esc(o.note) : ''}</small>
    ${o.items.map(i => `
    <div>${esc(i.name)} ${i.actual != null ? i.actual : i.qty} ${i.unit} × ${i.price}${i.actual != null ? ' (ชั่งจริง)' : ''}</div>`).join('')}
    ${renderOrderQuotes(o, false)}
    <p>สินค้าประมาณ ${money(o.est)}${o.discount ? ` − ส่วนลด ${money(o.discount)}` : ''} + ${formatOrderDelivery(o)}${o.final != null ? ' → <b>ยอดสุทธิ ' + money(o.final) + '</b>' : ''}</p>
    <div class="order-status">สถานะ: ${ST[o.status]}${orderEta(o) ? ' • ' + orderEta(o) : ''}</div>
    ${o.status === 'pending' ? `<div class="order-actions"><button class="danger" onclick="cancelOrder(${o.id})">ยกเลิกออเดอร์</button></div>` : ''}
    </div>`).join('') : '<div class="order-empty"><span aria-hidden="true">📦</span><strong>ยังไม่มีออเดอร์</strong><small>ออเดอร์ที่คุณสั่งซื้อจะปรากฏที่นี่</small></div>';
    return;
  }

  const active = orders.filter(o => o.status !== 'cancelled');
  const revenue = active.reduce((sum,o) => sum + estimatedOrderRevenue(o), 0);
  const todayKey = localDateKey(new Date());
  const todayOrderCount = orders.filter(o => o.orderDate === todayKey).length;
  const monthKey = todayKey.slice(0,7);
  const todayRevenue = active.filter(o => o.createdAt && localDateKey(new Date(o.createdAt)) === todayKey)
    .reduce((sum,o) => sum + estimatedOrderRevenue(o), 0);
  const monthRevenue = active.filter(o => o.createdAt && localDateKey(new Date(o.createdAt)).slice(0,7) === monthKey)
    .reduce((sum,o) => sum + estimatedOrderRevenue(o), 0);
  const productSales = {};
  active.forEach(o => o.items.forEach(i => {
    productSales[i.name] = (productSales[i.name] || 0) + (i.actual != null ? i.actual : i.qty);
  }));
  const bestSeller = Object.entries(productSales).sort((a,b) => b[1] - a[1])[0];
  const preparing = orders.filter(o => ['pending','confirmed','preparing','weighed'].includes(o.status)).length;
  const lowStock = products.filter(p => p.stock <= 5).length;
  const statusOptions = ['ทั้งหมด', ...CUSTOMER_STATUS_OPTIONS.filter(status => status !== 'ส่งแล้ว')];
  const visibleOrders = orders.filter(o => o.status !== 'cancelled' && o.status !== 'delivered');
  const filtered = visibleOrders.filter(o => {
    const statusLabel = ST[o.status];
    const haystack = `${o.id} ${o.name} ${o.phone} ${o.address} ${o.items.map(i => i.name).join(' ')}`.toLowerCase();
    return (orderFilter === 'ทั้งหมด' || statusLabel === orderFilter) &&
      (!orderQuery || haystack.includes(orderQuery.toLowerCase()));
  });
  const visibleOrderCount = visibleOrders.length;
  $('ordersTitle').textContent = `🧑‍🍳 ระบบหลังร้าน · ออเดอร์วันนี้ ${todayOrderCount}`;

  $('orderList').innerHTML = `
    <div class="admin-shell">
      <div class="admin-heading">
        <h2>ภาพรวมร้านค้า</h2>
        <div class="admin-heading-actions">
          <button type="button" onclick="showPage('shop')">ดูหน้าร้าน</button>
          <button type="button" class="danger" onclick="logout()">ออกจากระบบ</button>
        </div>
      </div>
      <div class="admin-tabs">
        <button class="${adminView === 'dashboard' ? '' : 'secondary'}" onclick="setAdminView('dashboard')">📊 ภาพรวมและจัดการ</button>
        <button class="${adminView === 'history' ? '' : 'secondary'}" onclick="setAdminView('history')">🕘 ประวัติรายการทั้งหมด</button>
        <button class="${adminView === 'members' ? '' : 'secondary'}" onclick="setAdminView('members')">👥 สมาชิก</button>
        <button class="${adminView === 'reports' ? '' : 'secondary'}" onclick="setAdminView('reports')">📈 รายงานยอดขาย</button>
        <button class="${adminView === 'notifications' ? '' : 'secondary'}" onclick="setAdminView('notifications')">🔔 แจ้งเตือน <span class="notification-badge" data-notification-badge ${unreadNotificationCount ? '' : 'hidden'}>${unreadNotificationCount}</span></button>
        <button class="${adminView === 'contact' ? '' : 'secondary'}" onclick="setAdminView('contact')">✉ ติดต่อร้าน</button>
        <button class="secondary" type="button" onclick="showActiveAdminOrders()">🚚 ติดตามสถานะออเดอร์</button>
      </div>
      ${adminView === 'history' ? renderAdminHistory()
        : adminView === 'members' ? renderAdminMembers()
        : adminView === 'reports' ? renderAdminReports()
        : adminView === 'notifications' ? renderAdminNotifications()
        : adminView === 'contact' ? renderAdminContact()
        : `
      <div class="admin-stats">
        <div class="admin-stat"><span>ออเดอร์ที่กำลังดำเนินการ</span><strong>${visibleOrderCount}</strong></div>
        <div class="admin-stat"><span>ออเดอร์วันนี้</span><strong>${todayOrderCount}</strong></div>
        <div class="admin-stat"><span>รอดำเนินการ</span><strong>${preparing}</strong></div>
        <div class="admin-stat"><span>ยอดขายโดยประมาณ</span><strong>${money(revenue)}</strong></div>
        <div class="admin-stat"><span>สินค้าสต็อกต่ำ</span><strong>${lowStock}</strong></div>
      </div>
      <div class="report-grid">
        <div class="report-card">ยอดวันนี้<strong>${money(todayRevenue)}</strong></div>
        <div class="report-card">ยอดเดือนนี้<strong>${money(monthRevenue)}</strong></div>
        <div class="report-card">ขายดีสุด<strong>${bestSeller ? `${esc(bestSeller[0])} (${bestSeller[1]})` : 'ยังไม่มีข้อมูล'}</strong></div>
      </div>
      <div class="admin-toolbar" id="adminOrderToolbar">
        <input id="orderSearch" name="order-search" type="search" readonly onfocus="this.removeAttribute('readonly')" onmousedown="this.removeAttribute('readonly')" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" value="${esc(orderQuery)}" placeholder="🔍 ค้นหาเลขออเดอร์ ชื่อ ลูกค้า หรือสินค้า" oninput="orderQuery=this.value;renderOrders()">
        <select onchange="orderFilter=this.value;renderOrders()">
          ${statusOptions.map(s => `<option ${s === orderFilter ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="admin-order-grid">
        ${filtered.length ? filtered.map(o => `
          <div class="panel order">
            <b>ออเดอร์ #${displayOrderNumber(o)}</b> • ${esc(o.name)} • ${esc(o.phone)}<br>
            <small>${esc(o.address)} | ${esc(o.slot)} | ${esc(o.pay)}${o.chickenPrep ? ' | เตรียมไก่: ' + esc(o.chickenPrep) : ''}${o.couponCode ? ' | คูปอง: ' + esc(o.couponCode) : ''}</small>
            ${o.items.map((i,k) => `
              <div>${esc(i.name)} ${i.qty} ${i.unit} × ${i.price}` +
              (i.w ? ` <span>ชั่งจริง</span> <input type="number" step="0.01" min="0" style="width:80px" value="${i.actual ?? ''}" onchange="setActual(${o.id},${k},this.value)"> ${i.unit}` :
              (i.actual != null ? ` → ชั่งจริง ${i.actual} ${i.unit}` : '') ) + '</div>'
            ).join('')}
            ${renderOrderQuotes(o, true)}
            <p>สินค้าประมาณ ${money(o.est)}${o.discount ? ` − ส่วนลด ${money(o.discount)}` : ''} + ${formatOrderDelivery(o)}${o.final != null ? ' → <b>ยอดสุทธิ ' + money(o.final) + '</b>' : ''}</p>
            ${o.note ? `<small>หมายเหตุ: ${esc(o.note)}</small>` : ''}
            <div class="order-actions">
              <label>สถานะ:</label>
              <select aria-label="เปลี่ยนสถานะออเดอร์ #${displayOrderNumber(o)}" onchange="setStatus(${o.id},this.value)" ${o.status === 'pending' ? 'disabled title="กรุณายืนยันออเดอร์ก่อน"' : ''}>
                ${ADMIN_STATUS_VALUES.map(s => `<option value="${s}" ${(s === o.status || (s === 'preparing' && ['pending','confirmed'].includes(o.status))) ? 'selected' : ''}>${ST[s]}</option>`).join('')}
              </select>
              ${o.status === 'pending' ? `<button onclick="confirmAdminOrder(${o.id})">✅ ยืนยันออเดอร์</button>` : ''}
              ${!['cancelled','delivered'].includes(o.status) ? `<button class="danger" onclick="cancelOrder(${o.id})">ยกเลิกออเดอร์</button>` : ''}
            </div>
            ${['confirmed','preparing','weighed','delivering'].includes(o.status) ? `
              <div class="eta-control">
                <label>เวลาประมาณ:</label>
                <input id="eta${o.id}" type="number" min="1" max="240" value="${o.etaMinutes || (o.status === 'delivering' ? 25 : 30)}"> นาที
                <button onclick="setEta(${o.id},$('eta${o.id}').value)">บันทึกเวลา</button>
              </div>
              <div class="order-status">${orderEta(o)}</div>
            ` : ''}
          </div>
        `).join('') : '<p>ไม่พบออเดอร์ที่ยังดำเนินการตามตัวกรอง</p>'}
      </div>
      <div class="panel stock-panel" id="productManagement">
        <h2>📦 จัดการสต็อกสินค้า</h2>
        <div class="product-editor-layout">
          <div class="product-editor-nav" role="group" aria-label="เลือกการจัดการ">
            <button type="button" class="${adminManagementView === 'list' ? '' : 'secondary'}" aria-pressed="${adminManagementView === 'list'}" onclick="setAdminManagementView('list')">📝 แก้ไขรายการสินค้า (${products.length} รายการ)</button>
            <button type="button" class="${adminManagementView === 'add' ? '' : 'secondary'}" aria-pressed="${adminManagementView === 'add'}" onclick="setAdminManagementView('add')">➕ เพิ่มสินค้าใหม่</button>
            <button type="button" class="${adminManagementView === 'deliveryZones' ? '' : 'secondary'}" aria-pressed="${adminManagementView === 'deliveryZones'}" onclick="setAdminManagementView('deliveryZones')">📍 โซนจัดส่ง</button>
            <button type="button" class="${adminManagementView === 'coupons' ? '' : 'secondary'}" aria-pressed="${adminManagementView === 'coupons'}" onclick="setAdminManagementView('coupons')">🎟️ จัดการคูปอง</button>
          </div>
          <section class="product-editor-content">
            ${adminManagementView === 'list' ? `
              <h3>รายการสินค้าทั้งหมด (${products.length})</h3>
              ${products.length ? `<div class="stock-grid">
                ${products.map(p => `
                  <details class="stock-card ${p.stock <= 5 ? 'low' : ''}" ${expandedProductIds.has(p.id) ? 'open' : ''} ontoggle="setProductCardExpanded(${p.id}, this.open)">
                    <summary class="stock-name"><strong>${esc(p.name)} ${p.active === false ? '(ซ่อน)' : ''}</strong></summary>
                    <div class="stock-card-fields">
                      <label>ชื่อ<input class="product-admin-input" id="productName${p.id}" value="${esc(p.name)}"></label>
                      <label>หมวด<select class="product-admin-input" id="productCat${p.id}">${CATS.slice(1).map(c => `<option ${p.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
                      <label>ราคา<input class="product-admin-input" id="productPrice${p.id}" type="number" min="0" step="0.01" value="${p.price}"></label>
                      <label>หน่วย<input class="product-admin-input" id="productUnit${p.id}" value="${esc(p.unit)}"></label>
                      <label>สต็อก<input class="product-admin-input" id="stockInput${p.id}" type="number" min="0" step="${step(p)}" value="${p.stock}"></label>
                      <label>วันหมดอายุ<input class="product-admin-input" id="productExpiry${p.id}" type="date" value="${esc(p.expiryDate || '')}"></label>
                      <label>รูปสินค้า<input class="product-admin-input" id="productImage${p.id}" type="file" accept="image/jpeg,image/png,image/webp"></label>
                      <button onclick="saveProductAdmin(${p.id})">บันทึกสินค้า</button>
                      <button class="secondary" onclick="toggleProduct(${p.id})">${p.active === false ? 'แสดงสินค้า' : 'ซ่อนสินค้า'}</button>
                      <button class="danger" type="button" onclick="deleteProduct(${p.id})">ลบสินค้า</button>
                    </div>
                  </details>
                `).join('')}
              </div>` : '<p>ยังไม่มีสินค้า</p>'}
            ` : adminManagementView === 'add' ? `
              <h3>รายละเอียดสินค้าใหม่</h3>
              <div class="admin-toolbar">
                <input id="newProductName" placeholder="ชื่อสินค้า">
                <select id="newProductCat">${CATS.slice(1).map(c => `<option>${c}</option>`).join('')}</select>
                <input id="newProductPrice" type="number" min="0" step="0.01" placeholder="ราคา">
                <input id="newProductUnit" placeholder="หน่วย เช่น กก.">
                <input id="newProductStock" type="number" min="0" step="0.01" placeholder="สต็อก">
                <input id="newProductExpiry" type="date" aria-label="วันหมดอายุ">
                <input id="newProductImage" type="file" accept="image/jpeg,image/png,image/webp" aria-label="รูปสินค้า">
                <label><input id="newProductWeight" type="checkbox"> ขายตามน้ำหนัก</label>
                <button onclick="addProduct()">เพิ่มสินค้า</button>
              </div>
            ` : adminManagementView === 'deliveryZones' ? `
              <h3>📍 จัดการโซนจัดส่ง</h3>
              <p class="note">กำหนดค่าจัดส่งตามรหัสไปรษณีย์ ระบบจะคำนวณค่าจัดส่งจากโซนในฐานข้อมูล</p>
              <div class="admin-toolbar">
                <input id="newDeliveryZoneName" placeholder="ชื่อโซน">
                <input id="newDeliveryZonePostcodes" placeholder="รหัสไปรษณีย์ 5 หลัก คั่นด้วยจุลภาค">
                <input id="newDeliveryZoneFee" type="number" min="0" step="0.01" placeholder="ค่าจัดส่ง (บาท)">
                <button onclick="saveDeliveryZone()">เพิ่มโซน</button>
              </div>
              ${deliveryZones.length ? deliveryZones.map(zone => `
                <div class="order-actions delivery-zone-row">
                  <input id="deliveryZoneName${zone.id}" value="${esc(zone.name)}" aria-label="ชื่อโซน ${esc(zone.name)}">
                  <input id="deliveryZonePostcodes${zone.id}" value="${esc(zone.postalCodes.join(', '))}" aria-label="รหัสไปรษณีย์โซน ${esc(zone.name)}">
                  <input id="deliveryZoneFee${zone.id}" type="number" min="0" step="0.01" value="${zone.fee}" aria-label="ค่าจัดส่งโซน ${esc(zone.name)}">
                  <label><input id="deliveryZoneActive${zone.id}" type="checkbox" ${zone.active ? 'checked' : ''}> เปิดใช้งาน</label>
                  <button onclick="saveDeliveryZone(${zone.id})">บันทึก</button>
                  <button class="danger" onclick="deleteDeliveryZone(${zone.id})">ลบ</button>
                </div>
              `).join('') : '<p>ยังไม่มีโซนจัดส่ง — เพิ่มโซนพร้อมรหัสไปรษณีย์และค่าจัดส่งก่อนเปิดรับออเดอร์</p>'}
            ` : `
              <h3>🎟️ จัดการคูปอง</h3>
              <div class="admin-toolbar coupon-form">
                <label for="newCouponCode">รหัสคูปอง<input id="newCouponCode" placeholder="เช่น FRESH10" oninput="this.value=this.value.replace(/\\s+/g,'').toUpperCase()"></label>
                <label for="newCouponKind">ประเภท<select id="newCouponKind"><option value="percent">เปอร์เซ็นต์</option><option value="fixed">บาท</option></select></label>
                <label for="newCouponValue">ส่วนลด<input id="newCouponValue" type="number" min="0.01" step="0.01"></label>
                <label for="newCouponMin">ยอดขั้นต่ำ<input id="newCouponMin" type="number" min="0" step="0.01" value="0"></label>
                <label for="newCouponMax">ลดสูงสุด (ไม่บังคับ)<input id="newCouponMax" type="number" min="0.01" step="0.01"></label>
                <label for="newCouponLimit">จำนวนสิทธิ์ (ไม่บังคับ)<input id="newCouponLimit" type="number" min="1" step="1"></label>
                <label for="newCouponExpiry">วันหมดอายุ (ไม่บังคับ)<input id="newCouponExpiry" type="date"></label>
                <button type="button" onclick="addCoupon()">เพิ่มคูปอง</button>
              </div>
              ${coupons.length ? coupons.map(coupon => {
                const discountDetails = coupon.kind === 'percent'
                  ? `ลด ${coupon.value}%${coupon.maxDiscount == null ? '' : ` สูงสุด ${money(coupon.maxDiscount)}`}`
                  : `ลด ${money(coupon.value)}`;
                const expiryText = coupon.expiresAt
                  ? new Date(coupon.expiresAt).toLocaleDateString('th-TH')
                  : 'ไม่หมดอายุ';
                const usageText = `${coupon.usedCount}/${coupon.usageLimit == null ? 'ไม่จำกัด' : coupon.usageLimit}`;
                return `<div class="order-actions coupon-admin-row">
                <div><b>${esc(coupon.code)}</b><div>${discountDetails} เมื่อซื้อครบ ${money(coupon.minOrder)}</div>
                <small>หมดอายุ: ${esc(expiryText)} • ใช้แล้ว/สิทธิ์: ${usageText} • ${coupon.active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}</small></div>
                <button class="secondary" onclick="toggleCoupon('${esc(coupon.id)}')">${coupon.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</button>
                <button class="danger" onclick="removeCoupon('${esc(coupon.id)}')">ลบ</button>
                </div>`;
                }).join('') : '<p>ยังไม่มีคูปอง</p>'}
              <p class="note">ข้อมูลคูปองจัดการผ่านฐานข้อมูล Supabase</p>
            `}
          </section>
        </div>
      </div>
      `}
    </div>`;
  restoreNewProductDraft();
}

function renderAdminHistory() {
  const history = orders.filter(o => {
    const haystack = `${displayOrderNumber(o)} ${o.id} ${o.name} ${o.phone} ${o.address} ${ST[o.status]} ${o.items.map(i => i.name).join(' ')}`.toLowerCase();
    return !historyQuery || haystack.includes(historyQuery.toLowerCase());
  });
  return `
    <div class="panel history-panel">
      <h2>🕘 ประวัติออเดอร์ทั้งหมด</h2>
      <div class="admin-toolbar">
        <input type="search" name="order-history-search" readonly onfocus="this.removeAttribute('readonly')" onmousedown="this.removeAttribute('readonly')" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" value="${esc(historyQuery)}" placeholder="🔍 ค้นหาเลขออเดอร์ ลูกค้า สินค้า หรือสถานะ" oninput="historyQuery=this.value;renderOrders()">
      </div>
      <table class="history-table">
        <thead>
          <tr><th>วันที่/เวลา</th><th>ออเดอร์</th><th>ลูกค้า</th><th>รายการสินค้า</th><th>ยอดเงิน</th><th>สถานะ</th></tr>
        </thead>
        <tbody>
          ${history.length ? history.map(o => `
            <tr>
              <td class="history-time">${formatDateTime(o.createdAt || o.updatedAt)}</td>
              <td><b>#${displayOrderNumber(o)}</b></td>
              <td>${esc(o.name)}<br><small>${esc(o.phone)}</small></td>
              <td>${o.items.map(i => `${esc(i.name)} ${i.actual != null ? i.actual : i.qty} ${i.unit}`).join('<br>')}</td>
              <td>${money(estimatedOrderRevenue(o))}</td>
              <td>${ST[o.status]}</td>
            </tr>
          `).join('') : `<tr><td colspan="6" class="history-empty">ไม่พบประวัติออเดอร์</td></tr>`}
        </tbody>
      </table>
    </div>
    <div class="panel history-panel" style="margin-top:16px">
      <h2>กิจกรรมล่าสุด</h2>
      <table class="history-table">
        <thead><tr><th>วันที่/เวลา</th><th>ประเภท</th><th>รายละเอียด</th><th>ออเดอร์</th></tr></thead>
        <tbody>
          ${activityLog.length ? activityLog.slice(0,100).map(a => `
            <tr>
              <td class="history-time">${formatDateTime(a.time)}</td>
              <td>${esc(a.type)}</td>
              <td>${esc(a.detail)}</td>
              <td>${a.orderId ? '#' + displayOrderNumber(orders.find(order => order.id === Number(a.orderId)) || {id:a.orderId}) : '-'}</td>
            </tr>
          `).join('') : `<tr><td colspan="4" class="history-empty">ยังไม่มีกิจกรรมหลังร้าน</td></tr>`}
        </tbody>
      </table>
    </div>`;
}

async function setActual(oid, k, v) {
  const o = orders.find(x => x.id === oid);
  const item = o && o.items[k];
  if (!o || !item || !item.w) return;
  if (v !== '' && (!Number.isFinite(+v) || +v < 0)) return toast('กรุณากรอกน้ำหนักให้ถูกต้อง');
  const actual = v === '' ? null : Number(v);
  try {
    const {error} = await supabaseClient.rpc('market_set_actual_quantity', {
      p_order_id:oid,
      p_item_id:item.id,
      p_actual_quantity:actual
    });
    if (error) throw error;
  } catch(error) {
    return reportBackendError('บันทึกน้ำหนักไม่สำเร็จ', error);
  }
  logActivity('บันทึกน้ำหนัก', `${item.name} ${v === '' ? 'ล้างน้ำหนักจริง' : v + ' ' + item.unit}`, oid);
  save();
  try {
    await Promise.all([loadOrdersFromDatabase(), loadProductsFromDatabase()]);
    renderOrders();
  } catch(error) {
    reportBackendError('โหลดข้อมูลหลังบันทึกน้ำหนักไม่สำเร็จ', error);
  }
}

async function setStatus(oid, s) {
  const o = orders.find(x => x.id === oid);
  if (!o || o.status === s) return;
  if (s === 'cancelled') return cancelOrder(oid);
  const etaStart = ['confirmed','preparing','weighed','delivering'].includes(s)
    ? (o.etaStart || new Date().toISOString())
    : o.etaStart;
  const etaMinutes = ['confirmed','preparing','weighed','delivering'].includes(s)
    ? (o.etaMinutes || (s === 'delivering' ? 25 : 30))
    : o.etaMinutes;
  try {
  const {error} = await supabaseClient.rpc('market_set_order_status', {
      p_order_id: oid,
      p_status: s
    });
    if (error) throw error;
    const {error: etaError} = await supabaseClient.from('market_orders').update({
      eta_start: etaStart,
      eta_minutes: etaMinutes
    }).eq('id', oid);
    if (etaError) throw etaError;
    logActivity('เปลี่ยนสถานะ', `เปลี่ยนเป็น ${ST[s]}`, oid);
    save();
    await loadOrdersFromDatabase();
    renderOrders();
    return true;
  } catch(error) {
    reportBackendError('เปลี่ยนสถานะออเดอร์ไม่สำเร็จ', error);
    renderOrders();
    return false;
  }
}

async function confirmAdminOrder(oid) {
  const order = orders.find(item => item.id === oid);
  if (await setStatus(oid, 'confirmed')) toast(`ยืนยันออเดอร์ #${order ? displayOrderNumber(order) : oid} แล้ว`);
}

async function setEta(oid, value) {
  const o = orders.find(x => x.id === oid);
  const minutes = Math.floor(Number(value));
  if (!o || !Number.isFinite(minutes) || minutes < 1) return toast('กรุณากรอกเวลา 1-240 นาที');
  const etaStart = new Date().toISOString();
  try {
    const {error} = await supabaseClient.from('market_orders').update({
      eta_minutes:Math.min(minutes, 240),
      eta_start:etaStart,
      updated_at:etaStart
    }).eq('id', oid);
    if (error) throw error;
    logActivity('กำหนดเวลารอ', `ประมาณ ${Math.min(minutes, 240)} นาที`, oid);
    save();
    await loadOrdersFromDatabase();
    renderOrders();
    toast(`บันทึกเวลาออเดอร์ #${displayOrderNumber(o)} แล้ว`);
  } catch(error) {
    reportBackendError('บันทึกเวลาจัดส่งไม่สำเร็จ', error);
  }
}

async function setStock(id, value) {
  const p = byId(id), n = r2(Number(value));
  if (!Number.isFinite(n) || n < 0) return toast('กรุณากรอกสต็อกให้ถูกต้อง');
  try {
    const {error} = await supabaseClient.from('market_products')
      .update({stock:n, updated_at:new Date().toISOString()}).eq('id', id);
    if (error) throw error;
    logActivity('ปรับสต็อก', `${p.name} เป็น ${n} ${p.unit}`);
    save();
    await loadProductsFromDatabase();
    renderOrders();
    toast(`อัปเดตสต็อก ${p.name} แล้ว`);
  } catch(error) {
    reportBackendError('ปรับสต็อกไม่สำเร็จ', error);
  }
}

function requireAdminAction() {
  if (currentUser && currentUser.role === 'admin') return true;
  toast('บัญชีนี้ไม่มีสิทธิ์จัดการข้อมูลร้าน');
  return false;
}

async function uploadProductImage(file, productId) {
  if (!file) return null;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error('รูปต้องเป็น JPG, PNG หรือ WebP และขนาดไม่เกิน 5 MB');
  }
  const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
  const path = `${currentUser.id}/${productId}/${crypto.randomUUID()}.${extension}`;
  const {error} = await supabaseClient.storage.from(IMAGE_BUCKET).upload(path, file, {
    cacheControl:'3600',
    contentType:file.type,
    upsert:false
  });
  if (error) throw error;
  return path;
}

async function saveProductAdmin(id) {
  if (!requireAdminAction()) return;
  const p = byId(id);
  if (!p) return;
  const name = $('productName' + id).value.trim();
  const unit = $('productUnit' + id).value.trim();
  const price = Number($('productPrice' + id).value);
  const stock = Number($('stockInput' + id).value);
  if (!name || !unit || !Number.isFinite(price) || price < 0 || !Number.isFinite(stock) || stock < 0) {
    return toast('กรุณาตรวจสอบชื่อ หน่วย ราคา และสต็อก');
  }
  const imageFile = $('productImage' + id).files[0];
  const updates = {
    name,
    category:$('productCat' + id).value,
    price:r2(price),
    unit,
    stock:r2(stock),
    expires_on:$('productExpiry' + id).value || null,
    updated_at:new Date().toISOString()
  };
  try {
    if (imageFile) {
      updates.image_path = await uploadProductImage(imageFile, id);
      updates.image_url = null;
    }
    const {error} = await supabaseClient.from('market_products').update(updates).eq('id', id);
    if (error) throw error;
    await loadProductsFromDatabase();
  } catch(error) {
    return reportBackendError('บันทึกสินค้าไม่สำเร็จ', error);
  }
  logActivity('แก้ไขสินค้า', `อัปเดต ${name}`);
  save();
  renderOrders();
  toast(`บันทึก ${name} แล้ว`);
}

async function addProduct() {
  if (!requireAdminAction()) return;
  const name = $('newProductName').value.trim();
  const unit = $('newProductUnit').value.trim();
  const price = Number($('newProductPrice').value);
  const stock = Number($('newProductStock').value);
  if (!name || !unit || $('newProductPrice').value === '' || $('newProductStock').value === '' ||
      !Number.isFinite(price) || price < 0 || !Number.isFinite(stock) || stock < 0) {
    return toast('กรุณากรอกชื่อ หน่วย ราคา และสต็อกให้ถูกต้อง');
  }
  const cat = $('newProductCat').value;
  const imageFile = $('newProductImage').files[0];
  const newRecord = {
    category:cat,
    name,
    price:r2(price),
    unit,
    stock:r2(stock),
    is_weight:$('newProductWeight').checked,
    keywords:name,
    emoji:cat === 'ผัก' ? '🥬' : (cat === 'ผลไม้' ? '🍊' : '🍗'),
    description:`${name} สดใหม่`,
    expires_on:$('newProductExpiry').value || null,
    is_active:true
  };
  let created;
  try {
    const {data, error} = await supabaseClient.from('market_products')
      .insert(newRecord).select('id').single();
    if (error) throw error;
    created = data;
  } catch(error) {
    return reportBackendError('เพิ่มสินค้าไม่สำเร็จ', error);
  }
  clearNewProductDraft();
  let imageUploadFailed = false;
  if (imageFile) {
    try {
      const imagePath = await uploadProductImage(imageFile, created.id);
      const {error} = await supabaseClient.from('market_products')
        .update({image_path:imagePath}).eq('id', created.id);
      if (error) throw error;
    } catch(error) {
      reportBackendError(`เพิ่มสินค้าแล้ว แต่บันทึกรูปของ ${name} ไม่สำเร็จ`, error);
      imageUploadFailed = true;
    }
  }
  logActivity('เพิ่มสินค้า', `เพิ่ม ${name}`);
  save();
  try {
    await Promise.all([loadProductsFromDatabase(), loadOrdersFromDatabase()]);
    renderOrders();
  } catch(error) {
    reportBackendError('โหลดข้อมูลสินค้าไม่สำเร็จ', error);
  }
  if (!imageUploadFailed) toast(`เพิ่ม ${name} แล้ว`);
}

async function toggleProduct(id) {
  if (!requireAdminAction()) return;
  const p = byId(id);
  if (!p) return;
  const active = p.active === false;
  try {
    const {error} = await supabaseClient.from('market_products')
      .update({is_active:active,updated_at:new Date().toISOString()}).eq('id', id);
    if (error) throw error;
    logActivity(active ? 'เปิดขายสินค้า' : 'ซ่อนสินค้า', p.name);
    save();
    await loadProductsFromDatabase();
    renderOrders();
  } catch(error) {
    reportBackendError('เปลี่ยนสถานะสินค้าไม่สำเร็จ', error);
  }
}

async function deleteProduct(id) {
  if (!requireAdminAction()) return;
  const p = byId(id);
  if (!p || !confirm(`ลบสินค้า "${p.name}" อย่างถาวรหรือไม่?`)) return;

  try {
    const {error} = await supabaseClient.from('market_products').delete().eq('id', id);
    if (error) throw error;
  } catch(error) {
    if (error && error.code === '23503') {
      console.error('ลบสินค้าไม่ได้ เนื่องจากมีประวัติออเดอร์อ้างอิงสินค้า', error);
      toast('ลบสินค้าไม่ได้เพราะมีประวัติออเดอร์ กรุณาซ่อนสินค้าแทน');
      return;
    }
    return reportBackendError('ลบสินค้าไม่สำเร็จ', error);
  }

  cart = cart.filter(item => item.id !== id);
  favorites = favorites.filter(favoriteId => favoriteId !== id);
  expandedProductIds.delete(id);
  const productIndex = products.findIndex(product => product.id === id);
  if (productIndex !== -1) products.splice(productIndex, 1);
  saveFavorites();
  refreshCartViews();
  logActivity('ลบสินค้า', `ลบ ${p.name}`);
  save();
  renderProducts();
  renderFavorites();
  renderOrders();

  let imageCleanupFailed = false;
  if (p.imagePath) {
    try {
      const {error} = await supabaseClient.storage.from(IMAGE_BUCKET).remove([p.imagePath]);
      if (error) throw error;
    } catch(error) {
      imageCleanupFailed = true;
      reportBackendError('ลบสินค้าแล้ว แต่ลบรูปสินค้าไม่สำเร็จ', error);
    }
  }

  try {
    await loadProductsFromDatabase();
    renderFavorites();
    if ($('cart').classList.contains('active')) renderCart();
    renderOrders();
  } catch(error) {
    return reportBackendError('ลบสินค้าแล้ว แต่โหลดรายการสินค้าไม่สำเร็จ', error);
  }
  if (!imageCleanupFailed) toast(`ลบ ${p.name} แล้ว`);
}

async function addCoupon() {
  if (!requireAdminAction()) return;
  const code = $('newCouponCode').value.replace(/\s+/g, '').toUpperCase();
  const kind = $('newCouponKind').value;
  const value = Number($('newCouponValue').value);
  const minOrder = Number($('newCouponMin').value || 0);
  const maxDiscountValue = $('newCouponMax').value;
  const maxDiscount = maxDiscountValue === '' ? null : Number(maxDiscountValue);
  const usageLimitValue = $('newCouponLimit').value;
  const usageLimit = usageLimitValue === '' ? null : Number(usageLimitValue);
  const expiresOn = $('newCouponExpiry').value;
  if (!code || !Number.isFinite(value) || value <= 0 ||
      !Number.isFinite(minOrder) || minOrder < 0 ||
      (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount <= 0)) ||
      (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit <= 0))) {
    return toast('กรุณาตรวจสอบรหัสคูปอง ส่วนลด และข้อมูลเพิ่มเติม');
  }
  if (kind === 'percent' && value > 100) return toast('ส่วนลดเปอร์เซ็นต์ต้องไม่เกิน 100');
  try {
    const {error} = await supabaseClient.from('coupons').insert({
      code,
      discount_type:kind,
      discount_value:r2(value),
      min_order:r2(minOrder),
      max_discount:kind === 'percent' && maxDiscount !== null ? r2(maxDiscount) : null,
      usage_limit:usageLimit,
      expires_at:expiresOn ? `${expiresOn}T23:59:59+07:00` : null,
      is_active:true
    });
    if (error && error.code === '23505') return toast('รหัสนี้มีอยู่แล้ว');
    if (error) throw error;
    await loadCouponsFromDatabase();
    logActivity('เพิ่มคูปอง', `เพิ่มคูปอง ${code}`);
    save();
    renderOrders();
    toast(`เพิ่มคูปอง ${code} แล้ว`);
  } catch(error) {
    reportBackendError('เพิ่มคูปองไม่สำเร็จ', error);
  }
}

async function toggleCoupon(id) {
  if (!requireAdminAction()) return;
  const coupon = coupons.find(item => item.id === id);
  if (!coupon) return;
  try {
    const {error} = await supabaseClient.from('coupons')
      .update({is_active:!coupon.active}).eq('id', id);
    if (error) throw error;
    await loadCouponsFromDatabase();
    save();
    renderOrders();
  } catch(error) {
    reportBackendError('เปลี่ยนสถานะคูปองไม่สำเร็จ', error);
  }
}

async function removeCoupon(id) {
  if (!requireAdminAction()) return;
  const coupon = coupons.find(item => item.id === id);
  if (!coupon) return;
  if (!confirm(`ยืนยันลบคูปอง ${coupon.code}?`)) return;
  try {
    const {error} = await supabaseClient.from('coupons').delete().eq('id', id);
    if (error) throw error;
    await loadCouponsFromDatabase();
    if (activeCouponCode === coupon.code) {
      activeCouponCode = '';
      couponMessageText = '';
      $('couponCode').value = '';
    }
    saveCouponCodes(getSavedCouponCodes().filter(code => code !== coupon.code));
    save();
    renderOrders();
  } catch(error) {
    reportBackendError('ลบคูปองไม่สำเร็จ', error);
  }
}

async function saveDeliveryZone(zoneId = null) {
  if (!requireAdminAction()) return;
  const isNew = zoneId === null;
  const nameInput = $(isNew ? 'newDeliveryZoneName' : `deliveryZoneName${zoneId}`);
  const postalCodesInput = $(isNew ? 'newDeliveryZonePostcodes' : `deliveryZonePostcodes${zoneId}`);
  const feeInput = $(isNew ? 'newDeliveryZoneFee' : `deliveryZoneFee${zoneId}`);
  const activeInput = isNew ? null : $(`deliveryZoneActive${zoneId}`);
  const name = nameInput.value.trim();
  const fee = Number(feeInput.value);
  const postalCodes = [...new Set(postalCodesInput.value.split(/[,\s，;]+/).map(code => code.trim()).filter(Boolean))];
  if (!name || feeInput.value.trim() === '' || !Number.isFinite(fee) || fee < 0 ||
      !postalCodes.length || postalCodes.some(code => !/^[0-9]{5}$/.test(code))) {
    return toast('กรุณาตรวจสอบชื่อโซน รหัสไปรษณีย์ 5 หลัก และค่าจัดส่ง');
  }
  try {
    const {error} = await supabaseClient.rpc('market_save_delivery_zone', {
      p_zone_id:zoneId,
      p_name:name,
      p_fee:r2(fee),
      p_active:activeInput ? activeInput.checked : true,
      p_postal_codes:postalCodes
    });
    if (error) throw error;
    await loadDeliveryZonesFromDatabase();
    renderOrders();
    toast(isNew ? `เพิ่มโซน ${name} แล้ว` : `บันทึกโซน ${name} แล้ว`);
  } catch(error) {
    reportBackendError('บันทึกโซนจัดส่งไม่สำเร็จ', error);
  }
}

async function deleteDeliveryZone(zoneId) {
  if (!requireAdminAction()) return;
  const zone = deliveryZones.find(item => item.id === zoneId);
  if (!zone || !confirm(`ลบโซนจัดส่ง ${zone.name} หรือไม่?`)) return;
  try {
    const {error} = await supabaseClient.rpc('market_delete_delivery_zone', {p_zone_id:zoneId});
    if (error) throw error;
    await loadDeliveryZonesFromDatabase();
    renderOrders();
    toast(`ลบโซน ${zone.name} แล้ว`);
  } catch(error) {
    reportBackendError('ลบโซนจัดส่งไม่สำเร็จ', error);
  }
}

async function cancelOrder(oid) {
  const o = orders.find(x => x.id === oid);
  if (!o || o.status === 'cancelled') return;
  const isAdmin = currentUser && currentUser.role === 'admin';
  const isOwnPendingOrder = currentUser && o.userId === currentUser.id && o.status === 'pending';
  if (!isAdmin && !isOwnPendingOrder) {
    toast('ยกเลิกได้เฉพาะออเดอร์ของคุณที่ร้านยังไม่ยืนยัน');
    return;
  }
  if (!confirm(`ยกเลิกออเดอร์ #${displayOrderNumber(o)} และคืนสินค้าเข้าสต็อกหรือไม่?`)) return;
  try {
    const {error} = await supabaseClient.rpc('market_cancel_order', {p_order_id:oid});
    if (error) throw error;
  } catch(error) {
    return reportBackendError('ยกเลิกออเดอร์ไม่สำเร็จ', error);
  }
  logActivity('ยกเลิกออเดอร์', 'ยกเลิกและคืนสินค้าเข้าสต็อก', oid);
  save();
  try {
    await Promise.all([loadProductsFromDatabase(), loadOrdersFromDatabase()]);
    renderOrders();
  } catch(error) {
    return reportBackendError('โหลดข้อมูลหลังยกเลิกไม่สำเร็จ', error);
  }
  toast(`ยกเลิกออเดอร์ #${displayOrderNumber(o)} แล้ว`);
}
function updateChatAccess() {
  const input = $('question');
  const sendButton = document.querySelector('#chat .chat-composer button');
  const status = $('chatAccessStatus');
  if (!input || !sendButton || !status) return;
  const signedIn = Boolean(currentUser);
  input.disabled = !signedIn || chatSending;
  sendButton.disabled = !signedIn || chatSending;
  input.placeholder = signedIn ? 'พิมพ์ข้อความถึงผู้ช่วย AI' : 'เข้าสู่ระบบเพื่อใช้ผู้ช่วย AI';
  status.textContent = signedIn
    ? (chatStatusError || 'ผู้ช่วย AI พร้อมให้บริการ')
    : 'เข้าสู่ระบบก่อนเริ่มแชท เพื่อป้องกันการใช้งาน API โดยไม่ได้รับอนุญาต';
}

function say(who, t) {
  const p = document.createElement('p');
  p.className = `chat-message ${who === 'คุณ' ? 'user-message' : 'assistant-message'}`;
  p.textContent = t;
  const box = $('messages');
  box.appendChild(p);
  if (who === 'คุณ') {
    box.scrollTop = 1e5;
  } else {
    // ข้อความของ AI: เลื่อนให้เห็นหัวข้อความก่อน (ไม่เลื่อนข้ามไปท้ายข้อความ)
    box.scrollTop += p.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
  }
}

async function sendMessage() {
  if (!currentUser) {
    openAuth();
    return toast('เข้าสู่ระบบก่อนใช้ผู้ช่วย AI');
  }
  if (chatSending) return;
  const input = $('question'), t = input.value.trim();
  if (!t) return;
  chatStatusError = '';
  say('คุณ', t);
  chatHistory.push({role:'user', content:t});
  input.value = '';
  chatSending = true;
  updateChatAccess();
  try {
    
const {
  data: { session },
  error: sessionError
} = await supabaseClient.auth.getSession();

if (sessionError || !session) {
  chatSending = false;
  updateChatAccess();
  toast('กรุณาเข้าสู่ระบบก่อนใช้งาน AI');
  return;
}

const conversation = chatHistory
  .slice(-12)
  .map(item =>
    `${item.role === 'user' ? 'ผู้ใช้' : 'AI'}: ${item.content}`
  )
  .join('\n');
  console.log('AI conversation length:', conversation.length);
  console.log('AI conversation:', conversation);

const { data, error } =
  await supabaseClient.functions.invoke('market-chat', {
    body: {
      messages: chatHistory.slice(-8)
    },
    headers: {
      Authorization: `Bearer ${session.access_token}`
    }
  });

    if (error) throw error;
    if (!data || typeof data.reply !== 'string' || !data.reply.trim()) {
      throw new Error('Edge Function ไม่ได้ส่งคำตอบกลับมา');
    }
    chatHistory.push({role:'assistant', content:data.reply});
    say('AI', data.reply);
    $('chatAccessStatus').textContent = 'ผู้ช่วย AI พร้อมให้บริการ';
  } catch(error) {
    chatStatusError = 'ส่งคำถามไม่สำเร็จ ตรวจสอบการติดตั้ง Edge Function และการตั้งค่า OPENAI_API_KEY';
    reportBackendError('ถามผู้ช่วย AI ไม่สำเร็จ', error);
  } finally {
    chatSending = false;
    updateChatAccess();
  }
}
say('AI', 'สวัสดีครับ สนใจสินค้าอะไรสอบถามหรือสั่งได้เลยครับ');
updateAccountButton();
renderProducts(); updateCount(); updateFavoriteCount();
q = '';
['homeSearch','search'].forEach(id => {
  const input = $(id);
  if (input) {
    input.value = '';
    input.setAttribute('readonly', '');
  }
});
renderProducts();
initializeSupabase();

window.addEventListener('pageshow', () => {
  q = '';
  ['homeSearch','search'].forEach(id => {
    const input = $(id);
    if (input) {
      input.value = '';
      input.setAttribute('readonly', '');
    }
  });
  renderProducts();
});

let floatingCartDragged = false;

function setupFloatingCartDrag() {
  const box = $('floatingCart');
  const button = box.querySelector('.floating-cart-button');
  let startX = 0, startY = 0, moved = false, offsetX = 0, offsetY = 0;

  try {
    const saved = JSON.parse(localStorage.getItem('floatingCartPosition') || 'null');
    if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) {
      box.style.left = Math.max(8, Math.min(saved.left, innerWidth - box.offsetWidth - 8)) + 'px';
      box.style.top = Math.max(8, Math.min(saved.top, innerHeight - box.offsetHeight - 8)) + 'px';
    }
  } catch(e) {}

  button.addEventListener('pointerdown', e => {
    const rect = box.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    moved = false;
    box.classList.add('dragging');
    button.setPointerCapture(e.pointerId);
  });

  button.addEventListener('pointermove', e => {
    if (!button.hasPointerCapture(e.pointerId)) return;
    if (Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY) < 4 && !moved) return;
    moved = true;
    floatingCartDragged = true;
    let left = e.clientX - offsetX;
    let top = e.clientY - offsetY;
    left = Math.max(8, Math.min(left, innerWidth - box.offsetWidth - 8));
    top = Math.max(8, Math.min(top, innerHeight - box.offsetHeight - 8));
    box.style.right = 'auto';
    box.style.bottom = 'auto';
    box.style.left = left + 'px';
    box.style.top = top + 'px';
  });

  const finishDrag = e => {
    box.classList.remove('dragging');
    if (button.hasPointerCapture(e.pointerId)) button.releasePointerCapture(e.pointerId);
    if (moved) {
      const rect = box.getBoundingClientRect();
      try {
        localStorage.setItem('floatingCartPosition', JSON.stringify({left:rect.left, top:rect.top}));
      } catch(e) {}
      setTimeout(() => { floatingCartDragged = false; }, 80);
    } else {
      floatingCartDragged = false;
    }
  };

  button.addEventListener('pointerup', finishDrag);
  button.addEventListener('pointercancel', finishDrag);
  window.addEventListener('resize', () => {
    const rect = box.getBoundingClientRect();
    box.style.left = Math.max(8, Math.min(rect.left, innerWidth - box.offsetWidth - 8)) + 'px';
    box.style.top = Math.max(8, Math.min(rect.top, innerHeight - box.offsetHeight - 8)) + 'px';
  });
}

setupFloatingCartDrag();

setInterval(async () => {
  if ($('orders').classList.contains('active') && !adminMode && currentUser) {
    try {
      await Promise.all([loadOrdersFromDatabase(), refreshCurrentProfile()]);
      renderOrders();
    } catch(error) {
      reportBackendError('รีเฟรชออเดอร์ไม่สำเร็จ', error);
    }
  }
}, 30000);

if ('serviceWorker' in navigator) {
  let hasRefreshedForNewApp = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hasRefreshedForNewApp) return;
    hasRefreshedForNewApp = true;
    window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js?v=77', {updateViaCache:'none'}).then(registration => {
      registration.update();
      if (registration.waiting) registration.waiting.postMessage({type:'SKIP_WAITING'});
    }).catch(error => console.error('Service worker registration failed', error));
  });
}