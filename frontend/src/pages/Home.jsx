import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import DomesticProducts from "../components/sections/DomesticProducts";
import CommercialProducts from "../components/sections/CommercialProducts";
import Services from "../components/sections/Services";
import AboutUs from "../components/sections/AboutUs";
import Contact from "../components/sections/Contact";
import Footer from "../components/Footer";

function Home() {
  return (
    <>
      <Navbar />

      <main>
        <Hero />
        <DomesticProducts />
        <CommercialProducts />
        <Services />
        <AboutUs />
        <Contact />
      </main>

      <Footer />
    </>
  );
}

export default Home;