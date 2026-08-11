// Pre-loaded placeholder jewelry so the site is never empty
const defaultJewelry = [
    { id: 1, name: "Diamond Solitaire Engagement Ring", image: "https://images.unsplash.com/photo-1605100804763-247f67b2548e?auto=format&fit=crop&w=600&q=80" },
    { id: 2, name: "18k Gold Chain Necklace", image: "https://images.unsplash.com/photo-1599643478514-4a4e0f6fbc26?auto=format&fit=crop&w=600&q=80" },
    { id: 3, name: "Sapphire & Diamond Drop Earrings", image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80" },
    { id: 4, name: "Rose Gold Wedding Band", image: "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=600&q=80" }
];

// LocalStorage Database Helpers
const db = {
    getUsers: () => JSON.parse(localStorage.getItem('users')) || [],
    saveUsers: (users) => localStorage.setItem('users', JSON.stringify(users)),
    
    getItems: () => {
        let items = JSON.parse(localStorage.getItem('items'));
        // If the database is completely empty, load the default jewelry
        if (!items || items.length === 0) {
            localStorage.setItem('items', JSON.stringify(defaultJewelry));
            return defaultJewelry;
        }
        return items;
    },
    saveItems: (items) => localStorage.setItem('items', JSON.stringify(items)),
    
    getCurrentUser: () => JSON.parse(localStorage.getItem('currentUser')),
    setCurrentUser: (user) => localStorage.setItem('currentUser', JSON.stringify(user)),
    clearCurrentUser: () => localStorage.removeItem('currentUser')
};

// Initialize page
window.onload = () => {
    checkAuthStatus();
    renderCatalog();
    
    // Check if we should show the corner popup
    const currentUser = db.getCurrentUser();
    const popupDismissed = sessionStorage.getItem('popupClosed');
    
    if (!currentUser && !popupDismissed) {
        // Show popup after a 1.5 second delay for a smooth effect
        setTimeout(() => {
            document.getElementById('cornerPopup').classList.remove('hidden');
        }, 1500);
    }
};

// --- POPUP LOGIC ---
function closePopup() {
    document.getElementById('cornerPopup').classList.add('hidden');
    // Save to session storage so it doesn't keep annoying them during this visit
    sessionStorage.setItem('popupClosed', 'true'); 
}

function handlePopupCreate() {
    closePopup();
    openModal();
}

// --- MODAL LOGIC ---
function openModal() {
    document.getElementById('authModal').classList.remove('hidden');
    document.getElementById('authError').innerText = '';
}

function closeModal() {
    document.getElementById('authModal').classList.add('hidden');
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
}

// --- AUTHENTICATION LOGIC ---
function processAuth(action) {
    const userVal = document.getElementById('username').value.trim();
    const passVal = document.getElementById('password').value.trim();
    const isAdmin = document.getElementById('isAdmin').checked;
    const errorDiv = document.getElementById('authError');

    if (!userVal || !passVal) {
        errorDiv.innerText = "Username and password required.";
        return;
    }

    let users = db.getUsers();

    if (action === 'register') {
        if (users.find(u => u.username === userVal)) {
            errorDiv.innerText = "Username exists. Try logging in.";
            return;
        }
        users.push({ username: userVal, password: passVal, role: isAdmin ? 'admin' : 'customer' });
        db.saveUsers(users);
        errorDiv.style.color = "green";
        errorDiv.innerText = "Account created! You can now click Login.";
    } 
    
    else if (action === 'login') {
        const user = users.find(u => u.username === userVal && u.password === passVal);
        if (user) {
            db.setCurrentUser({ username: user.username, role: user.role });
            closeModal();
            checkAuthStatus();
            closePopup(); 
        } else {
            errorDiv.style.color = "red";
            errorDiv.innerText = "Invalid credentials.";
        }
    }
}

function logout() {
    db.clearCurrentUser();
    checkAuthStatus();
}

function checkAuthStatus() {
    const user = db.getCurrentUser();
    
    if (user) {
        document.getElementById('welcomeText').innerText = `Welcome, ${user.username}`;
        document.getElementById('loginBtn').classList.add('hidden');
        document.getElementById('logoutBtn').classList.remove('hidden');
        
        // Admin controls
        if (user.role === 'admin') {
            document.getElementById('adminPanel').classList.remove('hidden');
        } else {
            document.getElementById('adminPanel').classList.add('hidden');
        }
    } else {
        document.getElementById('welcomeText').innerText = '';
        document.getElementById('loginBtn').classList.remove('hidden');
        document.getElementById('logoutBtn').classList.add('hidden');
        document.getElementById('adminPanel').classList.add('hidden');
    }
}

// --- ITEM LOGIC ---
function addItem() {
    const nameInput = document.getElementById('itemName').value.trim();
    const imageInput = document.getElementById('itemImage').files[0];

    if (!nameInput || !imageInput) {
        alert("Please provide a jewelry name and an image.");
        return;
    }

    // Read image and save as Base64 string
    const reader = new FileReader();
    reader.onload = function(e) {
        let items = db.getItems();
        items.unshift({ // unshift puts the newest item at the top of the list
            id: Date.now(),
            name: nameInput,
            image: e.target.result
        });
        db.saveItems(items);
        
        document.getElementById('itemName').value = '';
        document.getElementById('itemImage').value = '';
        renderCatalog();
    };
    reader.readAsDataURL(imageInput);
}

function renderCatalog() {
    const catalog = document.getElementById('catalog');
    const items = db.getItems();
    catalog.innerHTML = '';

    items.forEach(item => {
        const div = document.createElement('div');
        div.className = 'card';
        div.innerHTML = `
            <img src="${item.image}" alt="${item.name}">
            <h3>${item.name}</h3>
        `;
        catalog.appendChild(div);
    });
}