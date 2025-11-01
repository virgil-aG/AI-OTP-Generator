require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/database');
const otpService = require('./services/otpService');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Store active SSE connections
const sseConnections = new Map();

// Connect to MongoDB
connectDB();

/**
 * SSE Stream Endpoint
 * Establishes a Server-Sent Events connection for real-time OTP delivery
 */
app.get('/api/otp/stream', (req, res) => {
  const { sessionId } = req.query;

  if (!sessionId) {
    return res.status(400).json({ error: 'Session ID is required' });
  }

  // Set headers for SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');

  // Send initial connection message
  res.write(`data: ${JSON.stringify({ type: 'connected', message: 'SSE connection established' })}\n\n`);

  // Store this connection
  sseConnections.set(sessionId, res);

  console.log(`SSE connection established for session: ${sessionId}`);

  // Handle client disconnect
  req.on('close', () => {
    console.log(`SSE connection closed for session: ${sessionId}`);
    sseConnections.delete(sessionId);
  });
});

/**
 * Request OTP Endpoint
 * Generates OTP and sends it via SSE stream
 */
app.post('/api/payment/request-otp', async (req, res) => {
  try {
    const { sessionId, amount } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: 'Session ID is required' });
    }

    // Check if session is locked
    const lockStatus = await otpService.isLocked(sessionId);
    if (lockStatus.locked) {
      return res.status(429).json({
        error: `Too many attempts. Try again in ${Math.ceil(lockStatus.remainingTime / 60)} minutes`,
        errorCode: 'TOO_MANY_ATTEMPTS',
        remainingTime: lockStatus.remainingTime,
        lockedUntil: lockStatus.lockedUntil
      });
    }

    // Generate OTP
    const result = await otpService.generateOTP(sessionId, amount || 0);

    // Send OTP via SSE if connection exists
    const sseConnection = sseConnections.get(sessionId);
    if (sseConnection) {
      sseConnection.write(`data: ${JSON.stringify({ 
        type: 'otp', 
        code: result.code,
        expiresAt: result.expiresAt 
      })}\n\n`);
      console.log(`OTP sent via SSE to session: ${sessionId}`);
    } else {
      console.warn(`No SSE connection found for session: ${sessionId}`);
    }

    res.json({
      success: true,
      message: 'OTP generated and sent',
      expiresAt: result.expiresAt
    });
  } catch (error) {
    console.error('Error requesting OTP:', error);
    res.status(500).json({ error: 'Failed to generate OTP' });
  }
});

/**
 * Verify OTP Endpoint
 * Validates the submitted OTP code with rate limiting
 */
app.post('/api/otp/verify', async (req, res) => {
  try {
    const { sessionId, code } = req.body;

    if (!sessionId || !code) {
      return res.status(400).json({ error: 'Session ID and code are required' });
    }

    const result = await otpService.verifyOTP(sessionId, code);

    if (!result.success) {
      // Determine appropriate status code
      let statusCode = 400;
      if (result.errorCode === 'TOO_MANY_ATTEMPTS') {
        statusCode = 429;
        
        // Close SSE connection on lockout
        const sseConnection = sseConnections.get(sessionId);
        if (sseConnection) {
          sseConnection.write(`data: ${JSON.stringify({ 
            type: 'locked',
            error: result.error,
            remainingTime: result.remainingTime
          })}\n\n`);
          sseConnection.end();
          sseConnections.delete(sessionId);
        }
      } else if (result.errorCode === 'SESSION_NOT_FOUND') {
        statusCode = 404;
      }

      return res.status(statusCode).json(result);
    }

    // Success - close SSE connection
    const sseConnection = sseConnections.get(sessionId);
    if (sseConnection) {
      sseConnection.write(`data: ${JSON.stringify({ 
        type: 'verified',
        message: 'Payment confirmed successfully'
      })}\n\n`);
      sseConnection.end();
      sseConnections.delete(sessionId);
    }

    res.json(result);
  } catch (error) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

/**
 * Health check endpoint
 */
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`SSE endpoint: http://localhost:${PORT}/api/otp/stream`);
});

