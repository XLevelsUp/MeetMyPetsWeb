import { Footer } from "@/components/sections/footer";
import { LegalHeader } from "@/components/legal/LegalHeader";

// Same chrome as the blog: the marketing Header's in-page anchors dead-end here.
export default function FundraiserLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LegalHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </>
  );
}
