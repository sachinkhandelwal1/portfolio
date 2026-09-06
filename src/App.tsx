import { Navbar } from "./components/Navbar/Navbar";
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
