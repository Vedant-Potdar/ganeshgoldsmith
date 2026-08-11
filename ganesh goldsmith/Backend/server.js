const express = require('express');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');

const app = express();

// --- Middleware setup ---
// Parse standard form data (for login/register)
app.use(express.urlencoded({ extended: true })); 
// Serve the index.html file and the uploaded images
app.use(express.static(__dirname)); 
app.use('/uploads', express.static('uploads'));

// --- Setup File Uploads (Multer) ---
// This tells the server to save images in a folder named 'uploads'
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/');
    },
    filename: function (req, file, cb) {
        // Renames file to ensure it is unique: "1691234567-myimage.jpg"
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// --- Mock Databases (Replace these with a real database later) ---
const usersDB = []; 
const productsDB = [];


// ==========================================
// 1. CUSTOMER REGISTRATION
// ==========================================
app.post('/api/register', async (req, res) => {
    const { name, email, password } = req.body;

    // Check if user exists
    const existingUser = usersDB.find(u => u.email === email);
    if (existingUser) {
        return res.send('Error: Email already registered. <a href="/">Go back</a>');
    }

    try {
        // Hash the password securely (10 rounds of salting)
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Save to our mock database
        usersDB.push({ id: Date.now(), name, email, password: hashedPassword });
        
        console.log("Current Users:", usersDB);
        res.send('Account created successfully! <a href="/">Go back and login</a>');
    } catch (error) {
        res.status(500).send('Server error');
    }
});


// ==========================================
// 2. CUSTOMER LOGIN
// ==========================================
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;

    // Find user in database
    const user = usersDB.find(u => u.email === email);
    if (!user) {
        return res.send('Error: User not found. <a href="/">Go back</a>');
    }

    try {
        // Compare the typed password with the securely hashed one
        const match = await bcrypt.compare(password, user.password);
        
        if (match) {
            res.send(`Login successful! Welcome back, ${user.name}. <a href="/">Go back</a>`);
        } else {
            res.send('Error: Incorrect password. <a href="/">Go back</a>');
        }
    } catch (error) {
        res.status(500).send('Server error');
    }
});


// ==========================================
// 3. ADMIN ADD PRODUCT (WITH IMAGE)
// ==========================================
// Note: "upload.single('image')" matches the name="image" in the HTML form
app.post('/api/add-product', upload.single('image'), (req, res) => {
    const { name, price } = req.body;
    const file = req.file;

    if (!file) {
        return res.send('Error: Please upload an image. <a href="/">Go back</a>');
    }

    // Save product details and the new image URL to database
    const newProduct = {
        id: Date.now(),
        name: name,
        price: price,
        imageUrl: `/uploads/${file.filename}`
    };
    
    productsDB.push(newProduct);

    console.log("Current Products:", productsDB);
    res.send(`
        Product added successfully! <br>
        <img src="${newProduct.imageUrl}" width="200" style="margin-top:10px;"><br>
        <a href="/">Go back</a>
    `);
});


// --- Start Server ---
const PORT = 3000;
app.listen(PORT, () => {
    // Make sure the uploads folder exists
    const fs = require('fs');
    if (!fs.existsSync('./uploads')){
        fs.mkdirSync('./uploads');
    }
    console.log(`Server is running! Open http://localhost:${PORT} in your browser.`);
});