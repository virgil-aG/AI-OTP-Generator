import React, { useState, useEffect, useRef } from 'react';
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
  const [amount] = useState(99.99); // Example payment amount
  const [otpCode, setOtpCode] = useState('');
  const [status, setStatus] = useState('initializing'); // initializing, waiting, verifying, success, error
  const [error, setError] = useState('');
  const [remainingAttempts, setRemainingAttempts] = useState(3);
  const [isLocked, setIsLocked] = useState(false);
  const [lockoutMessage, setLockoutMessage] = useState('');
  const eventSourceRef = useRef(null);

  useEffect(() => {
    let mounted = true;

    const initializePayment = async () => {
      try {
        // Establish SSE connection first
        const eventSource = createSSEConnection(sessionId, {
          onConnected: (data) => {
            console.log('SSE connected:', data);
            setStatus('connected');
          },
          onOTP: async (data) => {
            console.log('OTP received via SSE:', data);
            setOtpCode(data.code);
            setStatus('received');

            // Auto-submit the OTP for verification
            setTimeout(async () => {
              if (mounted) {
                await handleVerifyOTP(data.code);
              }
            }, 500); // Small delay for better UX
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
        await requestOTP(sessionId, amount);
        setStatus('waiting');
      } catch (err) {
        if (mounted) {
          console.error('Initialization error:', err);
          
          if (err.message && err.message.includes('Too many attempts')) {
            setIsLocked(true);
            setLockoutMessage(err.message);
            setStatus('locked');
          } else {
            setError(err.message || 'Failed to initialize payment verification');
            setStatus('error');
          }
        }
      }
    };

    initializePayment();

    // Cleanup on unmount
    return () => {
      mounted = false;
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, [sessionId, amount]);

  const handleVerifyOTP = async (code) => {
    try {
      setStatus('verifying');
      setError('');

      const result = await verifyOTP(sessionId, code);

      if (result.success) {
        setStatus('success');
        
        // Close SSE connection
        if (eventSourceRef.current) {
          eventSourceRef.current.close();
        }

        // Navigate to success page
        setTimeout(() => {
          navigate('/success', { 
            state: { 
              amount,
              sessionId 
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
          setStatus('error');
          
          if (data.remainingAttempts !== undefined) {
            setRemainingAttempts(data.remainingAttempts);
          }
        }
      }
    } catch (err) {
      console.error('Verification error:', err);
      setError(err.message || 'Failed to verify OTP');
      setStatus('error');
    }
  };

  const renderStatusMessage = () => {
    switch (status) {
      case 'initializing':
        return <p className="status-message">Initializing payment verification...</p>;
      case 'requesting':
        return <p className="status-message">Requesting verification code...</p>;
      case 'connected':
        return <p className="status-message">Connected. Waiting for code...</p>;
      case 'waiting':
        return <p className="status-message">Generating verification code...</p>;
      case 'received':
        return <p className="status-message success">Code received!</p>;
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
          <p className="payment-amount">${amount.toFixed(2)}</p>
        </div>

        <div className="payment-body">
          {renderStatusMessage()}

          {!isLocked && !error && (
            <div className="attempts-counter">
              <p>Remaining attempts: <strong>{remainingAttempts}</strong></p>
            </div>
          )}

          {otpCode && status !== 'locked' && (
            <div className="otp-display">
              <p className="otp-label">Verification Code:</p>
              <div className="otp-code">{otpCode}</div>
              <p className="otp-info">Auto-submitting for verification...</p>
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

