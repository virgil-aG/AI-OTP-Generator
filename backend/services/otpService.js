const OTP = require('../models/OTP');

class OTPService {
  /**
   * Generate a random 6-digit OTP code
   */
  generateOTPCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Create and store a new OTP for a session
   */
  async generateOTP(sessionId, amount = 0) {
    try {
      // Delete any existing OTP for this session
      await OTP.deleteOne({ sessionId });

      const code = this.generateOTPCode();
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes from now

      const otp = new OTP({
        sessionId,
        code,
        expiresAt,
        amount,
        attempts: 0,
        lockedUntil: null,
        verified: false
      });

      await otp.save();

      return {
        success: true,
        code,
        expiresAt
      };
    } catch (error) {
      console.error('Error generating OTP:', error);
      throw new Error('Failed to generate OTP');
    }
  }

  /**
   * Check if a session is currently locked due to too many attempts
   */
  async isLocked(sessionId) {
    const otpRecord = await OTP.findOne({ sessionId });
    
    if (!otpRecord) {
      return { locked: false };
    }

    if (otpRecord.lockedUntil && otpRecord.lockedUntil > new Date()) {
      const remainingTime = Math.ceil((otpRecord.lockedUntil - new Date()) / 1000);
      return {
        locked: true,
        lockedUntil: otpRecord.lockedUntil,
        remainingTime
      };
    }

    // Lock has expired, reset attempts
    if (otpRecord.lockedUntil && otpRecord.lockedUntil <= new Date()) {
      otpRecord.attempts = 0;
      otpRecord.lockedUntil = null;
      await otpRecord.save();
    }

    return { locked: false };
  }

  /**
   * Increment failed attempts and lock if threshold reached
   */
  async incrementAttempts(sessionId) {
    const otpRecord = await OTP.findOne({ sessionId });
    
    if (!otpRecord) {
      return null;
    }

    otpRecord.attempts += 1;

    // Lock after 3 failed attempts
    if (otpRecord.attempts >= 3) {
      otpRecord.lockedUntil = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes lockout
    }

    await otpRecord.save();

    return {
      attempts: otpRecord.attempts,
      lockedUntil: otpRecord.lockedUntil,
      remainingAttempts: Math.max(0, 3 - otpRecord.attempts)
    };
  }

  /**
   * Verify the submitted OTP code
   */
  async verifyOTP(sessionId, submittedCode) {
    try {
      const otpRecord = await OTP.findOne({ sessionId });

      // Check if session exists
      if (!otpRecord) {
        return {
          success: false,
          error: 'Session not found',
          errorCode: 'SESSION_NOT_FOUND'
        };
      }

      // Check if already verified
      if (otpRecord.verified) {
        return {
          success: false,
          error: 'OTP already used',
          errorCode: 'ALREADY_VERIFIED'
        };
      }

      // Check if OTP has expired
      if (otpRecord.expiresAt < new Date()) {
        return {
          success: false,
          error: 'Code expired',
          errorCode: 'CODE_EXPIRED'
        };
      }

      // Check if session is locked
      const lockStatus = await this.isLocked(sessionId);
      if (lockStatus.locked) {
        return {
          success: false,
          error: `Too many attempts. Try again in ${Math.ceil(lockStatus.remainingTime / 60)} minutes`,
          errorCode: 'TOO_MANY_ATTEMPTS',
          remainingTime: lockStatus.remainingTime,
          lockedUntil: lockStatus.lockedUntil
        };
      }

      // Verify the code
      if (otpRecord.code !== submittedCode) {
        const attemptInfo = await this.incrementAttempts(sessionId);
        
        if (attemptInfo.lockedUntil) {
          const remainingTime = Math.ceil((attemptInfo.lockedUntil - new Date()) / 1000);
          return {
            success: false,
            error: `Invalid code. Too many attempts. Try again in ${Math.ceil(remainingTime / 60)} minutes`,
            errorCode: 'TOO_MANY_ATTEMPTS',
            attempts: attemptInfo.attempts,
            remainingAttempts: attemptInfo.remainingAttempts,
            remainingTime
          };
        }

        return {
          success: false,
          error: 'Invalid code',
          errorCode: 'INVALID_CODE',
          attempts: attemptInfo.attempts,
          remainingAttempts: attemptInfo.remainingAttempts
        };
      }

      // Success - mark as verified
      otpRecord.verified = true;
      await otpRecord.save();

      return {
        success: true,
        message: 'OTP verified successfully',
        amount: otpRecord.amount
      };
    } catch (error) {
      console.error('Error verifying OTP:', error);
      throw new Error('Failed to verify OTP');
    }
  }

  /**
   * Get OTP record for a session
   */
  async getOTP(sessionId) {
    return await OTP.findOne({ sessionId });
  }

  /**
   * Delete OTP record
   */
  async deleteOTP(sessionId) {
    return await OTP.deleteOne({ sessionId });
  }
}

module.exports = new OTPService();

