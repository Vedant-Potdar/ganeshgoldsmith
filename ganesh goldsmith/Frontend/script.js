// --- GLOBAL VARIABLES ---
let otpInterval = null;
let generatedOTP = null;
let pendingOrderData = null;
let currentAuthOTP = null;
let pendingAuthUser = null;
let currentFilter = 'All';
let currentSearchText = '';
let testimonialTimer = null;

function detectAppMode() {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    const isWebView = /(WebView|wv|Android.*Version\/[\d.]+.*Chrome\/[0-9]{2,}\.0\.0\.0)/i.test(navigator.userAgent);
    if (isStandalone || isWebView) { document.body.classList.add('app-mode'); document.body.classList.remove('web-mode'); } 
    else { document.body.classList.add('web-mode'); document.body.classList.remove('app-mode'); }
}
detectAppMode();

// --- FIREBASE CLOUD CONFIGURATION ---
const firebaseConfig = { 
    apiKey: "AIzaSyDBZbZ8dOaCHHNObEoL0Bm-SGMUVPKZ6aI", 
    authDomain: "ganeshgoldsmithcloud.firebaseapp.com", 
    projectId: "ganeshgoldsmithcloud", 
    storageBucket: "ganeshgoldsmithcloud.firebasestorage.app", 
    messagingSenderId: "523776589809", 
    appId: "1:523776589809:web:7dbf50faa80481482f0e50", 
    measurementId: "G-M08HVB5F19" 
};

try {
    firebase.initializeApp(firebaseConfig); 
    window.fs = firebase.firestore();
} catch (e) {
    console.error("Firebase connection blocked. Local mode active.", e);
}

// --- EMAILJS CONFIGURATION ---
const EMAILJS_PUBLIC_KEY = "IBPTVwA7-BRbqvwUZ"; 
const EMAILJS_SERVICE_ID = "service_e1s3ulq"; 
const EMAILJS_TEMPLATE_ID = "template_bapxu8u"; 
try { emailjs.init(EMAILJS_PUBLIC_KEY); } catch (e) {}

// --- SHOP INFO ---
const SHOP_PHONE_NUMBER = "9309797963"; 
const MANAGER_PHONE_NUMBER = "919970131721"; 
const SHOP_UPI_ID = "rohanpotdar@upi"; 

// --- THEME TOGGLE (LIGHT/DARK MODE) ---
function toggleTheme() {
    document.body.classList.toggle('light-mode');
    const icon = document.querySelector('.theme-toggle');
    if (document.body.classList.contains('light-mode')) {
        icon.classList.remove('fa-moon'); icon.classList.add('fa-sun');
        localStorage.setItem('theme', 'light');
    } else {
        icon.classList.remove('fa-sun'); icon.classList.add('fa-moon');
        localStorage.setItem('theme', 'dark');
    }
}
if (localStorage.getItem('theme') === 'light') { document.body.classList.add('light-mode'); document.querySelector('.theme-toggle').classList.replace('fa-moon', 'fa-sun'); }

// --- TOAST NOTIFICATIONS ---
function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer'); if (!container) return;
    const toast = document.createElement('div'); toast.className = `toast ${type}`;
    let icon = type === 'success' ? 'fa-check-circle' : 'fa-circle-exclamation';
    if(type === 'confetti') icon = 'fa-solid fa-gift'; 
    toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => { toast.classList.add('show'); }, 10);
    setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 400); }, 3500);
}

function openModalWithAnim(id) { 
    const m = document.getElementById(id); 
    if(m) { m.classList.remove('hidden'); setTimeout(()=>m.classList.add('active'), 10); }
}
function closeModalWithAnim(id) { 
    const m = document.getElementById(id); 
    if(m) { m.classList.remove('active'); setTimeout(()=>m.classList.add('hidden'), 400); }
}

const cloudState = { inventory: [], orders: [], users: [], feedback: [], walletRequests: [], rates: { gold: null, valid: false, timestamp: null } };

function isRateValid() {
    if (!cloudState.rates || !cloudState.rates.valid) return false;
    if (cloudState.rates.timestamp && Date.now() - cloudState.rates.timestamp > 24 * 60 * 60 * 1000) return false; 
    return true; 
}

// --- REAL-TIME LISTENERS ---
if (window.fs) {
    fs.collection('inventory').onSnapshot(snap => { cloudState.inventory = snap.docs.map(doc => ({ id: parseInt(doc.id), ...doc.data() })); loadAdminItems(); });
    fs.collection('orders').onSnapshot(snap => { cloudState.orders = snap.docs.map(doc => ({ id: parseInt(doc.id), ...doc.data() })); if(document.getElementById('adminOrdersContainer')) loadAdminOrders(); if(document.getElementById('myOrdersModal') && !document.getElementById('myOrdersModal').classList.contains('hidden')) openMyOrdersModal(); });
    fs.collection('users').onSnapshot(snap => { cloudState.users = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })); loadAdminCustomers(); updateWalletUI(); });
    fs.collection('feedback').onSnapshot(snap => { cloudState.feedback = snap.docs.map(doc => ({ id: parseInt(doc.id), ...doc.data() })); if(typeof loadAdminFeedback === 'function') loadAdminFeedback(); loadTestimonials(); });
    fs.collection('walletRequests').onSnapshot(snap => { cloudState.walletRequests = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })); if(typeof loadAdminDeposits === 'function') loadAdminDeposits(); });
    fs.collection('settings').doc('rates').onSnapshot(doc => { if(doc.exists) cloudState.rates = doc.data(); updateLiveRateDisplay(); loadAdminItems(); });
}

// --- TESTIMONIAL CAROUSEL LOGIC ---
function loadTestimonials() {
    const carousel = document.getElementById('testimonialCarousel');
    if(!carousel) return;
    
    const topReviews = cloudState.feedback.filter(fb => parseInt(fb.rating) === 5);
    if(topReviews.length === 0) { carousel.classList.add('hidden'); return; }
    
    carousel.classList.remove('hidden');
    carousel.innerHTML = '';
    
    topReviews.forEach((rev, idx) => {
        const slide = document.createElement('div');
        slide.className = `testimonial-slide ${idx === 0 ? 'active' : ''}`;
        let cleanText = rev.text.replace(/\[Reviewed:.*?\]\s*/, '');
        slide.innerHTML = `
            <div class="testimonial-stars"><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i></div>
            <div class="testimonial-text">"${cleanText}"</div>
            <div class="testimonial-author">- ${rev.user}</div>
        `;
        carousel.appendChild(slide);
    });

    clearInterval(testimonialTimer);
    let currentIndex = 0;
    const slides = carousel.querySelectorAll('.testimonial-slide');
    if(slides.length > 1) {
        testimonialTimer = setInterval(() => {
            slides[currentIndex].classList.remove('active');
            currentIndex = (currentIndex + 1) % slides.length;
            slides[currentIndex].classList.add('active');
        }, 4000);
    }
}

// --- SELF-HEALING MEMORY ---
const localSession = {
    getActiveUser: () => { try { return JSON.parse(localStorage.getItem('active_user')); } catch(e){ return null; } },
    setActiveUser: (user) => localStorage.setItem('active_user', JSON.stringify(user)),
    logoutUser: () => localStorage.removeItem('active_user'),
    getCart: () => { try { let c = JSON.parse(localStorage.getItem('cart_db')); return Array.isArray(c) ? c : []; } catch(e){ return []; } },
    saveCart: (cart) => localStorage.setItem('cart_db', JSON.stringify(cart)),
    getWishlist: () => { try { let w = JSON.parse(localStorage.getItem('wishlist_db')); return Array.isArray(w) ? w : []; } catch(e){ return []; } },
    saveWishlist: (wishlist) => localStorage.setItem('wishlist_db', JSON.stringify(wishlist))
};

