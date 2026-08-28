/**
 * Simple HTTP Server for Testing Phishing Detection
 * Serves a test phishing page to verify content analysis
 */

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.TEST_SERVER_PORT || 3002;

// Serve static files
app.use(express.static(__dirname));

// Serve the test phishing page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'test-phishing-page.html'));
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'Test phishing server running',
    timestamp: new Date().toISOString()
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🧪 Test Phishing Server running on port ${PORT}`);
  console.log(`🔗 Test URL: http://localhost:${PORT}/`);
  console.log(`❤️  Health check: http://localhost:${PORT}/health`);
  console.log(`\n📋 This server serves a test phishing page with:`);
  console.log(`   • Urgency keywords (urgent, immediate, expired)`);
  console.log(`   • Phishing phrases (verify account, security alert)`);
  console.log(`   • Login form with sensitive fields`);
  console.log(`   • Brand impersonation (PayPal logo)`);
  console.log(`   • Suspicious patterns (SSN, credit card)`);
});

export default app;
