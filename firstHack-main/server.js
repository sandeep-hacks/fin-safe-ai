import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync } from 'fs';

// Get current directory for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();

// Configure CORS for your live domain
app.use(cors({
    origin: ['https://fin-safe-ai.onrender.com', 'http://localhost:3000', 'http://localhost:5500']
}));

app.use(express.json());

// ====== SECURE API KEY HANDLING ======
// This reads from Render's environment variables
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
let openai = null;

console.log('\n🚀 FinSafe AI Production Server Starting...');
console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
console.log(`🔐 OpenAI Key configured: ${!!OPENAI_API_KEY}`);

// Try to initialize OpenAI only if key exists
if (OPENAI_API_KEY && OPENAI_API_KEY.startsWith('sk-')) {
    try {
        const { default: OpenAI } = await import('openai');
        openai = new OpenAI({
            apiKey: OPENAI_API_KEY
        });
        console.log('✅ OpenAI client created');
    } catch (error) {
        console.log('⚠️ OpenAI client creation failed:', error.message);
    }
} else {
    console.log('⚠️ Using enhanced mock responses');
}

// ====== SERVE YOUR WEBSITE FILES ======
// Serve static files (HTML, CSS, JS, images)
app.use(express.static(join(__dirname, 'public')));

// ====== API ROUTES ======
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'healthy',
        server: 'FinSafe AI',
        timestamp: new Date().toISOString(),
        url: 'https://fin-safe-ai.onrender.com',
        openai: openai ? 'configured' : 'mock_mode'
    });
});

app.get('/api/info', (req, res) => {
    res.json({
        name: 'FinSafe AI',
        description: 'AI Financial Safety Assistant for Students',
        version: '1.0.0',
        features: ['Decision Checker', 'Scam Detector', 'Financial Advisor'],
        endpoints: {
            chat: 'POST /api/chat',
            health: 'GET /api/health',
            info: 'GET /api/info'
        }
    });
});

// Main chat endpoint
app.post('/api/chat', async (req, res) => {
    try {
        const { message } = req.body;
        
        if (!message || message.trim() === '') {
            return res.status(400).json({ 
                reply: 'Please enter a question.',
                mode: 'error'
            });
        }
        
        console.log(`💬 Chat request: "${message.substring(0, 50)}..."`);
        
        // Try OpenAI if available
        if (openai) {
            try {
                const completion = await openai.chat.completions.create({
                    model: "gpt-3.5-turbo",
                    messages: [
                        {
                            role: "system",
                            content: `You are FinSafe AI, a helpful financial advisor for Indian students and young professionals.
                            Provide practical, actionable advice in simple English.
                            Focus on Indian context (use ₹ for currency).
                            Keep responses under 200 words.
                            Include specific examples when helpful.
                            Format with clear paragraphs.`
                        },
                        {
                            role: "user",
                            content: message
                        }
                    ],
                    max_tokens: 250,
                    temperature: 0.7,
                });
                
                const aiResponse = completion.choices[0].message.content;
                
                return res.json({ 
                    reply: aiResponse,
                    mode: 'ai',
                    model: completion.model,
                    tokens: completion.usage?.total_tokens
                });
                
            } catch (openaiError) {
                console.log('❌ OpenAI error, using mock:', openaiError.message);
                // Fall through to mock response
            }
        }
        
        // Use enhanced mock response
        const mockResponse = getEnhancedMockResponse(message);
        
        return res.json({ 
            reply: mockResponse,
            mode: 'enhanced_mock',
            note: 'Providing detailed financial guidance from our knowledge base.'
        });
        
    } catch (error) {
        console.error('❌ Server error:', error.message);
        return res.json({
            reply: getEnhancedMockResponse(req.body?.message || 'Error occurred'),
            mode: 'fallback',
            error: 'Server error occurred'
        });
    }
});

