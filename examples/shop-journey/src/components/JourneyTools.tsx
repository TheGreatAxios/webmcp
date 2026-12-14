import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  ExperimentalWebMCPGuardedTool,
  ExperimentalWebMCPJourney,
  WebMCPTool,
  useWaitForToolsUntil,
} from "@thegreataxios/webmcp-react";
import {
  CATEGORIES,
  filterCatalog,
  findProduct,
  hydrateCatalog,
  type ProductCategory,
} from "../data/catalog";
import { useStore } from "../state/store";

export type JourneyPhase = "browse" | "cart" | "checkout";

export const BROWSE_TOOLS = [
  "search_catalog",
  "inspect_product",
  "add_to_cart",
  "open_cart",
] as const;

export const CART_TOOLS = [
  "get_cart",
  "update_cart_item",
  "request_checkout",
] as const;

export const CHECKOUT_TOOLS = ["get_order_receipt"] as const;

export function phaseForPathname(pathname: string): JourneyPhase {
  if (pathname.startsWith("/checkout/staging/")) return "checkout";
  if (pathname === "/cart" || pathname.startsWith("/cart/")) return "cart";
  return "browse";
}

function assertNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw signal.reason instanceof Error
      ? signal.reason
      : new DOMException("Tool execution aborted", "AbortError");
  }
}

function jsonResult<T extends Record<string, unknown>>(payload: T) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(payload) }],
    structuredContent: payload,
  };
}

