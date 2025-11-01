# **🚀 Project Prompt: Real-time OTP Payment Verification with SSE**

This project requires implementing a secure, real-time One-Time Password (OTP) verification system specifically for **payment confirmation**. The key feature is the use of **Server-Sent Events (SSE)** for code delivery and strict security measures for invalid attempts.

## **🛠️ Technology Stack**

* **Backend:** Node.js with Express  
* **Frontend:** React  
* **Database:** MongoDB

---

## **🎯 Core Requirements and Flow**

The implementation must strictly follow these steps and logic:

### **Phase 1: OTP Request & Real-time Delivery (SSE)**

1. **Request Endpoint:** The React frontend initiates the payment and calls a backend endpoint (e.g., `/api/payment/request-otp`).  
2. **SSE Connection:** Simultaneously, the frontend establishes a **Server-Sent Event (SSE)** connection to a designated stream endpoint (e.g., `/api/otp/stream`). This connection must remain open to receive the OTP.  
3. **OTP Generation:** The Express server generates a unique **6-digit numeric OTP**, associates it with the payment/session ID, and stores it in MongoDB with an **expiration time of 5 minutes**.  
4. **Real-time Delivery:** The server must immediately push the generated OTP back to the client using the active **SSE stream**.

### **Phase 2: Frontend & Verification Logic**

5. **Frontend Display & Auto-Submission:** Upon receiving the OTP via the SSE stream, the React component (`PaymentConfirmation.jsx`) must:  
   * **Display** the 6-digit code on the UI (Note: This is an explicit project requirement for this specific flow).  
   * **Automatically submit** the received code to the verification endpoint (e.g., `/api/otp/verify`).  
6. **Backend Verification:** The server validates the submitted OTP against the stored code, checking for both a match and expiration.

### **Phase 3: Security & Completion**

7. **Rate Limiting Implementation:** A critical security feature must be implemented for a user session's verification attempts:  
   * Maximum of **3 invalid OTP attempts** allowed.  
   * The tracking window for these attempts is a **5-minute period**.  
   * If the limit is exceeded, the server must **reject all further verification requests** for the remaining time, clear the SSE connection, and inform the UI of the lockout duration.  
8. **Success Condition:** If the OTP verification is successful, the server completes the payment processing, clears the stored OTP and attempt counter, and sends a success response. The frontend navigates to a **Success Page**.  
9. **Failure Condition:** If the OTP is invalid, expired, or the rate limit is hit, the server returns an informative error. The UI must display a message detailing the specific failure reason (e.g., "Invalid Code," "Code Expired," or "Too Many Attempts. Try again in X minutes") and indicate the remaining attempts.

---

## **📁 Required File Structure & Steps**

The plan should outline changes for the following files:

* **`server.js` (or similar entry file):** Set up Express server, MongoDB connection, and define the SSE and API endpoints.  
* **`otpService.js`:** Contains all the core logic: OTP generation, storage, expiration checks, and the **rate-limiting counter logic**.  
* **`PaymentConfirmation.jsx`:** React component to handle the UI, request the OTP, establish the SSE connection, display the code, and handle auto-submission.  
* **`SuccessPage.jsx`:** Simple component for post-payment redirect.

**Start by detailing the step-by-step implementation plan in the main response, focusing on the SSE setup and the rate-limiting persistence.**

