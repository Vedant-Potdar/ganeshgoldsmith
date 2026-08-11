const express = require('express');
const router = express.Router();
const Product = require('../models/Product');

// GET all products (Your frontend will call this when the page loads)
router.get('/', async (req, res) => {
    try {
        const products = await Product.find().sort({ createdAt: -1 });
        res.json(products);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// POST a new product (Your Admin Dashboard will call this)
router.post('/', async (req, res) => {
    const product = new Product({
        name: req.body.name,
        category: req.body.category,
        weight: req.body.weight,
        price: req.body.price,
        image: req.body.image,
        isFeatured: req.body.isFeatured
    });

    try {
        const newProduct = await product.save();
        res.status(201).json(newProduct);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;