function updateCartCount() {
    let cart = localSession.getCart();
    const countElement = document.getElementById('cartCount');
    const ppCountElement = document.getElementById('ppCartCount');
    if(countElement) countElement.innerText = cart.length === 0 ? '' : cart.length;
    if(ppCountElement) { ppCountElement.innerText = cart.length === 0 ? '' : cart.length; ppCountElement.style.display = cart.length > 0 ? 'flex' : 'none'; }
}
function updateWishlistCount() {
    let wishlist = localSession.getWishlist();
    const countElement = document.getElementById('wishlistCount');
    if(countElement) countElement.innerText = wishlist.length === 0 ? '' : wishlist.length;
}

function getRawPriceNumber(item) {
    if (!isRateValid() || !item.weight) return 0;
    const rawTotal = (parseFloat(item.weight) * (cloudState.rates.gold / 10)) + (parseFloat(item.makingChargeRupees) || 0);
    return Math.round(rawTotal / 5) * 5;
}
function calculatePrice(item) { 
    if (!isRateValid()) return "Price updating..."; 
    if (!item.weight || item.weight === 0) return "Price on Request"; 
    return "₹" + getRawPriceNumber(item).toLocaleString('en-IN'); 
}

async function updateMarketRates() {
    const gRate = parseFloat(document.getElementById('adminGoldRate').value);
    const btn = document.getElementById('updateRateBtn');
    if (!isNaN(gRate) && gRate > 0 && window.fs) {
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...'; btn.disabled = true;
        await fs.collection('settings').doc('rates').set({ gold: gRate, valid: true, timestamp: Date.now() }, { merge: true });
        showToast("Price saved! Valid for 24 hours.");
    } else { showToast("Please enter a valid rate.", "error"); }
    btn.innerHTML = 'Save Global Price'; btn.disabled = false;
}

function updateLiveRateDisplay() { const display = document.getElementById('publicLiveRate'); if (display) display.innerText = (isRateValid() && cloudState.rates.gold) ? "₹" + cloudState.rates.gold.toLocaleString('en-IN') : "Update Required"; }

window.onload = () => { updateInterface(); updateCartCount(); updateWishlistCount(); };

function compressImageToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader(); 
        reader.onload = function(event) {
            const img = new Image();
            img.onload = function() {
                const canvas = document.createElement('canvas'); const MAX_WIDTH = 800; 
                let width = img.width; let height = img.height;
                if (width > MAX_WIDTH) { height = Math.round(height * (MAX_WIDTH / width)); width = MAX_WIDTH; }
                canvas.width = width; canvas.height = height; const ctx = canvas.getContext('2d'); 
                ctx.fillStyle = "#FFFFFF"; 
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', 0.7));
            };
            img.onerror = () => reject(new Error("Image failed to read.")); img.src = event.target.result;
        };
        reader.onerror = () => reject(new Error("File load failed.")); reader.readAsDataURL(file);
    });
}

function togglePaymentUI() {
    const method = document.getElementById('paymentMethod').value; const upiUI = document.getElementById('checkoutUpiUI');
    if(method === 'upi') {
        upiUI.classList.remove('hidden'); 
        let total = 0; 
        localSession.getCart().forEach(i => { let n = parseInt(String(i.price).replace(/[^0-9]/g, '')); total += isNaN(n)?0:n; });
        document.getElementById('checkoutTotalAmount').innerText = `₹${total.toLocaleString('en-IN')}`;
        let formattedAmount = total.toFixed(2);
        const upiString = `upi://pay?pa=${SHOP_UPI_ID}&pn=Ganesh%20Goldsmith&am=${formattedAmount}&cu=INR`;
        document.getElementById('checkoutQrCode').src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(upiString)}`;
    } else { upiUI.classList.add('hidden'); }
}

async function processOrderRouting() {
    if(!isRateValid()) { showToast("Market rates are updating. Checkout paused.", "error"); return; }

    const method = document.getElementById('paymentMethod').value; const user = localSession.getActiveUser();
    let total = 0; localSession.getCart().forEach(i => { let n = parseInt(String(i.price).replace(/[^0-9]/g, '')); total += isNaN(n)?0:n; });
    
    if(total <= 0) { showToast("Your bag total is ₹0. Please add items.", "error"); return; }

    const btn = document.getElementById('placeOrderBtn');

    if(method === 'wallet') {
        const dbUser = cloudState.users.find(u => u.username === user.username); let balance = dbUser ? (dbUser.walletBalance || 0) : 0;
        if(balance < total) { showToast(`Insufficient Savings. Need ₹${total - balance} more.`, "error"); return; }
        if(window.fs) await fs.collection('users').doc(user.username).update({ walletBalance: balance - total });
        placeCODOrder("Paid via Wallet", null); 
    } 
    else if(method === 'upi') {
        const utr = document.getElementById('checkoutUtr').value.trim(); const fileInput = document.getElementById('checkoutProof').files[0];
        if(utr.length < 12) { showToast("Please enter full 12-digit UTR.", "error"); return; }
        if(!fileInput) { showToast("Payment Screenshot is Mandatory!", "error"); return; }
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing Proof...'; btn.disabled = true;
        try {
            let proofUrl = await compressImageToBase64(fileInput); 
            placeCODOrder(`UPI Paid (UTR: ${utr})`, proofUrl);
        } catch(e) { showToast("Failed to process proof.", "error"); btn.innerHTML = 'Place Order'; btn.disabled = false; }
    } 
    else { placeCODOrder("Cash on Delivery", null); }
}

function placeCODOrder(paymentStatus, proofUrl) {
    const name = document.getElementById('deliveryName').value.trim(); const phone = document.getElementById('deliveryPhone').value.trim(); const email = document.getElementById('deliveryEmail').value.trim(); const street = document.getElementById('deliveryStreet').value.trim(); const city = document.getElementById('deliveryCity').value.trim(); const pincode = document.getElementById('deliveryPincode').value.trim(); const state = document.getElementById('deliveryState').value;
    
    if (!name || !phone || !email || !street || !city || !pincode || !state) { document.getElementById('checkoutError').innerText = 'Please fill all details.'; return; }

    const activeUser = localSession.getActiveUser(); const shortOrderId = 'GG-' + Math.floor(1000 + Math.random() * 9000);
    pendingOrderData = JSON.parse(JSON.stringify({ id: Date.now(), displayId: shortOrderId, date: new Date().toLocaleString(), accountUsername: activeUser ? activeUser.username : 'Guest', customerName: name, customerPhone: phone + ` | Email: ${email}`, customerAddress: `${street}, ${city}, ${state} - ${pincode}`, items: localSession.getCart(), status: 'Processing', paymentInfo: paymentStatus, paymentProof: proofUrl || "", expectedDate: "", rawDate: "", canceledBy: "", cancelReason: "" }));
    
    const btn = document.getElementById('placeOrderBtn'); btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending Royal Seal...'; btn.disabled = true;
    generatedOTP = Math.floor(1000 + Math.random() * 9000).toString();
    
    emailjs.send(EMAILJS_SERVICE_ID, "template_bapxu8u", { customer_name: name, otp_code: generatedOTP, to_email: email })
    .then(() => { closeModalWithAnim('checkoutModal'); document.getElementById('otpDisplayEmail').innerText = email; document.getElementById('otpInput').value = ''; openModalWithAnim('otpModal'); startOTPTimer(); btn.innerHTML = 'Place Order'; btn.disabled = false; })
    .catch(err => { console.warn("EmailJS Failed. Using Backup OTP."); showToast("Email server busy. Using Backup OTP: 1234", 'error'); generatedOTP = "1234"; closeModalWithAnim('checkoutModal'); document.getElementById('otpDisplayEmail').innerText = email; document.getElementById('otpInput').value = ''; openModalWithAnim('otpModal'); startOTPTimer(); btn.innerHTML = 'Place Order'; btn.disabled = false; });
}

function startOTPTimer() {
    clearInterval(otpInterval); let timeLeft = 60; document.getElementById('otpTimer').innerHTML = 'Expires in: <span id="countdown">60</span>s';
    otpInterval = setInterval(() => { 
        timeLeft--; const countdownSpan = document.getElementById('countdown'); if(countdownSpan) countdownSpan.innerText = timeLeft; 
        if (timeLeft <= 0) { clearInterval(otpInterval); document.getElementById('otpTimer').innerHTML = '<span style="color:#e74c3c;">OTP Expired. <a style="color:#d4af37; cursor:pointer;" onclick="closeModalWithAnim(\'otpModal\'); openModalWithAnim(\'checkoutModal\');">Retry</a></span>'; generatedOTP = null; } 
    }, 1000);
}

// --- SILENT ORDER NOTIFICATION ---
async function verifyOTP() {
    const enteredOTP = document.getElementById('otpInput').value.trim();
    if (enteredOTP !== generatedOTP) { document.getElementById('otpError').innerText = 'Invalid OTP.'; return; }

    try {
        if (window.fs) {
            await fs.collection('orders').doc(pendingOrderData.id.toString()).set(pendingOrderData);
            for (let item of pendingOrderData.items) { 
                try { await fs.collection('inventory').doc(item.id.toString()).set({ inStock: false }, { merge: true }); } catch(e) {} 
            }
        }

        let itemsList = pendingOrderData.items.map(i => i.name).join(', ');
        let totalVal = pendingOrderData.items.reduce((acc, curr) => acc + parseInt(String(curr.price).replace(/\D/g, '') || 0), 0);
        let adminMsg = `NEW ORDER! #${pendingOrderData.displayId}\nCustomer: ${pendingOrderData.customerName}\nPhone: ${pendingOrderData.customerPhone.split(' |')[0]}\nValue: Rs ${totalVal.toLocaleString('en-IN')}\nItems: ${itemsList}\nPayment Mode: ${pendingOrderData.paymentInfo}`;

        emailjs.send(EMAILJS_SERVICE_ID, "template_sqdp0gk", {
            order_details: adminMsg,
            to_email: "potdarrohan149@gmail.com"
        }).catch(e => console.warn("Silent Email Fail"));

        showToast(`Order Placed! Thank you, ${pendingOrderData.customerName}.`, "confetti"); 
        localSession.saveCart([]); updateCartCount(); closeOTPModal(); 
        
    } catch(err) { 
        document.getElementById('otpError').innerText = "Cloud error. Details: " + err.message; 
    } finally { 
        generatedOTP = null; pendingOrderData = null; 
    }
}

