import { useEffect, useRef } from "react";
import { experimental_useWebMCPConfirm } from "@thegreataxios/webmcp-react";
import { DEFAULT_RECIPIENT_EMAIL, useStore } from "../state/store";

export function CheckoutConfirmModal() {
  const { pending } = experimental_useWebMCPConfirm();
  const { totals, recipientEmail } = useStore();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const declineRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!pending) return;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    declineRef.current?.focus();
    return () => {
      if (dialog?.open) dialog.close();
      previousFocus?.focus();
    };
  }, [pending]);

  if (!pending) return null;

  const requestedEmail =
    typeof pending.args.recipientEmail === "string" && pending.args.recipientEmail.trim()
      ? pending.args.recipientEmail.trim()
      : recipientEmail || DEFAULT_RECIPIENT_EMAIL;

  const requestedNote =
    typeof pending.args.note === "string" && pending.args.note.trim()
      ? pending.args.note.trim()
      : null;

  return (
    <dialog
      ref={dialogRef}
      className="confirm-sheet"
      role="alertdialog"
      aria-labelledby="confirm-sheet-title"
      aria-describedby="confirm-sheet-desc"
      onCancel={(event) => {
        event.preventDefault();
        pending.reject("declined");
      }}
    >
      <div className="confirm-sheet-header">
        <p className="eyebrow">Human Approval Required</p>
        <h2 id="confirm-sheet-title">Authorize Staging Checkout</h2>
        <p id="confirm-sheet-desc" className="confirm-sheet-subtitle">
          Review the order summary below before generating a staging checkout link.
        </p>
      </div>

      <div className="confirm-sheet-body">
        <div className="confirm-meta-row">
          <span className="meta-label">Recipient</span>
          <span className="mono">{requestedEmail}</span>
        </div>
        {requestedNote && (
          <div className="confirm-meta-row">
            <span className="meta-label">Note</span>
            <span>{requestedNote}</span>
          </div>
        )}

        <div className="confirm-items" aria-label="Order items">
          {totals.items.length === 0 ? (
            <p className="muted-copy">Your bag is currently empty.</p>
          ) : (
            totals.items.map((line) => (
              <div key={line.product.slug} className="confirm-line">
                <div>
                  <div className="confirm-line-name">{line.product.name}</div>
                  <div className="confirm-line-meta mono">
                    {line.product.sku} · Qty {line.quantity}
                  </div>
                </div>
                <div className="mono">${line.product.priceUsd * line.quantity}</div>
              </div>
            ))
          )}
        </div>

        <div className="confirm-totals">
          <div className="confirm-total-row">
            <span>Subtotal</span>
            <span className="mono">${totals.subtotalUsd}</span>
          </div>
          <div className="confirm-total-row">
            <span>Shipping</span>
            <span className="mono">
              {totals.shippingUsd === 0 ? "Complimentary" : `$${totals.shippingUsd}`}
            </span>
          </div>
          <div className="confirm-total-row confirm-total-grand">
            <span>Total (USD)</span>
            <span className="mono">${totals.totalUsd}</span>
          </div>
        </div>
      </div>

      <div className="confirm-sheet-actions">
        <button
          ref={declineRef}
          type="button"
          className="btn btn-secondary"
          onClick={() => pending.reject("declined")}
        >
          Decline
        </button>
        <button
          type="button"
          className="btn btn-accent"
          onClick={() => pending.approve()}
        >
          Approve &amp; Generate Checkout Link
        </button>
      </div>
    </dialog>
  );
}
