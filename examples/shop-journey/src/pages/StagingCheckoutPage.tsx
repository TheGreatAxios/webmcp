import { useState } from "react";
import { Link, useParams } from "react-router";
import { useStore } from "../state/store";

export function StagingCheckoutPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { orders, completeDemoOrder } = useStore();
  const [copied, setCopied] = useState(false);

  const order = orderId ? orders[orderId] : undefined;

  if (!order) {
    return (
      <div className="empty-state">
        <p className="eyebrow">Staging Checkout</p>
        <h1 className="display-empty">No active staging receipt for this reference.</h1>
        <p className="muted-copy">
          Staging links live in the current browser session. Return to the archive to assemble a
          new order.
        </p>
        <Link to="/" className="btn btn-primary">
          Return to Objects
        </Link>
      </div>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(order.checkoutUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const isCompleted = order.status === "demo_completed";

  return (
    <div className="checkout-page">
      <div className="checkout-card">
        <div className="checkout-header">
          <div>
            <p className="eyebrow">Staging Checkout</p>
            <h1 className="display-title-sm">
              {isCompleted ? "Demo Order Recorded" : "Staging Order Ready"}
            </h1>
          </div>
          <span className={`status-pill mono${isCompleted ? " is-complete" : ""}`}>
            {isCompleted ? "DEMO COMPLETED" : "STAGING READY"}
          </span>
        </div>

        <div className="receipt-meta-grid">
          <div>
            <span className="meta-label">Order Reference</span>
            <p className="mono receipt-value">{order.orderId}</p>
          </div>
          <div>
            <span className="meta-label">Recipient</span>
            <p className="mono receipt-value">{order.recipientEmail}</p>
          </div>
          <div>
            <span className="meta-label">Total</span>
            <p className="mono receipt-value">${order.totalUsd} USD</p>
          </div>
        </div>

        <div className="staging-url-box">
          <span className="meta-label">Staging Checkout URL</span>
          <div className="staging-url-row">
            <code className="staging-url mono">{order.checkoutUrl}</code>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        </div>

        {order.note && (
          <div className="receipt-note">
            <span className="meta-label">Order Note</span>
            <p>{order.note}</p>
          </div>
        )}

        <div className="receipt-items">
          <h2 className="summary-heading">Itemized Receipt</h2>
          {order.items.map((item) => (
            <div key={item.slug} className="receipt-line">
              <div>
                <div className="receipt-line-name">{item.name}</div>
                <div className="mono muted-copy receipt-line-sku">
                  {item.sku} · Qty {item.quantity} × ${item.unitPriceUsd}
                </div>
              </div>
              <span className="mono">${item.lineTotalUsd}</span>
            </div>
          ))}

          <div className="receipt-totals">
            <div className="summary-line">
              <span>Subtotal</span>
              <span className="mono">${order.subtotalUsd}</span>
            </div>
            <div className="summary-line">
              <span>Insured Courier</span>
              <span className="mono">
                {order.shippingUsd === 0 ? "Complimentary" : `$${order.shippingUsd}`}
              </span>
            </div>
            <div className="summary-line summary-grand">
              <span>Total</span>
              <span className="mono">${order.totalUsd} USD</span>
            </div>
          </div>
        </div>

        <div className="checkout-actions">
          {!isCompleted ? (
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => completeDemoOrder(order.orderId)}
            >
              Complete Demo Order
            </button>
          ) : (
            <span className="completed-note" role="status" aria-live="polite">
              No payment was charged. This staging receipt has been finalized.
            </span>
          )}
          <Link to="/" className="btn btn-secondary">
            Return to Objects
          </Link>
        </div>
      </div>
    </div>
  );
}