function closeOTPModal() { closeModalWithAnim('otpModal'); clearInterval(otpInterval); generatedOTP = null; }

// --- CUSTOM DESIGN BESPOKE STUDIO ---
function openCustomDesignModal(navElement) {
    if(navElement) { document.querySelectorAll('.top-nav a, .category-chip').forEach(a => a.classList.remove('active')); navElement.classList.add('active'); }
    openModalWithAnim('customDesignModal');
}

async function submitCustomDesign() {
    const fileInput = document.getElementById('customDesignImage').files[0];
    const budget = document.getElementById('customDesignBudget').value.trim();
    const details = document.getElementById('customDesignDetails').value.trim();
    const btn = document.getElementById('submitCustomBtn');

    if(!details || !budget) { showToast("Please provide budget and details.", "error"); return; }
    
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Submitting...'; btn.disabled = true;

    try {
        let imgUrl = "";
        if(fileInput) imgUrl = await compressImageToBase64(fileInput);
        
        const user = localSession.getActiveUser();
        const username = user ? user.username : 'Guest';
        
        if(window.fs) {
            await fs.collection('customRequests').add({
                user: username,
                budget: budget,
                details: details,
                image: imgUrl,
                date: new Date().toLocaleString(),
                status: 'Pending'
            });
        }

        let adminMsg = `NEW BESPOKE REQUEST!\nUser: ${username}\nBudget: Rs ${budget}\nDetails: ${details}`;
        emailjs.send(EMAILJS_SERVICE_ID, "template_sqdp0gk", {
            order_details: adminMsg,
            to_email: "potdarrohan149@gmail.com"
        }).catch(e => console.log(e));

        showToast("Bespoke Request Submitted Successfully!", "confetti");
        closeModalWithAnim('customDesignModal');
        document.getElementById('customDesignImage').value = '';
        document.getElementById('customDesignBudget').value = '';
        document.getElementById('customDesignDetails').value = '';

    } catch (e) {
        showToast("Failed to submit.", "error");
    } finally {
        btn.innerHTML = 'Request Custom Quote'; btn.disabled = false;
    }
}

async function submitDepositRequest() {
    const amount = parseFloat(document.getElementById('depositAmount').value); const utr = document.getElementById('depositUtr').value.trim(); const fileInput = document.getElementById('depositProof').files[0];
    if(isNaN(amount) || amount < 100) { showToast("Minimum deposit is ₹100", "error"); return; } if(utr.length < 12) { showToast("Please enter full 12-digit UTR", "error"); return; } if(!fileInput) { showToast("Payment Screenshot is Mandatory!", "error"); return; }
    const btn = document.getElementById('depositBtnSubmit'); btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Uploading Proof...'; btn.disabled = true;
    try {
        let proofUrl = await compressImageToBase64(fileInput); 
        const user = localSession.getActiveUser(); const securityToken = Math.floor(1000 + Math.random() * 9000).toString();
        if (window.fs) { await fs.collection('walletRequests').doc(Date.now().toString()).set({ id: Date.now(), username: user.username, amount: amount, utr: utr, paymentProof: proofUrl, secureToken: securityToken, date: new Date().toLocaleString(), status: 'Pending' }); }
        closeModalWithAnim('walletModal'); showToast("Deposit Request Sent!");
    } catch(e) { showToast("Upload failed.", "error"); } finally { btn.innerHTML = 'Submit for Verification'; btn.disabled = false; }
}

function loadAdminDeposits() {
    const container = document.getElementById('adminDepositsContainer'); if(!container) return;
    const pending = cloudState.walletRequests.filter(r => r.status === 'Pending');
    container.innerHTML = pending.length === 0 ? `<p style="color:#666;">No pending deposits.</p>` : '';
    pending.forEach(req => {
        let proofBtn = req.paymentProof ? `<button class="btn-action" style="background:transparent!important; color:#3498db!important; border:1px solid #3498db; padding:8px;" onclick="window.open('${req.paymentProof}', '_blank')">View Proof</button>` : '';
        container.innerHTML += `<div style="background:rgba(255,255,255,0.05); padding:15px; border-radius:8px; margin-bottom:10px; border-left: 3px solid #9b59b6;"><div style="display:flex; justify-content:space-between; color:#fff;"><strong>@${req.username}</strong><span>₹${req.amount}</span></div><div style="color:#d4af37; font-size:11px; margin:5px 0;">UTR: ${req.utr}</div><div style="color:#e74c3c; font-size:13px; font-weight:bold; margin-bottom:10px;">Verification OTP: ${req.secureToken}</div><div style="display:flex; gap:10px; margin-bottom:10px;">${proofBtn}</div><div style="display:flex; gap:10px;"><button style="background:#27ae60; border-color:#27ae60; padding:8px; border-radius:8px;" onclick="approveDeposit('${String(req.id)}', '${req.username}', ${req.amount})">Approve</button><button style="background:transparent; color:#e74c3c; border:1px solid #e74c3c; padding:8px; border-radius:8px;" onclick="rejectDeposit('${String(req.id)}')">Reject</button></div></div>`;
    });
}

