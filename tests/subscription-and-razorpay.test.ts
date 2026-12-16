import { describe, expect, it } from "vitest";
import { ManualGrantStatus, RoleName, SubscriptionStatus } from "@prisma/client";
import { evaluateEntitlement } from "@/services/subscription";
import { signHmacSha256 } from "@/lib/crypto";
import {
  verifyCheckoutSubscriptionSignature,
  verifyRazorpayWebhookSignature,
} from "@/services/razorpay";

describe("Subscription Entitlement Rules", () => {
  const now = new Date("2026-12-14T12:00:00Z");
  const future = new Date("2027-01-14T12:00:00Z");
  const past = new Date("2026-11-14T12:00:00Z");

  it("grants access for ACTIVE Razorpay subscription", () => {
    const res = evaluateEntitlement({
      roleCode: RoleName.USER,
      userStatus: "ACTIVE",
      subscriptions: [
        {
          id: "sub_1",
          razorpaySubscriptionId: "sub_rzp_1",
          status: SubscriptionStatus.ACTIVE,
          currentPeriodEnd: future,
          cancelAtCycleEnd: false,
        },
      ],
      manualGrants: [],
      now,
    });
    expect(res.hasAccess).toBe(true);
    expect(res.accessSource).toBe("RAZORPAY_ACTIVE");
  });

  it("denies access for PENDING, HALTED, EXPIRED, and PAYMENT_FAILED subscriptions", () => {
    for (const status of [
      SubscriptionStatus.PENDING,
      SubscriptionStatus.HALTED,
      SubscriptionStatus.EXPIRED,
      SubscriptionStatus.PAYMENT_FAILED,
    ]) {
      const res = evaluateEntitlement({
        roleCode: RoleName.USER,
        userStatus: "ACTIVE",
        subscriptions: [
          {
            id: "sub_1",
            razorpaySubscriptionId: "sub_rzp_1",
            status,
            currentPeriodEnd: future,
            cancelAtCycleEnd: false,
          },
        ],
        manualGrants: [],
        now,
      });
      expect(res.hasAccess).toBe(false);
    }
  });

  it("retains access for CANCELLED subscription only within confirmed paid-through period", () => {
    const stillValid = evaluateEntitlement({
      roleCode: RoleName.USER,
      userStatus: "ACTIVE",
      subscriptions: [
        {
          id: "sub_1",
          razorpaySubscriptionId: "sub_rzp_1",
          status: SubscriptionStatus.CANCELLED,
          currentPeriodEnd: future,
          cancelAtCycleEnd: true,
        },
      ],
      manualGrants: [],
      now,
    });
    expect(stillValid.hasAccess).toBe(true);
    expect(stillValid.accessSource).toBe("RAZORPAY_PAID_THROUGH");

    const expired = evaluateEntitlement({
      roleCode: RoleName.USER,
      userStatus: "ACTIVE",
      subscriptions: [
        {
          id: "sub_1",
          razorpaySubscriptionId: "sub_rzp_1",
          status: SubscriptionStatus.CANCELLED,
          currentPeriodEnd: past,
          cancelAtCycleEnd: true,
        },
      ],
      manualGrants: [],
      now,
    });
    expect(expired.hasAccess).toBe(false);
  });

  it("handles manual grants and revocations independently of Razorpay", () => {
    const activeGrant = evaluateEntitlement({
      roleCode: RoleName.USER,
      userStatus: "ACTIVE",
      subscriptions: [],
      manualGrants: [
        { id: "g1", status: ManualGrantStatus.ACTIVE, expiresAt: future, revokedAt: null },
      ],
      now,
    });
    expect(activeGrant.hasAccess).toBe(true);
    expect(activeGrant.accessSource).toBe("MANUAL_GRANT");

    const revokedGrant = evaluateEntitlement({
      roleCode: RoleName.USER,
      userStatus: "ACTIVE",
      subscriptions: [],
      manualGrants: [
        { id: "g1", status: ManualGrantStatus.REVOKED, expiresAt: future, revokedAt: now },
      ],
      now,
    });
    expect(revokedGrant.hasAccess).toBe(false);
  });

  it("blocks suspended users even if they had active grants", () => {
    const res = evaluateEntitlement({
      roleCode: RoleName.USER,
      userStatus: "SUSPENDED",
      subscriptions: [],
      manualGrants: [
        { id: "g1", status: ManualGrantStatus.ACTIVE, expiresAt: future, revokedAt: null },
      ],
      now,
    });
    expect(res.hasAccess).toBe(false);
  });
});

describe("Razorpay Signature Verification", () => {
  it("verifies valid Razorpay checkout subscription signature and rejects tampered ones", () => {
    const secret = "rzp_test_secret_12345";
    const paymentId = "pay_ABC123";
    const subId = "sub_XYZ789";
    const sig = signHmacSha256(`${paymentId}|${subId}`, secret);

    expect(
      verifyCheckoutSubscriptionSignature({
        razorpayPaymentId: paymentId,
        razorpaySubscriptionId: subId,
        razorpaySignature: sig,
        secret,
      })
    ).toBe(true);

    expect(
      verifyCheckoutSubscriptionSignature({
        razorpayPaymentId: "pay_TAMPERED",
        razorpaySubscriptionId: subId,
        razorpaySignature: sig,
        secret,
      })
    ).toBe(false);
  });

  it("verifies Razorpay webhook HMAC-SHA256 signature and rejects invalid signatures", () => {
    const webhookSecret = "whsec_test_9999";
    const rawBody = JSON.stringify({ event: "subscription.charged", payload: {} });
    const sig = signHmacSha256(rawBody, webhookSecret);

    expect(
      verifyRazorpayWebhookSignature({
        rawBody,
        signatureHeader: sig,
        webhookSecret,
      })
    ).toBe(true);

    expect(
      verifyRazorpayWebhookSignature({
        rawBody,
        signatureHeader: "0000000000000000000000000000000000000000000000000000000000000000",
        webhookSecret,
      })
    ).toBe(false);
  });
});
