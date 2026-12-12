import { MarginBlobs } from "@/components/motion/MarginBlobs";
import { Ecosystem } from "@/components/sections/ecosystem";
import { Faq } from "@/components/sections/faq";
import { FeatureBento } from "@/components/sections/feature-bento";
import { Footer } from "@/components/sections/footer";
import { FundraiserSection } from "@/components/sections/fundraiser-section";
import { Header } from "@/components/sections/header";
import { Hero } from "@/components/sections/hero";
import { HowItWorks } from "@/components/sections/how-it-works";
import { LeaderboardTeaser } from "@/components/sections/leaderboard-teaser";
import { MatchShowcase } from "@/components/sections/match-showcase";
import { Problem } from "@/components/sections/problem";
import { Reels } from "@/components/sections/reels";
import { Solution } from "@/components/sections/solution";
import { StatsBanner } from "@/components/sections/stats-banner";
import { VerificationFlow } from "@/components/sections/verification-flow";
import { AppDownload } from "@/components/sections/app-download";
import { FaqLd, OrganizationLd, SoftwareApplicationLd } from "@/components/seo/json-ld";

// The fundraiser section reads the database, so the page is cached HTML refreshed every 5 minutes (and on admin changes).
export const revalidate = 300;

export default function Home() {
  return (
    <>
      <OrganizationLd />
      <SoftwareApplicationLd />
      <FaqLd />

      <Header />
      <main id="main" className="relative flex-1">
        <MarginBlobs />
        <Hero />
        <StatsBanner />
        <LeaderboardTeaser />
        <MatchShowcase />
        <FundraiserSection />
        <Ecosystem />
        <Problem />
        <Solution />
        <FeatureBento />
        <HowItWorks />
        <VerificationFlow />
        <AppDownload />
        <Faq />
        <Reels />
      </main>
      <Footer />
    </>
  );
}
