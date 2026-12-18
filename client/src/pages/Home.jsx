import PublicLayout from "../components/layout/PublicLayout";
import Hero from "../components/Hero";
import WhyChoose from "../components/WhyChoose";
import HowItWorks from "../components/HowItWorks";
import Roadmap from "../components/Roadmap";
import PricingSection from "../components/pricing/PricingSection";
import CTA from "../components/CTA";

const Home = () => {
  return (
    <PublicLayout>
      <Hero />
      <WhyChoose />
      <HowItWorks />
      <PricingSection compact />
      <Roadmap />
      <CTA />
    </PublicLayout>
  );
};

export default Home;
