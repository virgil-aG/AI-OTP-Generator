# OTP Payment Verification System

A secure, real-time One-Time Password (OTP) verification system for payment confirmation using Server-Sent Events (SSE).

## Features

- **Real-time OTP Delivery**: Uses Server-Sent Events (SSE) for instant code delivery
- **Automatic Verification**: Frontend auto-submits received OTP codes
- **Rate Limiting**: Maximum 3 invalid attempts per 5-minute window
- **Session Security**: Locks accounts after failed attempts
- **MongoDB Persistence**: Secure storage with TTL indexes
- **Modern UI**: Beautiful, responsive React interface

## Technology Stack

- **Backend**: Node.js, Express, MongoDB (Mongoose)
- **Frontend**: React, React Router
- **Communication**: REST API + Server-Sent Events (SSE)

## Project Structure

```
/backend
  /config
    - database.js          # MongoDB connection
  /models
    - OTP.js              # Mongoose OTP schema with TTL
  /services
    - otpService.js       # Core OTP logic and rate limiting
  - server.js             # Express server with SSE endpoints
  - package.json

/frontend
  /public
    - index.html
  /src
    /components
      - PaymentConfirmation.jsx    # Main payment flow component
      - PaymentConfirmation.css
    /pages
      - SuccessPage.jsx            # Success confirmation page
      - SuccessPage.css
    /services
      - api.js                     # API client and SSE handler
    - App.jsx                      # Routing setup
    - App.css
    - index.js
    - index.css
  - package.json
```

## Setup Instructions

### Prerequisites

- Node.js (v16 or higher)
- MongoDB (running locally or remote URI)

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file based on `.env.example`:
```bash
cp .env.example .env
```

4. Update `.env` with your MongoDB URI:
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/otp-payment
NODE_ENV=development
```

5. Start the backend server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

The backend will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm start
```

The frontend will run on `http://localhost:3000`

## How It Works

### Payment Flow

1. **Initialization**: User lands on the payment page with a unique session ID
2. **SSE Connection**: Frontend establishes a Server-Sent Events connection
3. **OTP Request**: Frontend requests OTP generation via REST API
4. **Real-time Delivery**: Backend generates a 6-digit OTP and sends it via SSE
5. **Display**: Frontend displays the received OTP code
6. **Auto-Submit**: Frontend automatically submits the OTP for verification
7. **Verification**: Backend validates the code against stored data
8. **Success**: On successful verification, user is redirected to success page

### Security Features

#### Rate Limiting
- Maximum **3 invalid attempts** per session
- **5-minute** lockout period after exceeding attempts
- Attempt counter tracked in MongoDB
- SSE connection closed on lockout

#### OTP Expiration
- Each OTP expires after **5 minutes**
- MongoDB TTL index automatically removes expired codes
- Expired codes are rejected during verification

#### Session Management
- Unique session IDs for each payment
- One-time use codes (marked as verified after use)
- Secure storage in MongoDB

## API Endpoints

### GET `/api/otp/stream?sessionId={sessionId}`
Establishes SSE connection for real-time OTP delivery

**Response**: SSE stream with events:
- `connected`: Connection established
- `otp`: OTP code delivered
- `verified`: Payment confirmed
- `locked`: Session locked due to attempts

### POST `/api/payment/request-otp`
Request OTP generation for payment

**Body**:
```json
{
  "sessionId": "session_123",
  "amount": 99.99
}
```

**Response**:
```json
{
  "success": true,
  "message": "OTP generated and sent",
  "expiresAt": "2025-11-01T12:05:00Z"
}
```

### POST `/api/otp/verify`
Verify submitted OTP code

**Body**:
```json
{
  "sessionId": "session_123",
  "code": "123456"
}
```

**Success Response**:
```json
{
  "success": true,
  "message": "OTP verified successfully",
  "amount": 99.99
}
```

**Error Response**:
```json
{
  "success": false,
  "error": "Invalid code",
  "errorCode": "INVALID_CODE",
  "remainingAttempts": 2
}
```

## Testing Checklist

- [ ] SSE connection establishes successfully
- [ ] OTP is received in real-time via SSE
- [ ] OTP displays correctly in UI
- [ ] Auto-submission works after receiving OTP
- [ ] Valid OTP verification succeeds
- [ ] Invalid OTP shows error message
- [ ] Attempt counter decrements correctly
- [ ] Rate limiting triggers after 3 failed attempts
- [ ] Lockout message displays with remaining time
- [ ] SSE connection closes on lockout
- [ ] Expired OTPs are rejected
- [ ] Success page displays after verification
- [ ] MongoDB TTL removes expired documents

## Error Codes

- `SESSION_NOT_FOUND`: Session doesn't exist
- `INVALID_CODE`: OTP code doesn't match
- `CODE_EXPIRED`: OTP has expired (>5 minutes)
- `TOO_MANY_ATTEMPTS`: Rate limit exceeded (≥3 attempts)
- `ALREADY_VERIFIED`: OTP already used

## Development Notes

- Backend uses in-memory Map for SSE connection management
- Frontend proxy configured for local development
- MongoDB indexes automatically handle OTP expiration
- Rate limiting persists across server restarts (stored in DB)

## Future Enhancements

- Email/SMS OTP delivery
- Multi-factor authentication
- Payment gateway integration
- Transaction history
- Admin dashboard
- Webhook notifications

## License

ISC

