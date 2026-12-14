# webmcp · shop-journey (*Kanso Objects*)

An editorial architectural & desk objects storefront demonstrating a full end-to-end **WebMCP Shopping Journey** with route-scoped tool visibility (`ExperimentalWebMCPJourney`) and human-in-the-loop checkout approval (`ExperimentalWebMCPConfirmProvider` + `ExperimentalWebMCPGuardedTool`).

## Journey Phases & Exposed Tools

| Route | Journey Phase | Exposed Tools |
|-------|---------------|---------------|
| `/` & `/product/:slug` | `browse` | `search_catalog` (read-only), `inspect_product` (read-only), `add_to_cart`, `open_cart` |
| `/cart` | `cart` | `get_cart` (read-only), `update_cart_item`, `request_checkout` (**HITL-guarded**) |
| `/checkout/staging/:orderId` | `checkout` | `get_order_receipt` (read-only) |

## Run

From the monorepo root:

```bash
bun install
bun run build
cd examples/shop-journey
bun run dev
```

Opens on `http://localhost:43123`.

## Exercise locally in DevTools

```js
// 1. Browse phase (/)
await navigator.modelContextTesting.listTools();
await navigator.modelContextTesting.executeTool("search_catalog", JSON.stringify({ query: "kettle" }));
await navigator.modelContextTesting.executeTool("add_to_cart", JSON.stringify({ slug: "cast-iron-kettle", quantity: 1 }));
await navigator.modelContextTesting.executeTool("open_cart", JSON.stringify({}));

// 2. Cart phase (/cart) — request_checkout pauses for human approval in the modal
await navigator.modelContextTesting.listTools();
await navigator.modelContextTesting.executeTool(
  "request_checkout",
  JSON.stringify({ recipientEmail: "studio@kanso-objects.example" }),
);

// 3. Checkout phase (/checkout/staging/:orderId)
await navigator.modelContextTesting.listTools();
await navigator.modelContextTesting.executeTool("get_order_receipt", JSON.stringify({}));
```
