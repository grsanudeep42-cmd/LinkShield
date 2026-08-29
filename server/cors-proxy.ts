/**
 * Enhanced CORS Proxy Server for LinkShield Content Analysis
 * Uses Puppeteer for JavaScript rendering and Cloudflare bypass
 */

import './load-env';
import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import { checkSslCertificate } from './ssl-check';

// Try to import Puppeteer (optional dependency)
let puppeteer: any = null;
let browser: any = null;

try {
  puppeteer = require('puppeteer');
  console.log('[Proxy] ✅ Puppeteer loaded successfully');
} catch (error) {
  console.warn('[Proxy] ⚠️ Puppeteer not available - using regular fetch only');
  console.warn('[Proxy] 💡 Install with: npm install puppeteer --save-dev');
}

const app = express();
const PORT = process.env.PORT || process.env.PROXY_PORT || 3001;

// Enable CORS for all routes
app.use(cors());
app.use(express.json({ limit: '16kb' }));

// Helper delay for Puppeteer (waitForTimeout was removed in Puppeteer v20+)
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Get or create browser instance
async function getBrowser() {
  if (!puppeteer) return null;
  
  if (!browser) {
    try {
      console.log('[Proxy] 🌐 Launching headless browser...');
      browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--disable-gpu',
          '--window-size=1920x1080'
        ]
      });
      console.log('[Proxy] ✅ Browser launched successfully');
    } catch (error) {
      console.error('[Proxy] ❌ Failed to launch browser:', error);
      browser = null;
    }
  }
  return browser;
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  if (browser) {
    await browser.close();
  }
  process.exit(0);
});

