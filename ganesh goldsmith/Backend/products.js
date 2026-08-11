// Replace the hardcoded array logic in script.js with this:

async function fetchProductsFromDatabase() {
    try {
        const response = await fetch('http://localhost:5000/api/products');
        products = await response.json();
        
        // Once data is loaded from the database, render the app
        renderApp(); 
    } catch (error) {
        console.error("Error loading products:", error);
    }
}

// Call this function when the page loads
document.addEventListener('DOMContentLoaded', () => {
    initSlider();
    fetchProductsFromDatabase(); // Fetch real data instead of static data
    togglePaymentDetails();
});