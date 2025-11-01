import React, { useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { requestOTP, verifyOTP, createSSEConnection } from '../services/api';
import './PaymentConfirmation.css';

// Generate a unique session ID
const generateSessionId = () => {
  return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
};

const PaymentConfirmation = () => {
  const navigate = useNavigate();
  const [sessionId] = useState(generateSessionId());
  const [amount, setAmount] = useState(''); // Controlled input for payment amount
  const [otpCode, setOtpCode] = useState(''); // OTP received from SSE (display only)
  const [manualOtp, setManualOtp] = useState(''); // User's manual OTP input
  const [status, setStatus] = useState('idle'); // idle, requesting, waiting, received, verifying, success, error
  const [error, setError] = useState('');
  const [remainingAttempts, setRemainingAttempts] = useState(3);
  const [isLocked, setIsLocked] = useState(false);
  const [lockoutMessage, setLockoutMessage] = useState('');
  const eventSourceRef = useRef(null);
  const mountedRef = useRef(true);

  // Handle manual OTP verification (triggered by "Verify OTP" button)
  const handleVerifyOTP = useCallback(async () => {
    // Validate manual OTP input
    if (!manualOtp || manualOtp.length !== 6) {
      setError('Please enter a valid 6-digit OTP');
      return;
    }

    try {
      setStatus('verifying');
      setError('');

      const result = await verifyOTP(sessionId, manualOtp);

      if (result.success) {
        setStatus('success');
        
        console.log(`[Payment Verified] Amount: ₱${result.data.amount || parseFloat(amount)} | Session: ${sessionId}`);
        
        // Close SSE connection
        if (eventSourceRef.current) {
          eventSourceRef.current.close();
        }

        // Navigate to success page with transaction details
        setTimeout(() => {
          navigate('/success', { 
            state: { 
              amount: result.data.amount || parseFloat(amount),
              sessionId,
              transactionStatus: result.data.transactionStatus || 'COMPLETED',
              timestamp: result.data.timestamp || new Date().toISOString()
            } 
          });
        }, 1000);
      } else {
        // Handle verification failure
        const { data, status: httpStatus } = result;

        if (httpStatus === 429 || data.errorCode === 'TOO_MANY_ATTEMPTS') {
          setIsLocked(true);
          setLockoutMessage(data.error);
          setStatus('locked');
          setRemainingAttempts(0);
          
          // Close SSE connection
          if (eventSourceRef.current) {
            eventSourceRef.current.close();
          }
        } else {
          setError(data.error || 'Verification failed');
          setStatus('received'); // Return to received state so user can try again
          
          if (data.remainingAttempts !== undefined) {
            setRemainingAttempts(data.remainingAttempts);
          }
        }
      }
    } catch (err) {
      console.error('Verification error:', err);
      setError(err.message || 'Failed to verify OTP');
      setStatus('received'); // Return to received state
    }
  }, [sessionId, manualOtp, amount, navigate]);

  // Handle "Request OTP" button click
  const handleRequestOTP = async () => {
    // Validate amount
    const parsedAmount = parseFloat(amount);
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid payment amount');
      setStatus('error');
      return;
    }

    try {
      setError('');
      setOtpCode('');
      
      // Establish SSE connection first
      const eventSource = createSSEConnection(sessionId, {
        onConnected: (data) => {
          console.log('SSE connected:', data);
          setStatus('connected');
        },
        onOTP: (data) => {
          console.log('OTP received via SSE:', data);
          setOtpCode(data.code);
          setStatus('received');
          // Note: Auto-submission removed - user must manually enter and verify
        },
        onVerified: (data) => {
          console.log('Payment verified via SSE:', data);
        },
        onLocked: (data) => {
          console.log('Session locked via SSE:', data);
          setIsLocked(true);
          setLockoutMessage(data.error);
          setStatus('locked');
        },
        onError: (error) => {
          console.error('SSE error:', error);
          setError('Connection error. Please refresh and try again.');
          setStatus('error');
        }
      });

      eventSourceRef.current = eventSource;

      // Request OTP generation
      setStatus('requesting');
      await requestOTP(sessionId, parsedAmount);
      setStatus('waiting');
    } catch (err) {
      console.error('Request OTP error:', err);
      
      if (err.message && err.message.includes('Too many attempts')) {
        setIsLocked(true);
        setLockoutMessage(err.message);
        setStatus('locked');
      } else {
        setError(err.message || 'Failed to request OTP');
        setStatus('error');
      }
    }
  };

  // Handle amount input change
  const handleAmountChange = (e) => {
    const value = e.target.value;
    // Allow only numbers and decimal point
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      setAmount(value);
    }
  };

  // Handle manual OTP input change
  const handleManualOtpChange = (e) => {
    const value = e.target.value;
    // Allow only digits, max 6 characters
    if (value === '' || /^\d{0,6}$/.test(value)) {
      setManualOtp(value);
    }
  };

  const renderStatusMessage = () => {
    switch (status) {
      case 'idle':
        return <p className="status-message">Enter payment amount to request OTP verification</p>;
      case 'requesting':
        return <p className="status-message">Requesting verification code...</p>;
      case 'connected':
        return <p className="status-message">Connected. Waiting for code...</p>;
      case 'waiting':
        return <p className="status-message">Generating verification code...</p>;
      case 'received':
        return <p className="status-message success">Code received! Enter it below to verify.</p>;
      case 'verifying':
        return <p className="status-message">Verifying code...</p>;
      case 'success':
        return <p className="status-message success">Payment verified successfully!</p>;
      case 'locked':
        return <p className="status-message error">{lockoutMessage}</p>;
      case 'error':
        return <p className="status-message error">{error}</p>;
      default:
        return null;
    }
  };

  return (
    <div className="payment-confirmation-container">
      <div className="payment-card">
        <div className="payment-header">
          <h1>Payment Verification</h1>
          {amount && parseFloat(amount) > 0 && (
            <p className="payment-amount">₱{parseFloat(amount).toFixed(2)}</p>
          )}
        </div>

        <div className="payment-body">
          {/* Payment Amount Input - Only show if OTP not yet requested */}
          {status === 'idle' && !isLocked && (
            <div className="amount-input-section">
              <label htmlFor="amount" className="amount-label">
                Payment Amount (₱)
              </label>
              <input
                id="amount"
                type="text"
                inputMode="decimal"
                className="amount-input"
                value={amount}
                onChange={handleAmountChange}
                placeholder="0.00"
                disabled={isLocked}
              />
              <button 
                className="btn-request-otp"
                onClick={handleRequestOTP}
                disabled={!amount || parseFloat(amount) <= 0}
              >
                Request OTP
              </button>
            </div>
          )}

          {renderStatusMessage()}

          {status !== 'idle' && !isLocked && status !== 'error' && status !== 'success' && (
            <div className="attempts-counter">
              <p>Remaining attempts: <strong>{remainingAttempts}</strong></p>
            </div>
          )}

          {otpCode && status !== 'locked' && status !== 'success' && (
            <div className="otp-display">
              <p className="otp-label">Verification Code (Display Only):</p>
              <div className="otp-code">{otpCode}</div>
              <p className="otp-info">Please enter this code below to verify</p>
            </div>
          )}

          {/* Manual OTP Entry Section - Visible after requesting, enabled only after OTP received */}
          {status !== 'idle' && status !== 'success' && !isLocked && (
            <div className="manual-otp-section">
              <label htmlFor="manualOtp" className="manual-otp-label">
                Enter OTP
              </label>
              <input
                id="manualOtp"
                type="text"
                inputMode="numeric"
                className="manual-otp-input"
                value={manualOtp}
                onChange={handleManualOtpChange}
                placeholder="000000"
                maxLength={6}
                disabled={!otpCode}
                autoFocus={!!otpCode}
              />
              {!otpCode && (
                <p className="otp-waiting-message">Waiting for OTP to be delivered...</p>
              )}
              <button 
                className="btn-verify-otp"
                onClick={handleVerifyOTP}
                disabled={!otpCode || manualOtp.length !== 6}
              >
                Verify OTP
              </button>
            </div>
          )}

          {isLocked && (
            <div className="locked-notice">
              <div className="locked-icon">🔒</div>
              <p>Your session has been locked due to too many failed attempts.</p>
              <p>Please try again later.</p>
            </div>
          )}

          {status === 'success' && (
            <div className="success-animation">
              <div className="checkmark">✓</div>
              <p>Redirecting to confirmation...</p>
            </div>
          )}
        </div>

        <div className="payment-footer">
          <p className="security-notice">
            🔒 Secure payment verification system
          </p>
          <p className="session-id">Session: {sessionId.substring(0, 20)}...</p>
        </div>
      </div>
    </div>
  );
};

export default PaymentConfirmation;

