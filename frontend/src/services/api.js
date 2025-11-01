const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

/**
 * Request OTP generation for a payment session
 */
export const requestOTP = async (sessionId, amount) => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/payment/request-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sessionId, amount }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to request OTP');
    }

    return data;
  } catch (error) {
    console.error('Error requesting OTP:', error);
    throw error;
  }
};

/**
 * Verify the submitted OTP code
 */
export const verifyOTP = async (sessionId, code) => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/otp/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sessionId, code }),
    });

    const data = await response.json();

    return {
      success: response.ok,
      data,
      status: response.status
    };
  } catch (error) {
    console.error('Error verifying OTP:', error);
    throw error;
  }
};

/**
 * Establish SSE connection for real-time OTP delivery
 */
export const createSSEConnection = (sessionId, callbacks) => {
  const eventSource = new EventSource(`${API_BASE_URL}/api/otp/stream?sessionId=${sessionId}`);

  eventSource.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      
      switch (data.type) {
        case 'connected':
          callbacks.onConnected && callbacks.onConnected(data);
          break;
        case 'otp':
          callbacks.onOTP && callbacks.onOTP(data);
          break;
        case 'verified':
          callbacks.onVerified && callbacks.onVerified(data);
          break;
        case 'locked':
          callbacks.onLocked && callbacks.onLocked(data);
          break;
        default:
          console.log('Unknown SSE message type:', data.type);
      }
    } catch (error) {
      console.error('Error parsing SSE message:', error);
    }
  };

  eventSource.onerror = (error) => {
    console.error('SSE connection error:', error);
    callbacks.onError && callbacks.onError(error);
  };

  return eventSource;
};