export function JourneyTools() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    setSearchQuery,
    setSelectedCategory,
    addToCart,
    updateCartItem,
    getCartSnapshot,
    createStagingOrder,
    getOrder,
  } = useStore();

  const hydrationPromise = useMemo(() => hydrateCatalog(), []);
  useWaitForToolsUntil(hydrationPromise);

  const phase = phaseForPathname(location.pathname);
  const stagingOrderId = location.pathname.startsWith("/checkout/staging/")
    ? decodeURIComponent(location.pathname.slice("/checkout/staging/".length))
    : null;

  return (
    <>
      <ExperimentalWebMCPJourney
        name="browse"
        description="Explore Kanso architectural and desk objects, inspect specifications, and add items to the bag."
        tools={BROWSE_TOOLS}
        steps={["search_catalog", "inspect_product", "add_to_cart", "open_cart"]}
        when={phase === "browse"}
      >
        <WebMCPTool
          name="search_catalog"
          title="Search Catalog"
          description="Search and filter the Kanso Objects catalog by keyword and/or category."
          annotations={{ readOnlyHint: true }}
          inputSchema={{
            type: "object",
            properties: {
              query: {
                type: "string",
                description: "Optional search term matching name, material, origin, or SKU.",
              },
              category: {
                type: "string",
                enum: [...CATEGORIES],
                description: "Optional category filter.",
              },
            },
          }}
          outputSchema={{
            type: "object",
            properties: {
              count: { type: "number" },
              query: { type: "string" },
              category: { type: "string" },
              products: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    slug: { type: "string" },
                    sku: { type: "string" },
                    name: { type: "string" },
                    category: { type: "string" },
                    priceUsd: { type: "number" },
                    material: { type: "string" },
                  },
                  required: ["slug", "sku", "name", "category", "priceUsd"],
                },
              },
            },
            required: ["count", "products"],
          }}
          handler={async (args, options) => {
            assertNotAborted(options?.signal);
            const query = typeof args.query === "string" ? args.query.trim() : "";
            const rawCategory = typeof args.category === "string" ? args.category.trim() : "";
            const matchedCategory = CATEGORIES.find(
              (c) => c.toLowerCase() === rawCategory.toLowerCase(),
            );

            setSearchQuery(query);
            if (matchedCategory) {
              setSelectedCategory(matchedCategory as "All" | ProductCategory);
            } else if (!rawCategory) {
              setSelectedCategory("All");
            }

            if (location.pathname !== "/") {
              navigate("/");
            }

            const matches = filterCatalog(query, matchedCategory ?? rawCategory);
            return jsonResult({
              count: matches.length,
              query,
              category: matchedCategory ?? "All",
              products: matches.map((p) => ({
                slug: p.slug,
                sku: p.sku,
                name: p.name,
                category: p.category,
                priceUsd: p.priceUsd,
                material: p.material,
              })),
            });
          }}
        />

        <WebMCPTool
          name="inspect_product"
          title="Inspect Product"
          description="Open an object's detail page and return its full specifications, origin, and care notes."
          annotations={{ readOnlyHint: true }}
          inputSchema={{
            type: "object",
            properties: {
              slug: {
                type: "string",
                description: "Product slug or SKU (e.g. cast-iron-kettle or KO-014).",
              },
            },
            required: ["slug"],
          }}
          outputSchema={{
            type: "object",
            properties: {
              found: { type: "boolean" },
              product: {
                type: "object",
                properties: {
                  slug: { type: "string" },
                  sku: { type: "string" },
                  name: { type: "string" },
                  category: { type: "string" },
                  priceUsd: { type: "number" },
                  material: { type: "string" },
                  origin: { type: "string" },
                  dimensions: { type: "string" },
                  weight: { type: "string" },
                  summary: { type: "string" },
                },
              },
            },
            required: ["found"],
          }}
          handler={async (args, options) => {
            assertNotAborted(options?.signal);
            const identifier = String(args.slug ?? "");
            const product = findProduct(identifier);
            if (!product) {
              return {
                isError: true,
                ...jsonResult({ found: false, error: `Unknown product "${identifier}"` }),
              };
            }
            navigate(`/product/${product.slug}`);
            return jsonResult({
              found: true,
              product: {
                slug: product.slug,
                sku: product.sku,
                name: product.name,
                category: product.category,
                priceUsd: product.priceUsd,
                material: product.material,
                origin: product.origin,
                dimensions: product.dimensions,
                weight: product.weight,
                summary: product.summary,
              },
            });
          }}
        />

        <WebMCPTool
          name="add_to_cart"
          title="Add to Bag"
          description="Add a Kanso object to the shopping bag by slug or SKU."
          annotations={{ readOnlyHint: false }}
          inputSchema={{
            type: "object",
            properties: {
              slug: {
                type: "string",
                description: "Product slug or SKU (e.g. cast-iron-kettle or KO-014).",
              },
              quantity: {
                type: "integer",
                minimum: 1,
                maximum: 20,
                description: "Number of units to add (defaults to 1).",
              },
            },
            required: ["slug"],
          }}
          outputSchema={{
            type: "object",
            properties: {
              added: { type: "boolean" },
              slug: { type: "string" },
              sku: { type: "string" },
              name: { type: "string" },
              itemCount: { type: "number" },
              subtotalUsd: { type: "number" },
              totalUsd: { type: "number" },
            },
            required: ["added", "itemCount", "subtotalUsd", "totalUsd"],
          }}
          handler={async (args, options) => {
            assertNotAborted(options?.signal);
            const identifier = String(args.slug ?? "");
            const quantity = typeof args.quantity === "number" ? args.quantity : 1;
            const { product, totals } = addToCart(identifier, quantity);
            if (!product) {
              return {
                isError: true,
                ...jsonResult({
                  added: false,
                  error: `Unknown product "${identifier}"`,
                  itemCount: totals.itemCount,
                  subtotalUsd: totals.subtotalUsd,
                  totalUsd: totals.totalUsd,
                }),
              };
            }
            return jsonResult({
              added: true,
              slug: product.slug,
              sku: product.sku,
              name: product.name,
              itemCount: totals.itemCount,
              subtotalUsd: totals.subtotalUsd,
              totalUsd: totals.totalUsd,
            });
          }}
        />

        <WebMCPTool
          name="open_cart"
          title="Open Bag"
          description="Navigate to the shopping bag (/cart) to review items and transition to the cart journey phase."
          annotations={{ readOnlyHint: false }}
          inputSchema={{
            type: "object",
            properties: {},
          }}
          outputSchema={{
            type: "object",
            properties: {
              route: { type: "string" },
              phase: { type: "string" },
              itemCount: { type: "number" },
              subtotalUsd: { type: "number" },
              totalUsd: { type: "number" },
            },
            required: ["route", "phase", "itemCount", "subtotalUsd", "totalUsd"],
          }}
          handler={async (_args, options) => {
            assertNotAborted(options?.signal);
            const snapshot = getCartSnapshot();
            navigate("/cart");
            return jsonResult({
              route: "/cart",
              phase: "cart",
              itemCount: snapshot.itemCount,
              subtotalUsd: snapshot.subtotalUsd,
              totalUsd: snapshot.totalUsd,
            });
          }}
        />
      </ExperimentalWebMCPJourney>

      <ExperimentalWebMCPJourney
        name="cart"
        description="Review the shopping bag, adjust quantities, and request human-approved staging checkout."
        tools={CART_TOOLS}
        steps={["get_cart", "update_cart_item", "request_checkout"]}
        when={phase === "cart"}
      >
        <WebMCPTool
          name="get_cart"
          title="Get Bag"
          description="Read the current shopping bag items, shipping estimate, total, and recipient email."
          annotations={{ readOnlyHint: true }}
          inputSchema={{
            type: "object",
            properties: {},
          }}
          outputSchema={{
            type: "object",
            properties: {
              itemCount: { type: "number" },
              subtotalUsd: { type: "number" },
              shippingUsd: { type: "number" },
              totalUsd: { type: "number" },
              recipientEmail: { type: "string" },
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    slug: { type: "string" },
                    sku: { type: "string" },
                    name: { type: "string" },
                    quantity: { type: "number" },
                    unitPriceUsd: { type: "number" },
                    lineTotalUsd: { type: "number" },
                  },
                },
              },
            },
            required: ["itemCount", "subtotalUsd", "shippingUsd", "totalUsd", "items"],
          }}
          handler={async (_args, options) => {
            assertNotAborted(options?.signal);
            const snapshot = getCartSnapshot();
            return jsonResult({
              itemCount: snapshot.itemCount,
              subtotalUsd: snapshot.subtotalUsd,
              shippingUsd: snapshot.shippingUsd,
              totalUsd: snapshot.totalUsd,
              recipientEmail: snapshot.recipientEmail,
              items: snapshot.items.map((line) => ({
                slug: line.product.slug,
                sku: line.product.sku,
                name: line.product.name,
                quantity: line.quantity,
                unitPriceUsd: line.product.priceUsd,
                lineTotalUsd: line.product.priceUsd * line.quantity,
              })),
            });
          }}
        />

        <WebMCPTool
          name="update_cart_item"
          title="Update Bag Item"
          description="Set the quantity for an item in the shopping bag. Pass quantity 0 to remove the item."
          annotations={{ readOnlyHint: false }}
          inputSchema={{
            type: "object",
            properties: {
              slug: {
                type: "string",
                description: "Product slug or SKU.",
              },
              quantity: {
                type: "integer",
                minimum: 0,
                maximum: 20,
                description: "New quantity (0 removes the item).",
              },
            },
            required: ["slug", "quantity"],
          }}
          outputSchema={{
            type: "object",
            properties: {
              updated: { type: "boolean" },
              slug: { type: "string" },
              quantity: { type: "number" },
              itemCount: { type: "number" },
              subtotalUsd: { type: "number" },
              shippingUsd: { type: "number" },
              totalUsd: { type: "number" },
            },
            required: ["updated", "itemCount", "subtotalUsd", "totalUsd"],
          }}
          handler={async (args, options) => {
            assertNotAborted(options?.signal);
            const identifier = String(args.slug ?? "");
            const quantity = typeof args.quantity === "number" ? args.quantity : 0;
            const { product, totals } = updateCartItem(identifier, quantity);
            if (!product) {
              return {
                isError: true,
                ...jsonResult({
                  updated: false,
                  error: `Unknown product "${identifier}"`,
                  itemCount: totals.itemCount,
                  subtotalUsd: totals.subtotalUsd,
                  shippingUsd: totals.shippingUsd,
                  totalUsd: totals.totalUsd,
                }),
              };
            }
            return jsonResult({
              updated: true,
              slug: product.slug,
              quantity: Math.max(0, Math.min(20, Math.floor(quantity))),
              itemCount: totals.itemCount,
              subtotalUsd: totals.subtotalUsd,
              shippingUsd: totals.shippingUsd,
              totalUsd: totals.totalUsd,
            });
          }}
        />

        <ExperimentalWebMCPGuardedTool
          name="request_checkout"
          title="Request Staging Checkout"
          description="Request human approval to generate a staging checkout link for the current shopping bag."
          requiresConfirm
          annotations={{ consequentialHint: true }}
          inputSchema={{
            type: "object",
            properties: {
              recipientEmail: {
                type: "string",
                description: "Recipient email address for the staging order receipt.",
              },
              note: {
                type: "string",
                description: "Optional studio delivery or gift note.",
              },
            },
          }}
          outputSchema={{
            type: "object",
            properties: {
              orderId: { type: "string" },
              checkoutUrl: { type: "string" },
              totalUsd: { type: "number" },
              status: { type: "string", enum: ["staging_ready"] },
            },
            required: ["orderId", "checkoutUrl", "totalUsd", "status"],
          }}
          handler={async (args, options) => {
            assertNotAborted(options?.signal);
            const snapshot = getCartSnapshot();
            if (snapshot.itemCount === 0) {
              return {
                isError: true,
                ...jsonResult({
                  error: "Shopping bag is empty. Add at least one object before checkout.",
                }),
              };
            }
            const recipientEmail =
              typeof args.recipientEmail === "string" ? args.recipientEmail : undefined;
            const note = typeof args.note === "string" ? args.note : undefined;
            const order = createStagingOrder({ recipientEmail, note });
            navigate(`/checkout/staging/${order.orderId}`);
            return jsonResult({
              orderId: order.orderId,
              checkoutUrl: order.checkoutUrl,
              totalUsd: order.totalUsd,
              status: "staging_ready" as const,
            });
          }}
        />
      </ExperimentalWebMCPJourney>

      <ExperimentalWebMCPJourney
        name="checkout"
        description="Inspect the generated staging checkout receipt and order status."
        tools={CHECKOUT_TOOLS}
        steps={["get_order_receipt"]}
        when={phase === "checkout"}
      >
        <WebMCPTool
          name="get_order_receipt"
          title="Get Order Receipt"
          description="Return the active staging checkout receipt, URL, items, and status."
          annotations={{ readOnlyHint: true }}
          inputSchema={{
            type: "object",
            properties: {},
          }}
          outputSchema={{
            type: "object",
            properties: {
              found: { type: "boolean" },
              orderId: { type: "string" },
              checkoutUrl: { type: "string" },
              recipientEmail: { type: "string" },
              totalUsd: { type: "number" },
              status: { type: "string", enum: ["staging_ready", "demo_completed"] },
            },
            required: ["found"],
          }}
          handler={async (_args, options) => {
            assertNotAborted(options?.signal);
            const order = stagingOrderId ? getOrder(stagingOrderId) : undefined;
            if (!order) {
              return {
                isError: true,
                ...jsonResult({ found: false, error: "No staging order found for this URL." }),
              };
            }
            return jsonResult({
              found: true,
              orderId: order.orderId,
              checkoutUrl: order.checkoutUrl,
              recipientEmail: order.recipientEmail,
              totalUsd: order.totalUsd,
              status: order.status,
            });
          }}
        />
      </ExperimentalWebMCPJourney>
    </>
  );
}