// Proxy endpoint for content analysis
app.get('/proxy', async (req, res) => {
  // ====== expandOnly: manually follow redirect chain, return each hop ======
  if (req.query.expandOnly === 'true') {
    const rawUrl = req.query.url;
    if (!rawUrl || typeof rawUrl !== 'string') {
      return res.status(400).json({ finalUrl: null, error: 'url_required' });
    }

    interface RedirectHop {
      url: string;
      status: number;
      safe: boolean;
    }

    const chain: RedirectHop[] = [];
    let currentUrl = rawUrl;
    const maxHops = 10;

    try {
      for (let i = 0; i < maxHops; i++) {
        const response = await fetch(currentUrl, {
          method: 'HEAD',
          redirect: 'manual',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          },
          signal: AbortSignal.timeout(8000),
        });

        chain.push({
          url: currentUrl,
          status: response.status,
          safe: currentUrl.startsWith('https://'),
        });

        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get('location');
          if (!location) break;
          try {
            currentUrl = new URL(location, currentUrl).toString();
          } catch {
            break;
          }
        } else {
          break; // reached final destination
        }
      }

      return res.json({
        finalUrl: currentUrl,
        status: chain[chain.length - 1]?.status ?? 200,
        chain,
        hopCount: Math.max(0, chain.length - 1),
      });
    } catch {
      return res.json({ finalUrl: null, error: 'expansion_failed', chain });
    }
  }
  // ====== end expandOnly ======

  const startTime = Date.now();
  let page: any = null;
  
  try {
    const { url, useBrowser } = req.query;
    
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'URL parameter is required' });
    }
    
    // Validate URL
    let urlObj: URL;
    try {
      urlObj = new URL(url);
    } catch {
      return res.status(400).json({ error: 'Invalid URL format' });
    }
    
    // Security checks
    if (!['http:', 'https:'].includes(urlObj.protocol)) {
      return res.status(400).json({ error: 'Only HTTP and HTTPS URLs are allowed' });
    }
    
    // Try Puppeteer first if available (default: true)
    const shouldUseBrowser = useBrowser !== 'false' && puppeteer;
    
    if (shouldUseBrowser) {
      try {
        const browserInstance = await getBrowser();
        if (browserInstance) {
          console.log(`[Proxy] 🌐 Fetching with headless browser: ${url}`);
          page = await browserInstance.newPage();
          
          // Set realistic browser headers
          await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
          await page.setViewport({ width: 1920, height: 1080 });
          
          // Navigate to URL
          await page.goto(url, {
            waitUntil: 'domcontentloaded',
            timeout: 30000
          });
          
          // Wait for potential challenges
          await delay(3000);
          
          // Check for challenge pages and wait
          let attempts = 0;
          const maxAttempts = 5;
          
          while (attempts < maxAttempts) {
            const title = await page.title();
            const pageContent = await page.content();
            
            if (title.toLowerCase().includes('just a moment') ||
                title.toLowerCase().includes('checking your browser') ||
                pageContent.toLowerCase().includes('cf-browser-verification')) {
              console.log(`[Proxy] ⏳ Challenge detected (${attempts + 1}/${maxAttempts}), waiting...`);
              await delay(5000);
              attempts++;
            } else {
              break;
            }
          }
          
          // Get final content
          const finalContent = await page.content();
          const finalTitle = await page.title();
          const finalUrl = page.url();
          
          // Get response headers if available
          const response = page.mainFrame()._lastDocumentResponse;
          const headers: Record<string, string> = {};
          if (response) {
            for (const [key, value] of Object.entries(response.headers())) {
              headers[key.toLowerCase()] = String(value);
            }
          }
          
          if (finalContent.length > 1024 * 1024) {
            throw new Error('Content too large');
          }
          
          console.log(`[Proxy] ✅ Browser fetch successful (${finalContent.length} bytes) in ${Date.now() - startTime}ms`);
          await page.close();
          
          return res.json({
            content: finalContent,
            headers,
            finalUrl,
            status: 200,
            statusText: 'OK',
            rendered: true,
            title: finalTitle
          });
        }
      } catch (puppeteerError) {
        console.warn('[Proxy] ⚠️ Puppeteer fetch failed, falling back to node-fetch:', puppeteerError);
        if (page) {
          try {
            await page.close();
          } catch (e) {
            // Ignore close errors
          }
        }
      }
    }
    
    // Fallback to regular fetch
    console.log(`[Proxy] ⬇️ Using regular fetch for: ${url}`);
    
    // Create timeout for fetch
    const fetchController = new AbortController();
    const fetchTimeout = setTimeout(() => fetchController.abort(), 15000);
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache',
      },
      redirect: 'follow',
      signal: fetchController.signal
    });
    
    clearTimeout(fetchTimeout);
    
    if (!response.ok) {
      let errorBody = '';
      try {
        errorBody = await response.text();
      } catch (e) {
        errorBody = 'Unable to read error response';
      }
      
      console.error(`[Proxy] Target site error: ${response.status} ${response.statusText}`, errorBody.substring(0, 200));
      
      return res.status(response.status).json({ 
        error: `Target site returned ${response.status}: ${response.statusText}`,
        details: errorBody.substring(0, 500),
        content: errorBody.substring(0, 10000) // Include some content even on error
      });
    }
    
    const content = await response.text();
    
    if (content.length > 1024 * 1024) {
      return res.status(413).json({ error: 'Content too large' });
    }
    
    // Extract title from content
    const titleMatch = content.match(/<title[^>]*>([^<]*)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : null;
    
    console.log(`[Proxy] ✅ Fetch successful (${content.length} bytes) in ${Date.now() - startTime}ms`);
    
    res.json({
      content,
      headers: Object.fromEntries(response.headers.entries()),
      finalUrl: response.url,
      status: response.status,
      statusText: response.statusText,
      rendered: false,
      title: title
    });
    
  } catch (error) {
    console.error('[Proxy] ❌ Error:', error);
    if (page) {
      try {
        await page.close();
      } catch (e) {
        // Ignore close errors
      }
    }
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

// Real TLS certificate validation
app.get('/api/ssl/validate', async (req, res) => {
  try {
    const hostname = req.query.hostname;
    if (!hostname || typeof hostname !== 'string') {
      return res.status(400).json({ error: 'hostname query parameter is required' });
    }

    if (!/^[a-z0-9.-]+$/i.test(hostname) || hostname.length > 253) {
      return res.status(400).json({ error: 'Invalid hostname' });
    }

    const result = await checkSslCertificate(hostname);
    res.json(result);
  } catch (error) {
    console.error('[Proxy] SSL validate error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'SSL validation failed',
    });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Start server
app.listen(PORT, async () => {
  console.log(`🔗 LinkShield Enhanced Proxy running on port ${PORT}`);
  
  // Try to launch browser on startup
  if (puppeteer) {
    try {
      await getBrowser();
      console.log('🌐 JavaScript rendering: ENABLED (Puppeteer)');
    } catch (error) {
      console.warn('⚠️ JavaScript rendering: DISABLED (Puppeteer failed to launch)');
    }
  } else {
    console.warn('⚠️ JavaScript rendering: DISABLED (Puppeteer not installed)');
    console.warn('💡 Install Puppeteer for full content scraping: npm install puppeteer --save-dev');
  }
  
  console.log(`📡 Proxy endpoint: http://localhost:${PORT}/proxy?url=<target_url>`);
  console.log(`🔐 SSL endpoint: GET http://localhost:${PORT}/api/ssl/validate?hostname=<host>`);
  console.log(`❤️  Health check: http://localhost:${PORT}/health`);
  console.log(`💡 Use ?useBrowser=false to disable JavaScript rendering`);
});

export default app;
