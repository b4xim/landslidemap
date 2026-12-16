# Razorpay Subscriptions Setup Guide

## 1. Create the Monthly Subscription Plan
1. Log into the **Razorpay Dashboard** (start in **Test Mode**).
2. Navigate to **Subscriptions -> Plans -> + New Plan**:
   - **Plan Name:** `Landslide Map Premium`
   - **Billing Frequency:** `Monthly` (Every `1` Month)
   - **Amount:** `1999` INR (`₹1,999`)
3. Copy the generated `plan_...` ID into `RAZORPAY_PLAN_ID` in `.env`.

## 2. Configure API Keys
1. Go to **Account & Settings -> API Keys**.
2. Generate Key ID (`rzp_test_...` / `rzp_live_...`) and Key Secret.
3. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_MODE` (`test` or `live`) in `.env`. Never expose `RAZORPAY_KEY_SECRET` to the browser.

## 3. Configure Signed Webhooks
1. Go to **Account & Settings -> Webhooks -> + Add New Webhook**.
2. **Webhook URL:** `${APP_URL}/api/webhooks/razorpay` (use HTTPS in live mode).
3. **Secret:** Set a strong secret and copy it to `RAZORPAY_WEBHOOK_SECRET`.
4. **Subscribe to Events:**
   - `subscription.authenticated`
   - `subscription.activated`
   - `subscription.charged`
   - `subscription.pending`
   - `subscription.halted`
   - `subscription.cancelled`
   - `subscription.completed`
   - `subscription.expired`
   - `payment.failed`
   - `payment.captured`

## 4. Going Live
Switch Razorpay Dashboard to **Live Mode**, recreate the ₹1,999/month Plan in Live Mode, update `RAZORPAY_MODE="live"` and live keys/webhook secret in `.env`, and restart `web`.