async function approveDeposit(reqId, username, amount) { 
    const userDoc = cloudState.users.find(u => u.username === username); 
    if(!userDoc) return showToast("User not found", "error"); 
    if(window.fs) { 
        await fs.collection('users').doc(username).update({ walletBalance: (userDoc.walletBalance || 0) + amount }); 
        await fs.collection('walletRequests').doc(String(reqId)).update({ status: 'Approved' }); 
    } 
    showToast(`Added ₹${amount} to @${username}`); 
}

async function rejectDeposit(reqId) { 
    if(window.fs) await fs.collection('walletRequests').doc(String(reqId)).update({ status: 'Rejected' }); 
    showToast('Deposit rejected.');
}

function updateInterface() {
    const user = localSession.getActiveUser();
    if (user) {
        document.getElementById('loginBtn').classList.add('hidden'); 
        document.getElementById('logoutBtn').classList.remove('hidden');
        
        if (user.role === 'admin' || user.role === 'staff') {
            document.getElementById('adminPanel').classList.remove('hidden'); 
            document.getElementById('myOrdersBtn').classList.add('hidden'); 
            document.getElementById('walletNavBtn').classList.add('hidden'); 
            if(document.getElementById('mobileWalletNav')) document.getElementById('mobileWalletNav').style.display = 'none';
            document.getElementById('adminGoldRate').value = cloudState.rates.gold || ''; 
            
            document.getElementById('catalog-section').classList.add('hidden');
            document.getElementById('search-alert').classList.add('hidden');
            document.querySelector('.search-container').classList.add('hidden');
            document.querySelector('.mobile-search').classList.add('hidden');
            
            const hb = document.getElementById('heroBanner'); if(hb) hb.classList.add('collapsed'); 
            const tb = document.getElementById('trustBadges'); if(tb) tb.classList.add('collapsed');
            
            loadAdminOrders(); loadAdminCustomers(); loadAdminFeedback(); loadAdminDeposits();
        } else { 
            document.getElementById('adminPanel').classList.add('hidden'); 
            document.getElementById('catalog-section').classList.remove('hidden');
            document.getElementById('myOrdersBtn').classList.remove('hidden'); 
            
            document.getElementById('walletNavBtn').classList.remove('hidden');
            if(document.getElementById('mobileWalletNav')) document.getElementById('mobileWalletNav').style.display = 'flex';
            updateWalletUI(); 
            
            document.querySelector('.search-container').classList.remove('hidden');
            if(window.innerWidth <= 768) document.querySelector('.mobile-search').classList.remove('hidden');
        }
    } else {
        document.getElementById('loginBtn').classList.remove('hidden'); 
        document.getElementById('logoutBtn').classList.add('hidden');
        document.getElementById('adminPanel').classList.add('hidden'); 
        document.getElementById('catalog-section').classList.remove('hidden');
        document.getElementById('myOrdersBtn').classList.add('hidden');
        
        document.getElementById('walletNavBtn').classList.add('hidden');
        if(document.getElementById('mobileWalletNav')) document.getElementById('mobileWalletNav').style.display = 'none';

        document.querySelector('.search-container').classList.remove('hidden');
        if(window.innerWidth <= 768) document.querySelector('.mobile-search').classList.remove('hidden');
    }
    loadAdminItems();
}

function updateWalletUI() { 
    const user = localSession.getActiveUser(); 
    if(user && user.role !== 'admin' && user.role !== 'staff') { 
        const dbUser = cloudState.users.find(u => u.username === user.username); 
        if(document.getElementById('userWalletBalance')) document.getElementById('userWalletBalance').innerText = `₹${(dbUser?.walletBalance || 0).toLocaleString('en-IN')}`; 
    } 
}

function loadAdminOrders() {
    const active = document.getElementById('adminOrdersContainer'); const archive = document.getElementById('adminArchivedOrdersContainer');
    if (!active) return; active.innerHTML = ''; if (archive) archive.innerHTML = '';
    if (cloudState.orders.length === 0) { active.innerHTML = `<p style="color:#666;">No pending orders.</p>`; return; }
    cloudState.orders.forEach(order => {
        let isCanceled = order.status === 'Canceled'; let isDelivered = order.status === 'Delivered';
        let items = order.items.map(i => i.name).join(', '); let displayId = order.displayId || order.id;
        let cancelReasonText = isCanceled ? `<div style="color:#e74c3c; font-size:11px; margin-bottom:10px; font-style:italic;">Reason: "${order.cancelReason}"</div>` : '';
        let securityTokenText = order.secureToken ? `<div style="color:#e74c3c; font-size:13px; font-weight:bold; margin-bottom:10px;">Verification OTP: ${order.secureToken}</div>` : '';
        let proofBtn = order.paymentProof ? `<button class="btn-action" style="background:transparent!important; color:#3498db!important; border:1px solid #3498db; margin-bottom:10px;" onclick="window.open('${order.paymentProof}', '_blank')">View Proof</button>` : '';
        let actionBtns = isCanceled || isDelivered ? `<button class="btn-action btn-complete" style="background:transparent!important; color:#e74c3c!important; border:1px solid #e74c3c;" onclick="removeOrderFromSystem('${order.id}')">Delete Record</button>` : `<div style="display:flex; gap:10px;">${proofBtn}</div><div style="display:flex; gap:10px;"><button class="btn-action btn-delivery" onclick="openModalWithAnim('updateOrderModal'); document.getElementById('updateOrderId').value='${order.id}'; document.getElementById('updateOrderStatus').value='${order.status}';">Update</button><button class="btn-action" style="background:transparent!important; color:#e74c3c!important; border:1px solid #e74c3c;" onclick="openModalWithAnim('adminCancelModal'); document.getElementById('adminCancelOrderId').value='${order.id}';">Cancel</button></div>`;
        const html = `<div class="order-card" style="${isCanceled ? 'border-color:#e74c3c;' : isDelivered ? 'border-color:#27ae60;' : ''}"><div style="display:flex; justify-content:space-between; margin-bottom:10px;"><strong style="color:#fff;">#${displayId}</strong><span style="color:#d4af37; font-size:11px;">${order.status}</span></div><div style="color:#aaa; font-size:12px; margin-bottom:5px;"><strong>${order.customerName}</strong> | ${order.customerPhone}</div><div style="color:#888; font-size:11px; margin-bottom:10px;">${order.customerAddress}</div><div style="color:#d4af37; font-size:11px; margin-bottom:10px;">Payment: ${order.paymentInfo}</div><div style="color:#fff; font-size:12px; margin-bottom:10px;">${items}</div>${securityTokenText}${cancelReasonText}${actionBtns}</div>`;
        if (isDelivered && archive) archive.innerHTML += html; else active.innerHTML += html;
    });
}

async function confirmAdminCancel() {
    const id = document.getElementById('adminCancelOrderId').value; const reason = document.getElementById('adminCancelReason').value.trim();
    if (!reason) { showToast("Reason required.", "error"); return; }
    const order = cloudState.orders.find(o => String(o.id) === String(id));
    if(order && order.status !== 'Delivered' && window.fs) { for (let item of order.items) { try { await fs.collection('inventory').doc(String(item.id)).update({ inStock: true });} catch(e){} } await fs.collection('orders').doc(String(id)).update({ status: 'Canceled', canceledBy: 'Admin/Staff', cancelReason: reason }); }
    closeModalWithAnim('adminCancelModal'); showToast(`Order canceled & items unlocked.`);
}

