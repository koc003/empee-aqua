
import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import DomesticProducts from "../components/sections/DomesticProducts";

function Home() {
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

export default Home;