// ====== ENHANCED MOCK RESPONSES ======
function getEnhancedMockResponse(query) {
    const lowerQuery = query.toLowerCase();
    
    // Financial Education
    if (lowerQuery.includes('debit') && lowerQuery.includes('card')) {
        return `💳 **Debit Card**\n\nA debit card is linked directly to your bank account. When you make a purchase, money comes immediately from your account.\n\n✅ **For Students:**\n• Safer than carrying cash\n• Helps control spending (can't spend more than you have)\n• Use for online/offline payments\n• Keep your PIN secret!\n\n📱 **Tip:** Track all transactions via your bank's mobile app.`;
    }
    
    if (lowerQuery.includes('emi') || lowerQuery.includes('loan')) {
        return `📋 **EMI (Equated Monthly Installment)**\n\nEMI is your fixed monthly loan payment that includes both principal and interest.\n\n💡 **Smart Rules:**\n• Keep total EMIs below 30% of your monthly income\n• Example: ₹30,000 salary → ₹9,000 max EMI\n• Use online EMI calculators before committing\n• Consider longer tenure for lower EMIs (but higher total interest)\n\n🔢 **Example:** ₹1,00,000 loan at 12% for 3 years = ₹3,321/month`;
    }
    
    if (lowerQuery.includes('credit card')) {
        return `💳 **Credit Cards**\n\nCredit cards let you borrow money up to a limit. Interest rates in India range from 18-42% annually.\n\n✅ **Pros:** Build credit history, rewards, emergency funds\n❌ **Cons:** High interest, easy to overspend, debt risk\n\n🛡️ **Safety Rules:**\n1. Pay FULL balance by due date\n2. Set spending limit to 50% of credit limit\n3. Never share CVV or OTP with anyone\n4. Monitor via bank app weekly\n5. Report lost cards immediately`;
    }
    
    if (lowerQuery.includes('scam') || lowerQuery.includes('fraud')) {
        return `⚠️ **Common Financial Scams**\n\n1. **Fake Job Offers:** "Pay registration fee for work-from-home"\n2. **Scholarship Fraud:** "Processing fee for guaranteed scholarship"\n3. **Bank Phishing:** "Your account is blocked, click link to verify"\n4. **Investment Scams:** "Double your money in 30 days"\n\n🛡️ **Protection Guide:**\n• Never share OTP/PIN with anyone\n• Verify offers via official college/bank channels\n• Check website URL (https:// and padlock icon)\n• Use UPI for payments (more secure)\n• Report scams to cybercrime.gov.in`;
    }
    
    if (lowerQuery.includes('save') || lowerQuery.includes('budget')) {
        return `💰 **Simple Budgeting for Students**\n\n📊 **50-30-20 Rule (Monthly):**\n• 50% Needs: Rent, food, transport, bills\n• 30% Wants: Movies, eating out, shopping\n• 20% Savings: Emergency fund, investments\n\n💡 **Practical Tips:**\n1. Track expenses for 1 month (use Notes app)\n2. Cook 4 days/week, eat out 3 days\n3. Use public transport or carpool\n4. Share subscriptions (Netflix, Spotify)\n5. Buy second-hand textbooks\n\n🎯 **Goal:** Start by saving ₹500-1000/month consistently`;
    }
    
    if (lowerQuery.includes('investment') || lowerQuery.includes('invest')) {
        return `📈 **First Investments for Students**\n\n**Beginner Options:**\n1. **Recurring Deposit:** ₹500+/month, safe, 5-7% returns\n2. **Mutual Fund SIP:** ₹500+/month, long-term growth\n3. **PPF (Public Provident Fund):** ₹500+/year, tax-free, 15-year lock-in\n4. **Digital Gold:** ₹100+ purchases, easy to start\n\n⚠️ **Important Rules:**\n• Start with small amounts\n• Never invest in "get rich quick" schemes\n• Understand what you're investing in\n• Diversify across 2-3 options`;
    }
    
    // Default response
    return `🤔 I understand you're asking about: "${query}"\n\nI can help with:\n• EMI & loans\n• Credit cards & debit cards\n• Scam prevention\n• Saving & budgeting\n• First investments\n\n💡 **General advice for students:** Start tracking your expenses today, save at least 10% of any money you receive, and avoid taking on debt unless absolutely necessary for education.`;
}

// ====== CATCH-ALL ROUTE ======
// This ensures your single-page app works
app.get('*', (req, res) => {
    try {
        const htmlPath = join(__dirname, 'public', 'index.html');
        const htmlContent = readFileSync(htmlPath, 'utf8');
        res.send(htmlContent);
    } catch (error) {
        res.send(`
            <html>
                <head><title>FinSafe AI</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f9fafb; }
                    .container { max-width: 600px; margin: 50px auto; text-align: center; background: white; padding: 40px; border-radius: 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
                    h1 { color: #2563eb; }
                    a { color: #2563eb; text-decoration: none; font-weight: 600; }
                    ul { list-style: none; padding: 0; }
                    li { margin: 10px 0; }
                </style>
                </head>
                <body>
                    <div class="container">
                        <h1>🚀 FinSafe AI</h1>
                        <p>Your financial safety assistant is running!</p>
                        <p><a href="/">Click here to refresh and see the full website</a></p>
                        <p>API Endpoints:</p>
                        <ul>
                            <li><a href="/api/health">/api/health</a> - Health check</li>
                            <li><a href="/api/info">/api/info</a> - API information</li>
                        </ul>
                        <p style="margin-top: 30px; color: #666; font-size: 14px;">
                            If you see this page, your frontend files (index.html) might not be in the 'public' folder.
                        </p>
                    </div>
                </body>
            </html>
        `);
    }
});

// ====== START SERVER ======
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`\n✅ Server running on port ${PORT}`);
    console.log(`🌐 Your Website: https://fin-safe-ai.onrender.com`);
    console.log(`📊 Health Check: https://fin-safe-ai.onrender.com/api/health`);
    console.log(`🤖 API Info: https://fin-safe-ai.onrender.com/api/info`);
    console.log(`\n📱 Open https://fin-safe-ai.onrender.com in your browser!`);
    console.log(`\n⚡ Production server ready!`);
});