function switchAuthView(viewId) { 
    ['loginView','loginOtpView','registerView','resetView','resetOtpView','profileView'].forEach(id => { const el=document.getElementById(id); if(el)el.classList.add('hidden'); }); 
    document.getElementById(viewId).classList.remove('hidden'); 
    if(document.getElementById('authError')) document.getElementById('authError').innerText = ''; 
}

function openProfileModal() {
    const user = localSession.getActiveUser();
    openModalWithAnim('authModal');
    if (user) {
        switchAuthView('profileView');
        document.getElementById('profileUsernameDisplay').innerText = "@" + user.username;
        document.getElementById('profileRoleDisplay').innerText = user.role;
    } else { switchAuthView('loginView'); }
}

async function handleAuth(action) {
    const errorMsg = document.getElementById('authError');
    if (action === 'register') {
        const userVal = document.getElementById('regUsername').value.trim(); const emailVal = document.getElementById('regEmail').value.trim(); const passVal = document.getElementById('regPassword').value.trim();
        const btn = document.querySelector('#registerView button.btn-login');
        if (!userVal || !emailVal || !passVal) { errorMsg.innerText = "Complete all fields."; return; } if (!emailVal.includes('@') || !emailVal.includes('.')) { errorMsg.innerText = "Invalid email."; return; }
        if (userVal.toLowerCase() === 'rohan' || userVal.toLowerCase() === 'hanamant') { errorMsg.innerText = "Username restricted."; return; }
        if (cloudState.users.find(u => String(u.username).toLowerCase() === userVal.toLowerCase() || (u.email && String(u.email).toLowerCase() === emailVal.toLowerCase()))) { errorMsg.innerText = "Account or Email already exists."; return; }
        pendingAuthUser = { username: userVal, email: emailVal, password: passVal, role: 'customer' }; currentAuthOTP = Math.floor(1000 + Math.random() * 9000).toString(); btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending OTP...'; btn.disabled = true;
        emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, { customer_name: userVal, otp_code: currentAuthOTP, to_email: emailVal }).then(() => { btn.innerHTML = 'Create Account'; btn.disabled = false; switchAuthView('loginOtpView'); }).catch(err => { btn.innerHTML = 'Create Account'; btn.disabled = false; errorMsg.innerText = "Email network error."; });
    } 
    else if (action === 'login') {
        const userVal = document.getElementById('username').value.trim(); const passVal = document.getElementById('password').value.trim();
        if (!userVal || !passVal) { errorMsg.innerText = "Complete all fields."; return; }
        
        if (userVal.toLowerCase() === 'rohan' || userVal.toLowerCase() === 'hanamant') {
            const btn = document.getElementById('loginBtnSubmit'); btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Opening Vault...'; btn.disabled = true;
            setTimeout(async () => {
                try {
                    let role = userVal.toLowerCase() === 'rohan' ? 'admin' : 'staff';
                    if (passVal !== '415409') { errorMsg.innerText = "Incorrect Password."; btn.innerHTML = 'Sign In'; btn.disabled = false; return; }
                    try { if(window.fs) { let adminUser = cloudState.users.find(u => String(u.username).toLowerCase() === userVal.toLowerCase()); if (!adminUser) await fs.collection('users').doc(userVal).set({ username: userVal, email: 'potdarrohan149@gmail.com', password: '415409', role: role }); } } catch (cloudErr) { console.warn("Cloud slow."); }
                    
                    localSession.setActiveUser({ username: userVal, role: role }); 
                    document.getElementById('username').value = ''; document.getElementById('password').value = '';
                    closeModalWithAnim('authModal');
                    updateInterface(); 
                    showToast(`Welcome back, Boss.`);
                } catch(err) { errorMsg.innerText = "System Error."; } finally { btn.innerHTML = 'Sign In'; btn.disabled = false; }
            }, 500); return;
        }
        
        const user = cloudState.users.find(u => (String(u.username).toLowerCase() === userVal.toLowerCase() || (u.email && String(u.email).toLowerCase() === userVal.toLowerCase())) && u.password === passVal);
        if (user) { 
            localSession.setActiveUser({ username: user.username, role: user.role }); 
            document.getElementById('username').value = ''; document.getElementById('password').value = '';
            closeModalWithAnim('authModal'); 
            updateInterface(); 
            showToast(`Welcome back, ${user.username}.`); 
        } else { errorMsg.innerText = "Incorrect credentials."; }
    }
}

async function saveOrderStatus() { const id = document.getElementById('updateOrderId').value; const status = document.getElementById('updateOrderStatus').value; const date = document.getElementById('updateOrderDate').value; let data = { status: status }; if (date) { data.expectedDate = new Date(date).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}); data.rawDate = date; } if(window.fs) await fs.collection('orders').doc(id).update(data); closeModalWithAnim('updateOrderModal'); showToast(`Order updated.`); }
async function removeOrderFromSystem(orderId) { if(confirm("Permanently delete record?") && window.fs) { await fs.collection('orders').doc(String(orderId)).delete(); showToast("Record deleted."); } }
function exportOrdersPDF() { const delivered = cloudState.orders.filter(o => o.status === 'Delivered'); if(delivered.length === 0) { showToast("No delivered orders.", "error"); return; } const { jsPDF } = window.jspdf; const doc = new jsPDF(); doc.setFontSize(18); doc.text("Sales Report", 14, 22); const tableColumn = ["Order ID", "Date", "Customer", "Items", "Total"]; const tableRows = []; delivered.forEach(o => { let itemsStr = o.items.map(i => `${i.name}`).join(', '); let total = o.items.reduce((sum, i) => { let num = parseInt(String(i.price).replace(/[^0-9]/g, '')); return sum + (isNaN(num) ? 0 : num); }, 0); tableRows.push([ o.displayId || o.id, o.date.split(',')[0], o.customerName, itemsStr, `Rs ${total.toLocaleString('en-IN')}` ]); }); doc.autoTable({ head: [tableColumn], body: tableRows, startY: 30, theme: 'grid', styles: { fontSize: 9 }, headStyles: { fillColor: [212, 175, 55] } }); doc.save(`Report_${Date.now()}.pdf`); }
function downloadCustomerInvoice(orderId) { const order = cloudState.orders.find(o => String(o.id) === String(orderId)); if(!order) return; const { jsPDF } = window.jspdf; const doc = new jsPDF(); doc.setFontSize(22); doc.setTextColor(212, 175, 55); doc.text("Ganesh Goldsmith", 14, 20); doc.setFontSize(12); doc.setTextColor(0, 0, 0); doc.text("Urun-Ishwarpur\nPhone: +91 7757933799", 14, 28); doc.line(14, 38, 196, 38); doc.setFontSize(14); doc.text("TAX INVOICE", 14, 48); doc.setFontSize(10); doc.text(`Order ID: #${order.displayId || order.id}\nDate: ${order.date.split(',')[0]}`, 14, 58); doc.text(`Customer Name: ${order.customerName}\nStatus: ${order.status}`, 130, 58); const tableColumn = ["Item Description", "Price"]; const tableRows = []; let total = 0; order.items.forEach(i => { tableRows.push([i.name, i.price]); let num = parseInt(String(i.price).replace(/[^0-9]/g, '')); total += (isNaN(num) ? 0 : num); }); tableRows.push(["TOTAL", `Rs ${total.toLocaleString('en-IN')}`]); doc.autoTable({ head: [tableColumn], body: tableRows, startY: 75, theme: 'grid', headStyles: { fillColor: [212, 175, 55] } }); doc.save(`Invoice_${order.displayId}.pdf`); }
function loadAdminCustomers() { const container = document.getElementById('adminCustomersContainer'); if (!container) return; container.innerHTML = ''; const customers = cloudState.users.filter(u => u.role !== 'admin' && u.role !== 'staff'); if (customers.length === 0) { container.innerHTML = `<p style="color:#666;">No clients yet.</p>`; return; } customers.forEach(user => { container.innerHTML += `<div class="customer-card"><div><strong style="color:#fff;">@${user.username}</strong></div><button class="btn-action" style="width:auto; padding:5px 10px; margin:0; font-size:11px; background:transparent; color:#e74c3c; border:1px solid #e74c3c;" onclick="deleteCustomerAccount('${user.id}')">Remove</button></div>`; }); }
async function deleteCustomerAccount(docId) { if(confirm(`Delete this account?`) && window.fs) { await fs.collection('users').doc(String(docId)).delete(); showToast(`Account deleted.`); } }
function loadAdminFeedback() { const container = document.getElementById('adminFeedbackContainer'); if (!container) return; container.innerHTML = ''; if (cloudState.feedback.length === 0) { container.innerHTML = `<p style="color:#666;">No feedback.</p>`; return; } cloudState.feedback.forEach(fb => { container.innerHTML += `<div style="background:rgba(255,255,255,0.03); padding:15px; border-radius:8px; margin-bottom:10px;"><div style="color:#3498db; font-size:12px; margin-bottom:5px;">@${fb.user} - ${fb.rating} Stars</div><p style="color:#aaa; font-size:12px; margin:0;">"${fb.text}"</p><button style="background:none; border:none; color:#e74c3c; font-size:11px; margin-top:10px; cursor:pointer;" onclick="deleteFeedback('${fb.id}')">Delete</button></div>`; }); }
async function deleteFeedback(id) { if(confirm("Remove feedback?") && window.fs) { await fs.collection('feedback').doc(String(id)).delete(); } }

