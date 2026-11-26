
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import DomesticProducts from "./components/DomesticProducts";

import "./App.css";

function App() {
  return (
    <>
      <Navbar />

      <main>
        <Hero />
        <DomesticProducts />
      </main>
    </>
  );
}

export default App;

