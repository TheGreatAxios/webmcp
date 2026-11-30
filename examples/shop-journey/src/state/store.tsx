import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { findProduct, type Product, type ProductCategory } from "../data/catalog";

export interface CartLine {
  readonly product: Product;
  readonly quantity: number;
}

export interface StagingOrderLine {
  readonly slug: string;
  readonly sku: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitPriceUsd: number;
  readonly lineTotalUsd: number;
}

export interface StagingOrder {
  readonly orderId: string;
  readonly checkoutUrl: string;
  readonly recipientEmail: string;
  readonly note?: string;
  readonly items: readonly StagingOrderLine[];
  readonly subtotalUsd: number;
  readonly shippingUsd: number;
  readonly totalUsd: number;
  readonly status: "staging_ready" | "demo_completed";
  readonly createdAt: string;
}

export interface CartTotals {
  readonly items: readonly CartLine[];
  readonly itemCount: number;
  readonly subtotalUsd: number;
  readonly shippingUsd: number;
  readonly totalUsd: number;
}

export const FREE_SHIPPING_THRESHOLD_USD = 200;
export const FLAT_SHIPPING_USD = 18;
export const DEFAULT_RECIPIENT_EMAIL = "studio@kanso-objects.example";

export function computeCartTotals(items: readonly CartLine[]): CartTotals {
  const itemCount = items.reduce((sum, line) => sum + line.quantity, 0);
  const subtotalUsd = items.reduce(
    (sum, line) => sum + line.product.priceUsd * line.quantity,
    0,
  );
  const shippingUsd =
    items.length === 0
      ? 0
      : subtotalUsd >= FREE_SHIPPING_THRESHOLD_USD
        ? 0
        : FLAT_SHIPPING_USD;
  const totalUsd = subtotalUsd + shippingUsd;
  return { items, itemCount, subtotalUsd, shippingUsd, totalUsd };
}

function generateOrderId(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `KO-${y}${m}${d}-${rand}`;
}

interface StoreContextValue {
  readonly cart: readonly CartLine[];
  readonly totals: CartTotals;
  readonly searchQuery: string;
  readonly selectedCategory: "All" | ProductCategory;
  readonly recipientEmail: string;
  readonly orders: Readonly<Record<string, StagingOrder>>;
  readonly setSearchQuery: (query: string) => void;
  readonly setSelectedCategory: (category: "All" | ProductCategory) => void;
  readonly setRecipientEmail: (email: string) => void;
  readonly addToCart: (identifier: string, quantity?: number) => {
    product: Product | null;
    totals: CartTotals;
  };
  readonly updateCartItem: (identifier: string, quantity: number) => {
    product: Product | null;
    totals: CartTotals;
  };
  readonly removeCartItem: (slug: string) => void;
  readonly clearCart: () => void;
  readonly getCartSnapshot: () => CartTotals & { recipientEmail: string };
  readonly createStagingOrder: (params?: {
    recipientEmail?: string;
    note?: string;
  }) => StagingOrder;
  readonly completeDemoOrder: (orderId: string) => StagingOrder | null;
  readonly getOrder: (orderId: string) => StagingOrder | undefined;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | ProductCategory>("All");
  const [recipientEmail, setRecipientEmailState] = useState(DEFAULT_RECIPIENT_EMAIL);
  const [orders, setOrders] = useState<Record<string, StagingOrder>>({});

  // Refs keep imperative tool handlers synchronized with rapid sequential tool calls.
  const cartRef = useRef<CartLine[]>(cart);
  const emailRef = useRef<string>(recipientEmail);
  const ordersRef = useRef<Record<string, StagingOrder>>(orders);

  const commitCart = useCallback((next: CartLine[]) => {
    cartRef.current = next;
    setCart(next);
  }, []);

  const setRecipientEmail = useCallback((email: string) => {
    emailRef.current = email;
    setRecipientEmailState(email);
  }, []);

