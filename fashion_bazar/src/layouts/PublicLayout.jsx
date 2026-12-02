import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import MobileTabBar from "../components/MobileTabBar";
import ErrorBoundary from "../components/ErrorBoundary";
import PageLoader from "../components/PageLoader";

export const PublicLayout = () => {
  const { pathname } = useLocation();

  return (
    // Phones: room at the bottom for the tab bar (pb-16), plus the sticky buy / checkout bar
    // when a page has one (marked data-mobile-cta), so neither covers the end of the footer.
    <div className="flex min-h-screen flex-col bg-white pb-16 has-[[data-mobile-cta]]:pb-36 lg:pb-0 lg:has-[[data-mobile-cta]]:pb-0">
      <Navbar />
      <main className="flex-1">
        {/* resetKey={pathname}: going to another page clears a previous page's error.
            Suspense sits inside the layout, so the navbar and footer stay put while a page loads. */}
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
      <MobileTabBar />
    </div>
  );
};
