import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { PublicLayout } from "./layouts/PublicLayout";
import { AuthLayout } from "./layouts/AuthLayout";
import ErrorBoundary from "./components/ErrorBoundary";
import PageLoader from "./components/PageLoader";
// Home is the most visited page, so it stays in the main bundle and shows instantly.
import Home from "./pages/Home";

// Every other page is code-split: its JavaScript downloads only when someone opens it.
// While it downloads, the <Suspense> in the layout shows <PageLoader />.
const AuthPage = lazy(() => import("./pages/AuthPage"));
const ShopPage = lazy(() => import("./pages/ShopPage"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const CartPage = lazy(() => import("./pages/CartPage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const AccountPage = lazy(() => import("./pages/AccountPage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const FaqPage = lazy(() => import("./pages/FaqPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const TermsPage = lazy(() => import("./pages/TermsPage"));
const CookiesPage = lazy(() => import("./pages/CookiesPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const InvoicePage = lazy(() => import("./pages/InvoicePage"));

const AppRoutes = () => {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<ShopPage />} />
        <Route path="/products/:productId" element={<ProductDetail />} />
        {/* /categories on its own would repeat /products, so send it there */}
        <Route path="/categories" element={<Navigate to="/products" replace />} />
        <Route path="/categories/:categorySlug" element={<ShopPage />} />
        <Route path="/new-arrivals" element={<ShopPage />} />
        <Route path="/deals" element={<ShopPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/orders/:orderId" element={<AccountPage />} />
        <Route path="/about" element={<AboutPage />} />
        {/* selling isn't open yet: the Sell page is hidden and its old link goes home */}
        <Route path="/sell" element={<Navigate to="/" replace />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/help/faq" element={<FaqPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/cookies" element={<CookiesPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* printable invoice: no header / footer around it, so it gets its own boundaries */}
      <Route
        path="/orders/:orderId/invoice"
        element={
          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <InvoicePage />
            </Suspense>
          </ErrorBoundary>
        }
      />

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/register" element={<AuthPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
      </Route>
    </Routes>
  );
};

export default AppRoutes;
