import PublicLayout from "../components/layout/PublicLayout";
import PricingSection from "../components/pricing/PricingSection";

const Pricing = () => {
  return (
    <PublicLayout>
      <PricingSection compact={false} id="pricing-page" />
    </PublicLayout>
  );
};

export default Pricing;
