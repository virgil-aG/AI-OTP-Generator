# Quick Start Guide

## Prerequisites

Before running the application, ensure you have:

1. **Node.js** (v16 or higher) installed
2. **MongoDB** running locally or have a remote MongoDB URI

## Step-by-Step Setup

### 1. Start MongoDB

If using local MongoDB:
```bash
# macOS (with Homebrew)
brew services start mongodb-community

# Linux
sudo systemctl start mongod

# Windows
net start MongoDB
```

### 2. Setup Backend

```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Create .env file
cat > .env << EOF
PORT=5000
MONGODB_URI=mongodb://localhost:27017/otp-payment
NODE_ENV=development
EOF

# Start the server
npm start
```

Backend will be available at: `http://localhost:5000`

### 3. Setup Frontend (in a new terminal)

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Create .env file
echo "REACT_APP_API_URL=http://localhost:5000" > .env

# Start the React app
npm start
```

Frontend will be available at: `http://localhost:3000`

## Testing the Application

1. Open your browser to `http://localhost:3000`
2. You'll be redirected to `/payment`
3. The system will:
   - Generate a unique session ID
   - Establish SSE connection
   - Request an OTP
   - Display the 6-digit code
   - Auto-submit for verification
   - Redirect to success page

## Testing Rate Limiting

To test the rate limiting feature:

1. Modify the frontend code to submit an incorrect OTP
2. Try 3 times - you'll be locked out for 5 minutes
3. The system will display the lockout message

## Troubleshooting

### MongoDB Connection Error
```
Error: MongoNetworkError: connect ECONNREFUSED 127.0.0.1:27017
```

**Solution**: Ensure MongoDB is running:
```bash
# Check if MongoDB is running
ps aux | grep mongod

# Start MongoDB if not running
brew services start mongodb-community  # macOS
sudo systemctl start mongod            # Linux
```

### Port Already in Use
```
Error: listen EADDRINUSE: address already in use :::5000
```

**Solution**: Either kill the process or change the port in `.env`:
```bash
# Find and kill the process
lsof -ti:5000 | xargs kill -9

# Or change PORT in backend/.env
PORT=5001
```

### CORS Errors

The backend is configured with CORS enabled. If you still see CORS errors:
- Ensure both servers are running
- Check that frontend proxy is configured correctly
- Verify `REACT_APP_API_URL` in frontend `.env`

## Development Mode

For automatic server restarts during development:

**Backend:**
```bash
cd backend
npm run dev  # Uses nodemon
```

**Frontend:**
```bash
cd frontend
npm start  # Already has hot-reload
```

## API Testing with curl

Test the backend independently:

```bash
# Health check
curl http://localhost:5000/api/health

# Request OTP
curl -X POST http://localhost:5000/api/payment/request-otp \
  -H "Content-Type: application/json" \
  -d '{"sessionId":"test_123","amount":99.99}'

# Verify OTP
curl -X POST http://localhost:5000/api/otp/verify \
  -H "Content-Type: application/json" \
  -d '{"sessionId":"test_123","code":"123456"}'
```

## Project Structure at a Glance

```
OTP-Generator/
├── backend/              # Express API + SSE
│   ├── config/
│   ├── models/
│   ├── services/
│   ├── server.js
│   └── package.json
├── frontend/            # React UI
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── App.jsx
│   └── package.json
└── README.md
```

## Next Steps

- Read the full [README.md](README.md) for detailed documentation
- Review the [OTP-Prompt.md](OTP-Prompt.md) for the original specifications
- Explore the code to understand SSE implementation
- Test rate limiting and security features
- Customize the UI styling as needed

## Key Features Implemented

✅ Real-time OTP delivery via Server-Sent Events  
✅ 6-digit OTP generation with 5-minute expiration  
✅ Auto-submission of received codes  
✅ Rate limiting (3 attempts per 5 minutes)  
✅ MongoDB persistence with TTL indexes  
✅ Responsive, modern UI  
✅ Comprehensive error handling  
✅ Session-based security  

Enjoy building with the OTP Payment Verification System! 🚀

