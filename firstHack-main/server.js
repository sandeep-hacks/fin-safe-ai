import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';

const app = express();
app.use(cors());
app.use(express.json());

// ====== STEP 1: PUT YOUR ACTUAL API KEY HERE ======
const OPENAI_API_KEY = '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';
// Example of a real key: 'sk-proj-abc123def456ghi789jkl012...'
// ==================================================

console.log('\n🔍 === DEBUG MODE STARTING ===');
console.log('1. Checking API Key:');
console.log(`   Key exists: ${!!OPENAI_API_KEY}`);
console.log(`   Key length: ${OPENAI_API_KEY?.length || 0} characters`);
console.log(`   Starts with "sk-": ${OPENAI_API_KEY?.startsWith('sk-')}`);
console.log(`   Key preview: ${OPENAI_API_KEY ? OPENAI_API_KEY.substring(0, 20) + '...' : 'NO KEY'}`);

let openai = null;
let openaiStatus = 'NOT_CONFIGURED';

// Try to create OpenAI client
try {
    if (OPENAI_API_KEY && OPENAI_API_KEY.startsWith('sk-')) {
        openai = new OpenAI({
            apiKey: OPENAI_API_KEY
        });
        openaiStatus = 'CLIENT_CREATED';
        console.log('✅ 2. OpenAI client created successfully');
    } else {
        console.log('❌ 2. Invalid API key format');
        console.log('   Key must start with "sk-" and be a valid OpenAI API key');
        openaiStatus = 'INVALID_KEY_FORMAT';
    }
} catch (error) {
    console.log('❌ 2. Error creating OpenAI client:', error.message);
    openaiStatus = `CLIENT_ERROR: ${error.message}`;
}

// Test the API key immediately on startup
async function testOpenAIKey() {
    if (!openai) {
        console.log('⚠️ 3. Skipping API test - no OpenAI client');
        return { success: false, error: 'No OpenAI client' };
    }
    
    console.log('🧪 3. Testing OpenAI API key with a simple call...');
    
    try {
        // Very minimal test to avoid using many tokens
        const testResponse = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: [{ role: "user", content: "Say the word 'SUCCESS' only." }],
            max_tokens: 10,
            temperature: 0.1,
        });
        
        const result = testResponse.choices[0].message.content.trim();
        console.log(`✅ 3. OpenAI test SUCCESSFUL! Response: "${result}"`);
        console.log(`   Model: ${testResponse.model}`);
        console.log(`   Tokens used: ${testResponse.usage?.total_tokens}`);
        
        return { success: true, response: result };
        
    } catch (error) {
        console.log(`❌ 3. OpenAI test FAILED: ${error.message}`);
        
        // Specific error handling
        if (error.message.includes('429') || error.message.includes('quota')) {
            console.log('   → QUOTA ERROR: Your account has no credits or exceeded limits');
            console.log('   → Fix: Add credits at https://platform.openai.com/account/billing');
        } else if (error.message.includes('401') || error.message.includes('Invalid')) {
            console.log('   → AUTH ERROR: Your API key is invalid or expired');
            console.log('   → Fix: Get a new key at https://platform.openai.com/api-keys');
        } else if (error.message.includes('rate limit')) {
            console.log('   → RATE LIMIT: You\'re making too many requests');
            console.log('   → Fix: Wait a minute or check your usage');
        }
        
        return { success: false, error: error.message };
    }
}

// Routes
app.get('/', (req, res) => {
    res.json({
        message: 'Financial Assistant API - DEBUG MODE',
        status: 'running',
        openai: {
            configured: !!openai,
            status: openaiStatus,
            keyLength: OPENAI_API_KEY?.length || 0,
            keyPreview: OPENAI_API_KEY ? OPENAI_API_KEY.substring(0, 10) + '...' : null
        },
        endpoints: {
            chat: 'POST /chat',
            health: 'GET /health',
            test: 'GET /test',
            debug: 'GET /debug'
        }
    });
});

app.get('/health', (req, res) => {
    res.json({ 
        status: 'healthy',
        openaiConfigured: !!openai,
        openaiStatus: openaiStatus,
        timestamp: new Date().toISOString()
    });
});

