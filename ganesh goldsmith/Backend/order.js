const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
    customerInfo: {
        fullName: { type: String, required: true },
        phone: { type: String, required: true },
        address: { type: String, required: true }
    },
    paymentMethod: { type: String, required: true }, // e.g., 'upi', 'card', 'cod'
    totalAmount: { type: Number, required: true },
    items: [{
        productId: { type: String, required: true },
        name: { type: String, required: true },
        quantity: { type: Number, required: true },
        price: { type: Number, required: true }
    }],
    status: { type: String, default: 'Pending' } // Pending, Processing, Shipped, Delivered
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);