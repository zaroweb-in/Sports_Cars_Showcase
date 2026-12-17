import { AllSevenSection } from '@/components/AllSevenSection';
import { BookSection } from '@/components/BookSection';
import { EndSection } from '@/components/EndSection';
import { FilmsSection } from '@/components/FilmsSection';
import { Header } from '@/components/Header';
import { Preloader } from '@/components/Preloader';
import { RaceSection } from '@/components/RaceSection';
import { ShowroomSection } from '@/components/ShowroomSection';
import { StuntsSection } from '@/components/StuntsSection';
import { TunnelSection } from '@/components/TunnelSection';
import { ThreeStage } from '@/components/ThreeStage';

export default function HomePage() {
  return (
    <>
      <ThreeStage />
      <Preloader />
      <Header />
      <main className="bayline-main">
        <ShowroomSection />
        <RaceSection />
        <TunnelSection />
        <StuntsSection />
        <FilmsSection />
        <AllSevenSection />
        <BookSection />
        <EndSection />
      </main>
    </>
  );
}
