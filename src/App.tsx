import { Navbar } from "./components/Navbar/Navbar";
import { TitleSection } from "./components/TitleSection/TitleSection";
import { InformationSection } from "./components/InformationSection/InformationSection";
import { EducationSection } from "./components/EducationSection/EducationSection";
import { ProjectsSection } from "./components/ProjectsSection/ProjectsSection";
import { ExperienceSection } from "./components/ExperienceSection/ExperienceSection";
import { Footer } from "./components/Footer/Footer";

function App() {
  return (
    <>
      <Navbar />
      <main>
        <TitleSection />
        <InformationSection />
        <EducationSection />
        <ProjectsSection />
        <ExperienceSection />
      </main>
      <Footer />
    </>
  );
}

export default App;
