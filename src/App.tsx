import { Navbar } from "./components/Navbar/Navbar";
import { InformationSection } from "./components/InformationSection/InformationSection";
import { EducationSection } from "./components/EducationSection/EducationSection";
import { ProjectsSection } from "./components/ProjectsSection/ProjectsSection";
import { ExperienceSection } from "./components/ExperienceSection/ExperienceSection";
import { Arcade } from "./components/Arcade/Arcade";
import { Footer } from "./components/Footer/Footer";
import { useHashRoute } from "./hooks/useHashRoute";

function App() {
  const route = useHashRoute();
  const arcade = route.match(/^\/arcade(?:\/([\w-]+))?\/?$/);

  return (
    <>
      <Navbar view={arcade ? "arcade" : "home"} />
      <main>
        {arcade ? (
          <Arcade playing={arcade[1]} />
        ) : (
          <>
            <InformationSection />
            <EducationSection />
            <ProjectsSection />
            <ExperienceSection />
          </>
        )}
      </main>
      <Footer />
    </>
  );
}

export default App;
