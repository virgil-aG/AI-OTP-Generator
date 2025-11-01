import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './SuccessPage.css';

const SuccessPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { amount, sessionId, transactionStatus, timestamp } = location.state || {};

  const handleNewPayment = () => {
    navigate('/payment');
  };

  // Format timestamp for display
  const formatTimestamp = (isoString) => {
    if (!isoString) return 'N/A';
    const date = new Date(isoString);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  return (
    <div className="success-page-container">
      <div className="success-card">
        <div className="success-icon-container">
          <div className="success-icon">✓</div>
          <div className="success-ring"></div>
        </div>

        <h1 className="success-title">Payment Confirmed!</h1>
        <p className="success-message">
          Your payment has been successfully verified and processed.
        </p>

        {amount && (
          <div className="payment-details">
            <div className="detail-row">
              <span className="detail-label">Amount Paid:</span>
              <span className="detail-value amount-highlight">₱{amount.toFixed(2)}</span>
            </div>
            {sessionId && (
              <div className="detail-row">
                <span className="detail-label">Transaction ID:</span>
                <span className="detail-value transaction-id">
                  {sessionId.substring(0, 30)}...
                </span>
              </div>
            )}
            <div className="detail-row">
              <span className="detail-label">Status:</span>
              <span className="detail-value status-completed">
                {transactionStatus || 'Completed'}
              </span>
            </div>
            {timestamp && (
              <div className="detail-row">
                <span className="detail-label">Completed At:</span>
                <span className="detail-value">{formatTimestamp(timestamp)}</span>
              </div>
            )}
          </div>
        )}

        <div className="success-actions">
          <button className="btn-primary" onClick={handleNewPayment}>
            Make Another Payment
          </button>
        </div>

        <div className="success-footer">
          <p className="footer-text">
            A confirmation email has been sent to your registered email address.
          </p>
          <p className="footer-text">
            Thank you for using our secure payment system!
          </p>
        </div>
      </div>
    </div>
  );
};

export default SuccessPage;

