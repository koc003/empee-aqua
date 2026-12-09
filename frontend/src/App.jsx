import { Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import BookDemo from "./pages/BookDemo";
import BookNow from "./pages/BookNow";
import BookService from "./pages/BookService";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";
import ProductDetails from "./pages/ProductDetails";
import Products from "./pages/Products";
import RequestQuote from "./pages/RequestQuote";
import "./App.css";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/products" element={<Products />} />
      <Route path="/products/:slug" element={<ProductDetails />} />
      <Route path="/book-now" element={<BookNow />} />
      <Route path="/book-demo" element={<BookDemo />} />
      <Route path="/book-service" element={<BookService />} />
      <Route path="/request-quote" element={<RequestQuote />} />
      <Route path="/login" element={<Login />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;