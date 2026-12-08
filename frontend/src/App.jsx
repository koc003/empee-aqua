import { Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import BookDemo from "./pages/BookDemo";
import ProductDetails from "./pages/ProductDetails";
import RequestQuote from "./pages/RequestQuote";
import "./App.css";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/products/:slug" element={<ProductDetails />} />
      <Route path="/book-demo" element={<BookDemo />} />
      <Route path="/request-quote" element={<RequestQuote />} />
    </Routes>
  );
}

export default App;