function togglePassword(inputId, iconElement) { const input = document.getElementById(inputId); if (input.type === "password") { input.type = "text"; iconElement.classList.remove("fa-eye"); iconElement.classList.add("fa-eye-slash"); iconElement.style.color = "#d4af37"; } else { input.type = "password"; iconElement.classList.remove("fa-eye-slash"); iconElement.classList.add("fa-eye"); iconElement.style.color = "#888"; } }
async function verifyLoginOTP() { const enteredOTP = document.getElementById('loginOtpInput').value.trim(); const errorMsg = document.getElementById('authError'); if (enteredOTP !== currentAuthOTP) { errorMsg.innerText = "Invalid Code."; return; } try { if(window.fs) await fs.collection('users').doc(pendingAuthUser.username).set(pendingAuthUser); localSession.setActiveUser({ username: pendingAuthUser.username, role: pendingAuthUser.role }); closeModalWithAnim('authModal'); updateInterface(); showToast(`Account created! Welcome, ${pendingAuthUser.username}.`); } catch (err) { errorMsg.innerText = "Cloud error. Please try again."; } }
function sendResetOTP() { const userVal = document.getElementById('resetUsername').value.trim(); const errorMsg = document.getElementById('authError'); let user = cloudState.users.find(u => String(u.username).toLowerCase() === userVal.toLowerCase() || (u.email && String(u.email).toLowerCase() === userVal.toLowerCase())); if (!user && (userVal.toLowerCase() === 'rohan' || userVal.toLowerCase() === 'potdarrohan149@gmail.com')) { user = { username: 'Rohan', email: 'potdarrohan149@gmail.com', role: 'admin' }; } if (user && user.email) { pendingAuthUser = user; currentAuthOTP = Math.floor(1000 + Math.random() * 9000).toString(); const btn = document.getElementById('sendResetBtn'); btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending...'; btn.disabled = true; emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, { customer_name: user.username, otp_code: currentAuthOTP, to_email: user.email }).then(() => { btn.innerHTML = 'Send Reset OTP'; btn.disabled = false; switchAuthView('resetOtpView'); }).catch(err => { btn.innerHTML = 'Send Reset OTP'; btn.disabled = false; errorMsg.innerText = "Email network error."; }); } else { errorMsg.innerText = "Account not found or no email attached."; } }
async function verifyAndResetPassword() { const enteredOTP = document.getElementById('resetOtpInput').value.trim(); const newPass = document.getElementById('newPassword').value.trim(); const errorMsg = document.getElementById('authError'); if (enteredOTP !== currentAuthOTP) { errorMsg.innerText = "Invalid Code."; return; } if (!newPass) { errorMsg.innerText = "Enter a new password."; return; } try { if(window.fs) await fs.collection('users').doc(pendingAuthUser.username).set({ password: newPass, email: pendingAuthUser.email, username: pendingAuthUser.username, role: pendingAuthUser.role }, { merge: true }); showToast("Password updated successfully!"); switchAuthView('loginView'); } catch(err) { errorMsg.innerText = "Cloud error. Try again."; } }
function logout() { localSession.logoutUser(); updateInterface(); showToast("Signed out safely."); }
function openEditModal(itemId) { const item = cloudState.inventory.find(i => String(i.id) === String(itemId)); if (item) { document.getElementById('editItemId').value = item.id; document.getElementById('editItemName').value = item.name; document.getElementById('editItemCategory').value = item.category; document.getElementById('editItemGender').value = item.gender || 'Women'; document.getElementById('editItemWeight').value = item.weight || ''; document.getElementById('editItemMakingCharge').value = item.makingChargeRupees || 0; document.getElementById('editItemDescription').value = item.description || ''; document.getElementById('editItemSize').value = item.size || ''; document.getElementById('editItemImage').value = ''; openModalWithAnim('editItemModal'); } }

async function saveEditedItem() { 
    const itemId = document.getElementById('editItemId').value; const name = document.getElementById('editItemName').value.trim(); const weight = parseFloat(document.getElementById('editItemWeight').value.trim()); const makingCharge = parseFloat(document.getElementById('editItemMakingCharge').value.trim()) || 0; const description = document.getElementById('editItemDescription').value.trim(); const size = document.getElementById('editItemSize').value.trim(); const imageFiles = document.getElementById('editItemImage').files; 
    if (!name || isNaN(weight)) { showToast("Name and weight required.", "error"); return; } 
    const btn = document.getElementById('saveEditBtn'); btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...'; btn.disabled = true; 
    try { 
        let updateData = { name, category: document.getElementById('editItemCategory').value, gender: document.getElementById('editItemGender').value, weight, makingChargeRupees: makingCharge, description: description || "", size: size || "" }; 
        if (imageFiles.length > 0) { let uploadedUrls = []; for(let file of imageFiles) { let blob = await compressImageToBase64(file); uploadedUrls.push(blob); } updateData.images = uploadedUrls; } 
        if(window.fs) await fs.collection('inventory').doc(String(itemId)).update(updateData); closeModalWithAnim('editItemModal'); showToast("Product updated."); 
    } catch(err) { showToast("Error saving.", "error"); } finally { btn.innerHTML = 'Save Changes'; btn.disabled = false; } 
}

async function addNewItem() { 
    const name = document.getElementById('newItemName').value.trim(); const category = document.getElementById('newItemCategory').value; const gender = document.getElementById('newItemGender').value; const weight = parseFloat(document.getElementById('newItemWeight').value.trim()); const makingCharge = parseFloat(document.getElementById('newItemMakingCharge').value.trim()) || 0; const description = document.getElementById('newItemDescription').value.trim(); const size = document.getElementById('newItemSize').value.trim(); const imageFiles = document.getElementById('newItemImage').files; 
    if (!name || imageFiles.length === 0 || isNaN(weight)) { showToast("Name, weight, and image required.", 'error'); return; } 
    const btn = document.getElementById('uploadCloudBtn'); btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Uploading...'; btn.disabled = true; 
    try { 
        let uploadedUrls = []; for(let file of imageFiles) { let blob = await compressImageToBase64(file); uploadedUrls.push(blob); } 
        let newItemId = Date.now().toString(); 
        if(window.fs) await fs.collection('inventory').doc(newItemId).set({ id: parseInt(newItemId), name, category, gender, weight, makingChargeRupees: makingCharge, description: description || "", size: size || "", images: uploadedUrls, inStock: true }); 
        document.getElementById('newItemName').value = ''; document.getElementById('newItemWeight').value = ''; document.getElementById('newItemImage').value = ''; document.getElementById('newItemMakingCharge').value = ''; document.getElementById('newItemDescription').value = ''; document.getElementById('newItemSize').value = ''; showToast(`${name} added to Cloud.`); 
    } catch (error) { console.error(error); showToast("Upload error.", 'error'); } finally { btn.innerHTML = 'Upload to Cloud'; btn.disabled = false; } 
}

async function deleteItem(itemId) { if(confirm("Delete this piece?") && window.fs) { await fs.collection('inventory').doc(String(itemId)).delete(); showToast("Deleted."); } }
async function toggleStock(itemId) { const item = cloudState.inventory.find(i => String(i.id) === String(itemId)); if (item && window.fs) { await fs.collection('inventory').doc(String(itemId)).update({ inStock: !item.inStock }); } }

function handleSearch() { currentSearchText = document.getElementById('searchInput').value.trim().toLowerCase(); document.getElementById('about-section').classList.add('hidden'); document.getElementById('contact-section').classList.add('hidden'); document.getElementById('catalog-section').classList.remove('hidden'); document.getElementById('catalog-header').innerText = "Search Results"; document.querySelectorAll('.top-nav a, .category-chip').forEach(a => a.classList.remove('active')); const banner = document.getElementById('heroBanner'); const badges = document.getElementById('trustBadges'); if(banner) banner.classList.add('collapsed'); if(badges) badges.classList.add('collapsed'); loadAdminItems(); }

function navigate(filterType, navElement) { 
    document.getElementById('about-section').classList.add('hidden'); document.getElementById('contact-section').classList.add('hidden'); document.getElementById('catalog-section').classList.remove('hidden'); document.getElementById('searchInput').value = ''; if(document.getElementById('mobileSearchInput')) document.getElementById('mobileSearchInput').value = ''; currentSearchText = ''; document.getElementById('search-alert').classList.add('hidden'); 
    
    const banner = document.getElementById('heroBanner'); const badges = document.getElementById('trustBadges');
    if (filterType === 'All') { 
        if(banner) banner.classList.remove('collapsed'); 
        if(badges) badges.classList.remove('collapsed'); 
        document.getElementById('catalog-header').innerText = "Exclusive Collection"; 
    } else { 
        if(banner) banner.classList.add('collapsed'); 
        if(badges) badges.classList.add('collapsed'); 
        if (filterType === 'Mens') document.getElementById('catalog-header').innerText = "Men's Collection"; 
        if (filterType === 'Womens') document.getElementById('catalog-header').innerText = "Women's Collection"; 
    }
    
    if(navElement) { document.querySelectorAll('.top-nav a').forEach(a => a.classList.remove('active')); navElement.classList.add('active'); } 
    currentFilter = filterType; 
    
    const sortDropdown = document.getElementById('priceFilter');
    if(sortDropdown) sortDropdown.value = 'default';
    
    loadAdminItems(); 
}

function showAbout(navElement) { document.getElementById('catalog-section').classList.add('hidden'); document.getElementById('contact-section').classList.add('hidden'); document.getElementById('about-section').classList.remove('hidden'); const banner = document.getElementById('heroBanner'); const badges = document.getElementById('trustBadges'); if(banner) banner.classList.add('collapsed'); if(badges) badges.classList.add('collapsed'); if(navElement) { document.querySelectorAll('.top-nav a').forEach(a => a.classList.remove('active')); navElement.classList.add('active'); } }
function showContact(navElement) { document.getElementById('catalog-section').classList.add('hidden'); document.getElementById('about-section').classList.add('hidden'); document.getElementById('contact-section').classList.remove('hidden'); const banner = document.getElementById('heroBanner'); const badges = document.getElementById('trustBadges'); if(banner) banner.classList.add('collapsed'); if(badges) badges.classList.add('collapsed'); if(navElement) { document.querySelectorAll('.top-nav a').forEach(a => a.classList.remove('active')); navElement.classList.add('active'); } }

// --- ⚙️ ADVANCED FILTERING SYSTEM INTEGRATED ---
function loadAdminItems() { 
    const catalog = document.getElementById('dynamic-catalog'); 
    let items = cloudState.inventory; 
    const activeUser = localSession.getActiveUser(); 
    const isAdmin = activeUser && (activeUser.role === 'admin' || activeUser.role === 'staff'); 
    let wishlist = localSession.getWishlist(); if(!Array.isArray(wishlist)) wishlist = [];
    catalog.innerHTML = ''; 
    if (items.length === 0) { catalog.innerHTML = `<p style="color:#666; text-align:center;">The vault is empty.</p>`; return; } 
    
    // Read Filter Values
    const sortValue = document.getElementById('priceFilter') ? document.getElementById('priceFilter').value : 'default';
    const weightF = document.getElementById('weightFilter') ? document.getElementById('weightFilter').value : 'all';
    const budgetF = document.getElementById('budgetFilter') ? document.getElementById('budgetFilter').value : 'all';

    // Apply Sorting
    if(sortValue === 'lowToHigh') { items = items.sort((a,b) => getRawPriceNumber(a) - getRawPriceNumber(b)); } 
    else if (sortValue === 'highToLow') { items = items.sort((a,b) => getRawPriceNumber(b) - getRawPriceNumber(a)); }

    const categoriesFound = [...new Set(items.map(item => item.category))]; 
    let rateValid = isRateValid(); 

    categoriesFound.forEach(categoryName => { 
        if (!categoryName) return; 
        const itemsInCategory = items.filter(item => { 
            if (item.category !== categoryName) return false; 
            if (currentSearchText && !item.name.toLowerCase().includes(currentSearchText)) return false; 
            
            // Gender Filter
            let itemGender = item.gender || "Women"; 
            if (!item.gender && (categoryName.includes("Men") || categoryName === "Chains" || categoryName === "Bracelets")) { itemGender = "Men"; } 
            if (currentFilter === 'Mens' && itemGender === 'Women') return false; 
            if (currentFilter === 'Womens' && itemGender === 'Men') return false; 
            
            // Advanced Budget Filter
            let price = getRawPriceNumber(item);
            if (budgetF === 'under20k' && price >= 20000) return false;
            if (budgetF === '20kto50k' && (price < 20000 || price > 50000)) return false;
            if (budgetF === 'over50k' && price <= 50000) return false;

            // Advanced Weight Filter
            let w = parseFloat(item.weight);
            if (!isNaN(w)) {
                if (weightF === 'under5' && w >= 5) return false;
                if (weightF === '5to15' && (w < 5 || w > 15)) return false;
                if (weightF === 'over15' && w <= 15) return false;
            } else if (weightF !== 'all') {
                return false; 
            }

            return true; 
        }); 
        
        if (itemsInCategory.length === 0) return; 
        catalog.innerHTML += `<h3 style="color:#d4af37; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:10px; margin-top:30px; margin-bottom:20px; font-size:22px; text-align:left; letter-spacing:1px; text-transform:uppercase; font-family:'Playfair Display',serif;">${categoryName}</h3>`; 
        const gridBox = document.createElement('div'); gridBox.className = 'grid-container'; 
        
        itemsInCategory.forEach((item, index) => { 
            const div = document.createElement('div'); div.className = 'jewelry-card'; div.style.animationDelay = `${index * 0.08}s`; 
            let isOut = item.inStock === false; 
            let mainImage = item.images && item.images.length > 0 ? item.images[0] : item.image; 
            let hoverImage = item.images && item.images.length > 1 ? item.images[1] : mainImage; 
            let inWishlist = wishlist.some(w => String(w.id) === String(item.id)); let heartClass = inWishlist ? "fa-solid fa-heart active" : "fa-regular fa-heart"; 
            let adminButtons = isAdmin ? `<div style="display:flex; gap:5px; margin-top:10px;"><button class="btn-stock-toggle" onclick="toggleStock('${item.id}')">${isOut ? 'In Stock' : 'Sold Out'}</button><button class="btn-edit" onclick="openModalWithAnim('editItemModal'); document.getElementById('editItemId').value='${item.id}'; document.getElementById('editItemName').value='${item.name.replace(/'/g,"\\'")}'">Edit</button><button class="btn-delete" onclick="deleteItem('${item.id}')">Delete</button></div>` : ''; 
            
            let cartBtn = isOut ? `<button class="overlay-btn" style="color:#888; background:rgba(0,0,0,0.5);" onclick="event.stopPropagation();">Out of Stock</button>` : !rateValid ? `<button class="overlay-btn" style="color:#d4af37;" onclick="event.stopPropagation();">Updating...</button>` : `<button class="overlay-btn" onclick="addToCart(event, '${item.id}')">Add to Bag</button>`; 
            let shareBtn = `<button style="position:absolute; top:15px; left:15px; background:rgba(0,0,0,0.6); color:#fff; border:1px solid rgba(255,255,255,0.2); border-radius:50%; width:35px; height:35px; cursor:pointer; z-index:5; display:flex; align-items:center; justify-content:center; backdrop-filter:blur(5px);" onclick="shareProduct(event, window.location.href)"><i class="fa-solid fa-share-nodes"></i></button>`;

            div.innerHTML = `<div><div class="product" onclick="openProductPage('${item.id}')">${isOut ? `<div class="out-of-stock-overlay"><div class="sold-out-badge">SOLD OUT</div></div>` : ''}${shareBtn}<button class="btn-wishlist" onclick="toggleWishlist(event, '${item.id}')"><i class="${heartClass}"></i></button><img src="${hoverImage}" class="img-hover" loading="lazy"><img src="${mainImage}" class="img-main" loading="lazy"><div class="overlay">${cartBtn}</div></div><h4 style="font-family:'Playfair Display', serif; font-size:18px; margin-top:15px; letter-spacing:0.5px;">${item.name}</h4><div class="item-details" style="margin-top:5px; font-weight:300;">${item.weight ? item.weight+'g' : ''}</div><div class="item-price" style="font-size:16px;">${calculatePrice(item)}</div></div>${adminButtons}`; gridBox.appendChild(div); 
        }); 
        catalog.appendChild(gridBox); 
    }); 
}

function openProductPage(itemId) {
    const item = cloudState.inventory.find(i => String(i.id) === String(itemId)); if (!item) return;
    currentQvImages = item.images && item.images.length > 0 ? item.images : [item.image];
    document.getElementById('ppName').innerText = item.name;
    document.getElementById('ppCategory').innerText = `${item.gender || ''} | ${item.category || ''}`;
    document.getElementById('ppPrice').innerText = calculatePrice(item);
    document.getElementById('ppWeight').innerHTML = `<i class="fa-solid fa-weight-scale" style="color:#d4af37;"></i> ${item.weight ? item.weight+'g' : 'N/A'}`;
    const sizeBox = document.getElementById('ppSizeBox');
    if (item.size) { sizeBox.classList.remove('hidden'); document.getElementById('ppSize').innerText = item.size; } else { sizeBox.classList.add('hidden'); }
    document.getElementById('ppDesc').innerText = item.description || "An exclusive masterpiece crafted by Ganesh Goldsmith. Combining traditional elegance with modern design.";
    
    const waText = encodeURIComponent(`Hi, I am interested in the ${item.name} on your app. Can you help me confirm the right size?`);
    document.getElementById('ppRohanWa').href = `https://wa.me/${SHOP_PHONE_NUMBER}?text=${waText}`;

    const mainImg = document.getElementById('ppMainImage'); mainImg.src = currentQvImages[0];
    const thumbContainer = document.getElementById('ppThumbnails'); thumbContainer.innerHTML = '';
    if(currentQvImages.length > 1) { currentQvImages.forEach((imgSrc, idx) => { const thumb = document.createElement('img'); thumb.src = imgSrc; thumb.className = `pp-thumb ${idx === 0 ? 'active' : ''}`; thumb.onclick = () => { mainImg.src = imgSrc; document.querySelectorAll('.pp-thumb').forEach(t => t.classList.remove('active')); thumb.classList.add('active'); }; thumbContainer.appendChild(thumb); }); }

    let isOut = item.inStock === false; let btnContainer = document.getElementById('ppActions');
    if (isOut) { btnContainer.innerHTML = '<button class="btn-action" style="background: rgba(255,255,255,0.05); color: #666; cursor: not-allowed; flex:1;"><i class="fa-solid fa-ban"></i> Out of Stock</button>'; } 
    else if (!isRateValid()) { btnContainer.innerHTML = '<button class="btn-action" style="background: rgba(212,175,55,0.1); color: #d4af37; cursor: not-allowed; flex:1;"><i class="fa-solid fa-clock"></i> Prices Updating...</button>'; } 
    else { btnContainer.innerHTML = `<button class="btn-action btn-login" style="flex:1;" onclick="addToCart(null, '${item.id}')"><i class="fa-solid fa-cart-plus"></i> Add to Bag</button>`; }

    const relatedContainer = document.getElementById('ppRelatedContainer'); relatedContainer.innerHTML = '';
    const relatedItems = cloudState.inventory.filter(i => i.category === item.category && String(i.id) !== String(item.id)).slice(0, 3);
    if (relatedItems.length > 0) { relatedItems.forEach(rel => { const div = document.createElement('div'); div.className = 'jewelry-card'; div.style.animation = 'none'; div.style.opacity = '1'; div.style.transform = 'none'; let mainImage = rel.images && rel.images.length > 0 ? rel.images[0] : rel.image; div.innerHTML = `<div><div class="product" onclick="openProductPage('${rel.id}')"><img src="${mainImage}" style="opacity:1; z-index:1;"><div class="overlay"><button class="overlay-btn" style="background:rgba(0,0,0,0.8); color:#d4af37;">View</button></div></div><h4 style="font-size:16px; font-family:'Playfair Display', serif; margin-top:15px; font-weight:500;">${rel.name}</h4><div class="item-price" style="font-size:14px;">${calculatePrice(rel)}</div></div>`; relatedContainer.appendChild(div); }); }

    document.getElementById('productPage').classList.add('active'); document.body.style.overflow = 'hidden';
}
function closeProductPage() { document.getElementById('productPage').classList.remove('active'); document.body.style.overflow = 'auto'; }

let feedbackShown = false;
window.history.pushState("prevent-back", null, "");
window.addEventListener("popstate", function (event) { const activeUser = localSession.getActiveUser(); const isAdmin = activeUser && (activeUser.role === 'admin' || activeUser.role === 'staff'); if (!feedbackShown && !isAdmin) { openModalWithAnim('feedbackModal'); feedbackShown = true; window.history.pushState("prevent-back", null, ""); } });
document.addEventListener("mouseleave", function(e) { const activeUser = localSession.getActiveUser(); const isAdmin = activeUser && (activeUser.role === 'admin' || activeUser.role === 'staff'); if (e.clientY < 10 && !feedbackShown && !isAdmin) { openModalWithAnim('feedbackModal'); feedbackShown = true; } });