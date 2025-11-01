import React, { useState, useCallback, useRef, useEffect } from 'react';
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
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [otpExpiresAt, setOtpExpiresAt] = useState(null);
  const [otpExpired, setOtpExpired] = useState(false);
  const [timeUntilExpiry, setTimeUntilExpiry] = useState(null);
  const [lockoutEndTime, setLockoutEndTime] = useState(null);
  const [lockoutCountdown, setLockoutCountdown] = useState('');
  const eventSourceRef = useRef(null);
  const mountedRef = useRef(true);

  // Handle manual OTP verification (triggered by "Verify OTP" button)
  const handleVerifyOTP = useCallback(async () => {
    // Check if OTP has expired
    if (otpExpired) {
      setError('OTP has expired. Please request a new code.');
      return;
    }

    // Validate manual OTP input
    if (!manualOtp || manualOtp.length !== 6) {
      setError('Please enter a valid 6-digit OTP');
      return;
    }

    try {
      setStatus('verifying');
      setIsVerifying(true);
      setError('');

      const result = await verifyOTP(sessionId, manualOtp);

      if (result.success) {
        setStatus('success');
        setIsVerifying(false);
        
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
        setIsVerifying(false);
        // Handle verification failure
        const { data, status: httpStatus } = result;

        if (httpStatus === 429 || data.errorCode === 'TOO_MANY_ATTEMPTS') {
          setIsLocked(true);
          setStatus('locked');
          setRemainingAttempts(0);
          
          // Set lockout end time for countdown
          if (data.remainingTime) {
            const lockoutEnd = new Date(Date.now() + data.remainingTime * 1000);
            setLockoutEndTime(lockoutEnd);
          }
          
          // Close SSE connection
          if (eventSourceRef.current) {
            eventSourceRef.current.close();
          }
        } else if (data.errorCode === 'CODE_EXPIRED') {
          setError('The OTP code has expired. Please request a new code.');
          setOtpExpired(true);
          setStatus('expired');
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
      setIsVerifying(false);
      setError(err.message || 'Failed to verify OTP');
      setStatus('received'); // Return to received state
    }
  }, [sessionId, manualOtp, amount, navigate, otpExpired]);

  // Handle "Request OTP" button click (also used for resend)
  const handleRequestOTP = async (isResend = false) => {
    // Validate amount
    const parsedAmount = parseFloat(amount);
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid payment amount');
      setStatus('error');
      return;
    }

    try {
      setIsRequestingOtp(true);
      setError('');
      setOtpCode('');
      setManualOtp('');
      setOtpExpired(false);
      
      // Close existing SSE connection if resending
      if (isResend && eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      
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
          setIsRequestingOtp(false);
          
          // Set expiration time (5 minutes from now)
          const expiresAt = new Date(data.expiresAt || Date.now() + 5 * 60 * 1000);
          setOtpExpiresAt(expiresAt);
          setOtpExpired(false);
        },
        onVerified: (data) => {
          console.log('Payment verified via SSE:', data);
        },
        onLocked: (data) => {
          console.log('Session locked via SSE:', data);
          setIsLocked(true);
          setStatus('locked');
          setIsRequestingOtp(false);
          
          // Set lockout end time for countdown
          if (data.remainingTime) {
            const lockoutEnd = new Date(Date.now() + data.remainingTime * 1000);
            setLockoutEndTime(lockoutEnd);
          }
        },
        onError: (error) => {
          console.error('SSE error:', error);
          setError('Connection error. Please refresh and try again.');
          setStatus('error');
          setIsRequestingOtp(false);
        }
      });

      eventSourceRef.current = eventSource;

      // Request OTP generation
      setStatus('requesting');
      await requestOTP(sessionId, parsedAmount);
      setStatus('waiting');
    } catch (err) {
      console.error('Request OTP error:', err);
      setIsRequestingOtp(false);
      
      if (err.message && err.message.includes('Too many attempts')) {
        setIsLocked(true);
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

  // Format time remaining
  const formatTimeRemaining = (seconds) => {
    if (seconds <= 0) return '0:00';
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  // OTP Expiration Timer
  useEffect(() => {
    if (!otpExpiresAt || otpExpired) return;

    const timer = setInterval(() => {
      const now = new Date();
      const timeLeft = Math.max(0, Math.floor((otpExpiresAt - now) / 1000));
      
      setTimeUntilExpiry(timeLeft);
      
      if (timeLeft === 0) {
        setOtpExpired(true);
        setStatus('expired');
        clearInterval(timer);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [otpExpiresAt, otpExpired]);

  // Lockout Countdown Timer
  useEffect(() => {
    if (!lockoutEndTime) return;

    const timer = setInterval(() => {
      const now = new Date();
      const timeLeft = Math.max(0, Math.floor((lockoutEndTime - now) / 1000));
      
      if (timeLeft === 0) {
        setIsLocked(false);
        setLockoutEndTime(null);
        setLockoutCountdown('');
        setStatus('idle');
        clearInterval(timer);
      } else {
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;
        setLockoutCountdown(`${minutes} minute${minutes !== 1 ? 's' : ''} and ${seconds} second${seconds !== 1 ? 's' : ''}`);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [lockoutEndTime]);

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
        return (
          <div>
            <p className="status-message success">Code received! Enter it below to verify.</p>
            {timeUntilExpiry !== null && timeUntilExpiry > 0 && (
              <p className="expiry-timer">Code expires in: <strong>{formatTimeRemaining(timeUntilExpiry)}</strong></p>
            )}
          </div>
        );
      case 'verifying':
        return <p className="status-message">Verifying code...</p>;
      case 'success':
        return <p className="status-message success">Payment verified successfully!</p>;
      case 'expired':
        return <p className="status-message error">OTP has expired. Please request a new code.</p>;
      case 'locked':
        return (
          <div>
            <p className="status-message error">Too many invalid attempts.</p>
            {lockoutCountdown && (
              <p className="lockout-countdown">Try again in: <strong>{lockoutCountdown}</strong></p>
            )}
          </div>
        );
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
                onClick={() => handleRequestOTP(false)}
                disabled={!amount || parseFloat(amount) <= 0 || isRequestingOtp}
              >
                {isRequestingOtp ? (
                  <>
                    <span className="spinner"></span>
                    Requesting...
                  </>
                ) : (
                  'Request OTP'
                )}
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
                disabled={!otpCode || manualOtp.length !== 6 || isVerifying || otpExpired}
              >
                {isVerifying ? (
                  <>
                    <span className="spinner"></span>
                    Verifying...
                  </>
                ) : (
                  'Verify OTP'
                )}
              </button>
              
              {/* Resend OTP Button - Show when OTP expired */}
              {otpExpired && status === 'expired' && (
                <button 
                  className="btn-resend-otp"
                  onClick={() => handleRequestOTP(true)}
                  disabled={isRequestingOtp}
                >
                  {isRequestingOtp ? (
                    <>
                      <span className="spinner"></span>
                      Resending...
                    </>
                  ) : (
                    'Resend OTP'
                  )}
                </button>
              )}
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

