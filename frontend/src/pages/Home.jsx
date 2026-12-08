import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import DomesticProducts from "../components/sections/DomesticProducts";
import CommercialProducts from "../components/sections/CommercialProducts";
import Services from "../components/sections/Services";

function Home() {
  return (
    <>
      <Navbar />

      <main>
        <Hero />
        <DomesticProducts />
        <CommercialProducts />
        <Services />
      </main>
    </>
  );
}

export default Home;