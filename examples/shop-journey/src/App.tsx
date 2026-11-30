import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import {
  ExperimentalWebMCPConfirmProvider,
  WebMCPProvider,
} from "@thegreataxios/webmcp-react";
import { StoreProvider } from "./state/store";
import { JourneyTools } from "./components/JourneyTools";
import { CheckoutConfirmModal } from "./components/CheckoutConfirmModal";
import { Layout } from "./components/Layout";
import { CatalogPage } from "./pages/CatalogPage";
import { ProductPage } from "./pages/ProductPage";
import { CartPage } from "./pages/CartPage";
import { StagingCheckoutPage } from "./pages/StagingCheckoutPage";

export function App() {
  return (
    <WebMCPProvider name="kanso-objects-shop-journey" version="0.1.0">
      <ExperimentalWebMCPConfirmProvider>
        <StoreProvider>
          <BrowserRouter>
            <JourneyTools />
            <CheckoutConfirmModal />
            <Layout>
              <Routes>
                <Route path="/" element={<CatalogPage />} />
                <Route path="/product/:slug" element={<ProductPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout/staging/:orderId" element={<StagingCheckoutPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </StoreProvider>
      </ExperimentalWebMCPConfirmProvider>
    </WebMCPProvider>
  );
}
