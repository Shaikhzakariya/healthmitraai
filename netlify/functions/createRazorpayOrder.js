const Razorpay = require('razorpay');

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

exports.handler = async (event) => {
    if (event.httpMethod !== 'POST') {
        return { 
            statusCode: 405, 
            body: 'Method Not Allowed' 
        };
    }

    try {
        const { plan, durationMonths = 1, amount } = JSON.parse(event.body);

        // Validate inputs
        if (!plan || !amount || amount <= 0) {
            return {
                statusCode: 400,
                body: JSON.stringify({ 
                    success: false, 
                    error: "Invalid plan or amount" 
                })
            };
        }

        const options = {
            amount: amount * 100,           // Convert to paise
            currency: "INR",
            receipt: `receipt_${Date.now()}_${plan}`,
            payment_capture: 1,
            notes: {
                plan: plan,
                durationMonths: durationMonths,
                description: `${plan} Plan - ${durationMonths} Month${durationMonths > 1 ? 's' : ''}`
            }
        };

        const order = await razorpay.orders.create(options);

        return {
            statusCode: 200,
            body: JSON.stringify({
                success: true,
                key: process.env.RAZORPAY_KEY_ID,
                orderId: order.id,
                amount: order.amount,
                currency: order.currency,
                plan: plan,
                durationMonths: durationMonths,
                receipt: order.receipt
            })
        };

    } catch (error) {
        console.error("Razorpay Order Creation Error:", error);
        return {
            statusCode: 500,
            body: JSON.stringify({ 
                success: false, 
                error: error.message 
            })
        };
    }
};