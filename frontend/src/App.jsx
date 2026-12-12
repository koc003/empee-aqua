import { Routes, Route } from "react-router-dom";
import { SiteDataProvider } from "./context/SiteDataContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import AdminCustomerDetail from "./pages/AdminCustomerDetail";
import AdminDashboard from "./pages/AdminDashboard";
import BookDemo from "./pages/BookDemo";
import BookNow from "./pages/BookNow";
import BookService from "./pages/BookService";
import CustomerDashboard from "./pages/CustomerDashboard";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";
import ProductDetails from "./pages/ProductDetails";
import Products from "./pages/Products";
import QuotePortal from "./pages/QuotePortal";
import RequestQuote from "./pages/RequestQuote";
import TechnicianDashboard from "./pages/TechnicianDashboard";
import "./App.css";

function App() {
  return (
    <SiteDataProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:slug" element={<ProductDetails />} />
        <Route path="/book-now" element={<BookNow />} />
        <Route path="/book-demo" element={<BookDemo />} />
        <Route path="/book-service" element={<BookService />} />
        <Route path="/request-quote" element={<RequestQuote />} />
        <Route path="/quote/:token" element={<QuotePortal />} />
        <Route path="/login" element={<Login />} />

        {/* Customer Portal */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/:section"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/:section/:subaction"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerDashboard />
            </ProtectedRoute>
          }
        />

        {/* Technician Field Portal */}
        <Route
          path="/technician"
          element={
            <ProtectedRoute allowedRoles={["technician"]}>
              <TechnicianDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/technician/:section"
          element={
            <ProtectedRoute allowedRoles={["technician"]}>
              <TechnicianDashboard />
            </ProtectedRoute>
          }
        />

        {/* Admin Operations Desk */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/customers/:customerId"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminCustomerDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/:section"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </SiteDataProvider>
  );
}

export default App;