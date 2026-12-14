import { Link, useNavigate } from "react-router";
import { experimental_useWebMCPConfirm } from "@thegreataxios/webmcp-react";
import { ObjectIllustration } from "../components/ObjectIllustration";
import { FREE_SHIPPING_THRESHOLD_USD, useStore } from "../state/store";

export function CartPage() {
  const navigate = useNavigate();
  const { requestConfirmation } = experimental_useWebMCPConfirm();
  const {
    cart,
    totals,
    recipientEmail,
    setRecipientEmail,
    updateCartItem,
    removeCartItem,
    createStagingOrder,
  } = useStore();

  const handleManualCheckout = async () => {
    if (totals.itemCount === 0) return;
    if (requestConfirmation) {
      const approved = await requestConfirmation("request_checkout", { recipientEmail });
      if (!approved) return;
    }
    const order = createStagingOrder({ recipientEmail });
    navigate(`/checkout/staging/${order.orderId}`);
  };

  return (
    <div className="cart-page">
      <div className="page-header-row">
        <div>
          <p className="eyebrow">Order Review</p>
          <h1 className="display-title-sm">Shopping Bag</h1>
        </div>
        <Link to="/" className="text-link">
          ← Continue browsing
        </Link>
      </div>

      {cart.length === 0 ? (
        <div className="empty-state">
          <p className="display-empty">Your bag is currently empty.</p>
          <p className="muted-copy">
            Select objects from the archive to assemble an order for staging checkout.
          </p>
          <Link to="/" className="btn btn-primary">
            Explore Objects
          </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items" aria-label="Items in bag">
            {cart.map((line) => (
              <div key={line.product.slug} className="cart-row">
                <Link to={`/product/${line.product.slug}`} className="cart-thumb">
                  <ObjectIllustration slug={line.product.slug} className="cart-thumb-svg" />
                </Link>

                <div className="cart-item-info">
                  <div className="cart-item-top">
                    <Link to={`/product/${line.product.slug}`} className="cart-item-name">
                      {line.product.name}
                    </Link>
                    <span className="mono cart-item-total">
                      ${line.product.priceUsd * line.quantity}
                    </span>
                  </div>
                  <div className="cart-item-meta">
                    <span className="mono">{line.product.sku}</span>
                    <span>·</span>
                    <span>{line.product.origin}</span>
                    <span>·</span>
                    <span className="mono">${line.product.priceUsd} each</span>
                  </div>

                  <div className="cart-item-controls">
                    <div className="qty-stepper qty-stepper-sm" aria-label={`Quantity for ${line.product.name}`}>
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Decrease quantity for ${line.product.name}`}
                        onClick={() => updateCartItem(line.product.slug, line.quantity - 1)}
                      >
                        −
                      </button>
                      <span className="qty-value mono">{line.quantity}</span>
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Increase quantity for ${line.product.name}`}
                        onClick={() => updateCartItem(line.product.slug, line.quantity + 1)}
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      className="text-link-muted"
                      onClick={() => removeCartItem(line.product.slug)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="summary-panel" aria-label="Order summary">
            <h2 className="summary-heading">Summary</h2>

            <div className="field-group">
              <label htmlFor="recipient-email" className="field-label">
                Receipt Email
              </label>
              <input
                id="recipient-email"
                type="email"
                className="text-input mono"
                value={recipientEmail}
                onChange={(event) => setRecipientEmail(event.target.value)}
                placeholder="studio@kanso-objects.example"
              />
            </div>

            <div className="summary-lines">
              <div className="summary-line">
                <span>Subtotal ({totals.itemCount})</span>
                <span className="mono">${totals.subtotalUsd}</span>
              </div>
              <div className="summary-line">
                <span>Insured Courier</span>
                <span className="mono">
                  {totals.shippingUsd === 0 ? "Complimentary" : `$${totals.shippingUsd}`}
                </span>
              </div>
              <div className="summary-line summary-grand">
                <span>Estimated Total</span>
                <span className="mono">${totals.totalUsd} USD</span>
              </div>
            </div>

            <p className="shipping-note">
              {totals.shippingUsd === 0
                ? "Complimentary insured parcel delivery applies to this order."
                : `Add $${FREE_SHIPPING_THRESHOLD_USD - totals.subtotalUsd} more for complimentary insured delivery.`}
            </p>

            <button
              type="button"
              className="btn btn-accent btn-full"
              onClick={handleManualCheckout}
            >
              Proceed to Staging Checkout
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