app.get('/test', (req, res) => {
    res.json({ 
        message: 'Server is working!',
        openaiStatus: openaiStatus
    });
});

app.get('/debug', async (req, res) => {
    const testResult = await testOpenAIKey();
    res.json({
        debug: true,
        timestamp: new Date().toISOString(),
        apiKeyInfo: {
            exists: !!OPENAI_API_KEY,
            length: OPENAI_API_KEY?.length || 0,
            formatValid: OPENAI_API_KEY?.startsWith('sk-'),
            preview: OPENAI_API_KEY ? OPENAI_API_KEY.substring(0, 15) + '...' : null
        },
        openaiStatus: openaiStatus,
        testResult: testResult
    });
});

// Main chat endpoint
app.post('/chat', async (req, res) => {
    console.log('\n📨 Incoming /chat request:', req.body.message?.substring(0, 50));
    console.log('   OpenAI client exists:', !!openai);
    
    try {
        const { message } = req.body;
        
        if (!message || message.trim() === '') {
            return res.status(400).json({ 
                reply: 'Please enter a question.',
                mode: 'error'
            });
        }
        
        // If no OpenAI client, return detailed mock
        if (!openai) {
            console.log('⚠️ Using mock response - no OpenAI client');
            const mockResponse = getMockResponse(message);
            return res.json({ 
                reply: mockResponse,
                mode: 'mock',
                reason: 'OpenAI client not initialized',
                openaiStatus: openaiStatus,
                note: 'Check API key in server.js line 9'
            });
        }
        
        console.log('🤖 Attempting OpenAI API call...');
        
        // Try real OpenAI API
        const completion = await openai.chat.completions.create({
            model: "gpt-4.1-mini-2025-04-14",
            messages: [
                {
                    role: "system",
                    content: "You are a helpful financial advisor. Answer in 2-3 sentences."
                },
                {
                    role: "user",
                    content: message
                }
            ],
            max_tokens: 150,
            temperature: 0.7,
        });
        
        const aiResponse = completion.choices[0].message.content;
        console.log('✅ OpenAI API call successful!');
        
        return res.json({ 
            reply: aiResponse,
            mode: 'ai',
            model: completion.model,
            tokens: completion.usage?.total_tokens
        });
        
    } catch (error) {
        console.error('❌ OpenAI API Error:', error.message);
        
        // Fallback to mock
        const mockResponse = getMockResponse(req.body?.message || '');
        
        return res.json({
            reply: `Error: ${error.message}\n\nAs a fallback, here's some general info:\n${mockResponse}`,
            mode: 'error_fallback',
            error: error.message,
            openaiStatus: openaiStatus
        });
    }
});

// Mock responses
function getMockResponse(query) {
    const lowerQuery = query.toLowerCase();
    
    if (lowerQuery.includes('debit') && lowerQuery.includes('card')) {
        return "A debit card is linked to your bank account. When you use it, money comes directly from your account. It's safer than carrying cash!";
    }
    
    if (lowerQuery.includes('emi') || lowerQuery.includes('loan')) {
        return "EMI is your monthly loan payment. Keep it under 30% of your income for financial safety.";
    }
    
    return "I understand you're asking about financial matters. For real AI advice, please check that your OpenAI API key is correctly configured in the server code.";
}

// Start server
const PORT = 3000;
app.listen(PORT, async () => {
    console.log(`\n🚀 Debug server running on http://localhost:${PORT}`);
    console.log(`🔗 Test endpoints:`);
    console.log(`   • http://localhost:${PORT}/ - Basic info`);
    console.log(`   • http://localhost:${PORT}/debug - Test OpenAI API key`);
    console.log(`   • http://localhost:${PORT}/health - Health check`);
    console.log(`\n📝 To test the chat endpoint:`);
    console.log(`curl -X POST http://localhost:${PORT}/chat \\`);
    console.log(`  -H "Content-Type: application/json" \\`);
    console.log(`  -d '{"message": "What is a debit card?"}'`);
    console.log(`\n=== DEBUG MODE READY ===\n`);
    
    // Run a test immediately on startup
    await testOpenAIKey();
});