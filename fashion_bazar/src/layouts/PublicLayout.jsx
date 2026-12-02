import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import MobileTabBar from "../components/MobileTabBar";
import ShoppingAssistant from "../components/assistant/ShoppingAssistant";

export const PublicLayout = () => {
  return (
    // Phones: room at the bottom for the tab bar (pb-16), plus the sticky buy / checkout bar
    // when a page has one (marked data-mobile-cta), so neither covers the end of the footer.
    // group/layout: lets the "Ask AI" button move up when a page has a sticky bar
    <div className="group/layout flex min-h-screen flex-col bg-white pb-16 has-[[data-mobile-cta]]:pb-36 lg:pb-0 lg:has-[[data-mobile-cta]]:pb-0">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <MobileTabBar />
      <ShoppingAssistant />
    </div>
  );
};