  const addToCart = useCallback(
    (identifier: string, rawQuantity = 1) => {
      const product = findProduct(identifier);
      if (!product) {
        return { product: null, totals: computeCartTotals(cartRef.current) };
      }
      const quantity = Math.max(1, Math.min(20, Math.floor(rawQuantity || 1)));
      const prev = cartRef.current;
      const existing = prev.find((line) => line.product.slug === product.slug);
      const next = existing
        ? prev.map((line) =>
            line.product.slug === product.slug
              ? { ...line, quantity: Math.min(20, line.quantity + quantity) }
              : line,
          )
        : [...prev, { product, quantity }];
      commitCart(next);
      return { product, totals: computeCartTotals(next) };
    },
    [commitCart],
  );

  const updateCartItem = useCallback(
    (identifier: string, rawQuantity: number) => {
      const product = findProduct(identifier);
      if (!product) {
        return { product: null, totals: computeCartTotals(cartRef.current) };
      }
      const quantity = Math.max(0, Math.min(20, Math.floor(rawQuantity)));
      const prev = cartRef.current;
      const exists = prev.some((line) => line.product.slug === product.slug);
      let next: CartLine[];
      if (quantity === 0) {
        next = prev.filter((line) => line.product.slug !== product.slug);
      } else if (exists) {
        next = prev.map((line) =>
          line.product.slug === product.slug ? { ...line, quantity } : line,
        );
      } else {
        next = [...prev, { product, quantity }];
      }
      commitCart(next);
      return { product, totals: computeCartTotals(next) };
    },
    [commitCart],
  );

  const removeCartItem = useCallback(
    (slug: string) => {
      const next = cartRef.current.filter((line) => line.product.slug !== slug);
      commitCart(next);
    },
    [commitCart],
  );

  const clearCart = useCallback(() => {
    commitCart([]);
  }, [commitCart]);

  const getCartSnapshot = useCallback(() => {
    return {
      ...computeCartTotals(cartRef.current),
      recipientEmail: emailRef.current,
    };
  }, []);

  const createStagingOrder = useCallback(
    (params?: { recipientEmail?: string; note?: string }): StagingOrder => {
      const snapshot = computeCartTotals(cartRef.current);
      const email =
        params?.recipientEmail?.trim() || emailRef.current.trim() || DEFAULT_RECIPIENT_EMAIL;
      setRecipientEmail(email);

      const orderId = generateOrderId();
      const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:43123";
      const checkoutUrl = `${origin}/checkout/staging/${orderId}`;

      const order: StagingOrder = {
        orderId,
        checkoutUrl,
        recipientEmail: email,
        note: params?.note?.trim() || undefined,
        items: snapshot.items.map((line) => ({
          slug: line.product.slug,
          sku: line.product.sku,
          name: line.product.name,
          quantity: line.quantity,
          unitPriceUsd: line.product.priceUsd,
          lineTotalUsd: line.product.priceUsd * line.quantity,
        })),
        subtotalUsd: snapshot.subtotalUsd,
        shippingUsd: snapshot.shippingUsd,
        totalUsd: snapshot.totalUsd,
        status: "staging_ready",
        createdAt: new Date().toISOString(),
      };

      const nextOrders = { ...ordersRef.current, [orderId]: order };
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      return order;
    },
    [setRecipientEmail],
  );

  const completeDemoOrder = useCallback(
    (orderId: string): StagingOrder | null => {
      const existing = ordersRef.current[orderId];
      if (!existing) return null;
      const updated: StagingOrder = { ...existing, status: "demo_completed" };
      const nextOrders = { ...ordersRef.current, [orderId]: updated };
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      commitCart([]);
      return updated;
    },
    [commitCart],
  );

  const getOrder = useCallback((orderId: string) => ordersRef.current[orderId], []);

  const totals = useMemo(() => computeCartTotals(cart), [cart]);

  const value = useMemo<StoreContextValue>(
    () => ({
      cart,
      totals,
      searchQuery,
      selectedCategory,
      recipientEmail,
      orders,
      setSearchQuery,
      setSelectedCategory,
      setRecipientEmail,
      addToCart,
      updateCartItem,
      removeCartItem,
      clearCart,
      getCartSnapshot,
      createStagingOrder,
      completeDemoOrder,
      getOrder,
    }),
    [
      cart,
      totals,
      searchQuery,
      selectedCategory,
      recipientEmail,
      orders,
      setRecipientEmail,
      addToCart,
      updateCartItem,
      removeCartItem,
      clearCart,
      getCartSnapshot,
      createStagingOrder,
      completeDemoOrder,
      getOrder,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
