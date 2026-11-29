/**
 * server.js
 * Zero-dependency Node.js HTTP server serving static assets from public/
 * and exposing a JSON API backed by data/*.json via lib/jsonStore.js.
 */

'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { readJson, appendJsonArray } = require('./lib/jsonStore');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const MAX_BODY_BYTES = 16 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

/**
 * Sends a JSON HTTP response with security and caching headers.
 */
function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  res.end(body);
}

/**
 * Reads and parses a JSON request body within MAX_BODY_BYTES.
 */
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const contentType = String(req.headers['content-type'] || '');
    if (!contentType.toLowerCase().includes('application/json')) {
      const err = new Error('Content-Type must be application/json');
      err.statusCode = 415;
      reject(err);
      return;
    }

    let size = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        const err = new Error('Request payload too large');
        err.statusCode = 413;
        req.destroy(err);
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const err = new Error('Malformed JSON payload');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', (err) => reject(err));
  });
}

/**
 * Validates and normalizes contact form input.
 */
function validateContactPayload(body) {
  if (!body || typeof body !== 'object') {
    return { error: 'Invalid request payload.' };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (name.length < 2 || name.length > 100) {
    return { error: 'Please provide your name (2–100 characters).' };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(email) || email.length > 160) {
    return { error: 'Please provide a valid email address.' };
  }
  if (subject.length > 140) {
    return { error: 'Subject must be 140 characters or fewer.' };
  }
  if (message.length < 10 || message.length > 2000) {
    return { error: 'Please write a message between 10 and 2000 characters.' };
  }

  return {
    data: {
      id: crypto.randomUUID(),
      name,
      email,
      subject: subject || 'Portfolio Inquiry',
      message,
      createdAt: new Date().toISOString()
    }
  };
}

/**
 * Resolves and serves static files from public/ safely.
 */
async function serveStatic(req, res, pathname) {
  let cleanPath;
  try {
    cleanPath = decodeURIComponent(pathname);
  } catch {
    sendJson(res, 400, { error: 'Invalid URL encoding.' });
    return;
  }

  const relativePath = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(PUBLIC_DIR, relativePath);

  if (!resolvedPath.startsWith(PUBLIC_DIR + path.sep) && resolvedPath !== PUBLIC_DIR) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  try {
    const stat = await fs.stat(resolvedPath);
    const targetFile = stat.isDirectory() ? path.join(resolvedPath, 'index.html') : resolvedPath;
    const ext = path.extname(targetFile).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const fileBuffer = await fs.readFile(targetFile);

    res.writeHead(200, {
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : fileBuffer);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      sendJson(res, 404, { error: 'Resource not found.' });
      return;
    }
    console.error('Static serve error:', err);
    sendJson(res, 500, { error: 'Internal server error.' });
  }
}

/**
 * Main HTTP request router.
 */
async function handleRequest(req, res) {
  const hostHeader = req.headers.host || `localhost:${PORT}`;
  const url = new URL(req.url || '/', `http://${hostHeader}`);
  const { pathname } = url;

  if (pathname === '/api/health' && req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      status: 'healthy',
      timestamp: new Date().toISOString()
    });
    return;
  }

  if (pathname === '/api/profile' && req.method === 'GET') {
    try {
      const profile = await readJson('profile.json');
      sendJson(res, 200, profile);
    } catch (err) {
      console.error('Failed to read profile.json:', err);
      sendJson(res, 500, { error: 'Unable to load portfolio profile data.' });
    }
    return;
  }

  if (pathname === '/api/contact' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const { error, data } = validateContactPayload(body);
      if (error) {
        sendJson(res, 400, { ok: false, error });
        return;
      }
      await appendJsonArray('messages.json', data);
      sendJson(res, 201, {
        ok: true,
        message: 'Thank you! Your message has been saved.',
        entry: {
          id: data.id,
          createdAt: data.createdAt
        }
      });
    } catch (err) {
      const status = err.statusCode || 500;
      sendJson(res, status, {
        ok: false,
        error: status === 500 ? 'Unable to save contact message.' : err.message
      });
    }
    return;
  }

  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'API endpoint not found.' });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  await serveStatic(req, res, pathname);
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((err) => {
    console.error('Unhandled request error:', err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'Internal server error.' });
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Portfolio server running at http://localhost:${PORT}`);
});
