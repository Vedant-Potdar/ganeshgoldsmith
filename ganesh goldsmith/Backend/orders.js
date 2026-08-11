const express = require('express');
const router = express.Router();
const Order = require('../models/Order');

// POST a new order (Your frontend Checkout form will call this)
router.post('/', async (req, res) => {
    const order = new Order({
        customerInfo: req.body.customerInfo,
        paymentMethod: req.body.paymentMethod,
        totalAmount: req.body.totalAmount,
        items: req.body.items
    });

    try {
        const newOrder = await order.save();
        res.status(201).json({ message: "Order placed successfully!", orderId: newOrder._id });
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// GET all orders (For your Admin Dashboard to view incoming sales)
router.get('/', async (req, res) => {
    try {
        const orders = await Order.find().sort({ createdAt: -1 });
        res.json(orders);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;