import type { ExperienceEntry } from "../types";

/**
 * All professional and extracurricular experience.
 *
 * To add an entry: append a new object to this array. No component code
 * needs to change. If provided, `logo` must be a filename that exists in
 * `public/images/logos/`.
 */
export const experience: ExperienceEntry[] = [
  {
    id: "aQua-elec-dir",
    company: "aQuatonomous",
    role: "Electrical Director",
    dates: "May 2026 – Present",
    location: "Kingston, ON",
    bullets: [],
    logo: "aQuatonomous.svg",
  },
  {
    id: "ecedsc-3rd-year-rep",
    company: "ECE Discipline Club",
    role: "3rd Year Electrical Engineering Representative",
    dates: "Mar 2026 – Present",
    location: "Kingston, ON",
    bullets: [
      "Representing 120 3rd year Electrical Engineering students in the ECE Discipline Club, advocating for student needs and concerns to the ECE Department.",
    ],
    logo: "ECE_DSC_Logo-1.webp",
  },
  {
    id: "CIBC-prodmanager-coop",
    company: "CIBC",
    role: "Product Manager Co-op, Operational Excellence",
    dates: "May 2026 – Aug 2026",
    location: "Toronto, ON",
    bullets: [
      "Mapped, optimized and automated annual loan statement process, reducing imaging times by 94%",
      "Performed quality assurance on 200+ client facing webpages and documents, ensuring correct and accessible information",
    ],
    logo: "cibc-squareLogo-1632393950332.webp",
  },
  {
    id: "aQua-elec-team",
    company: "aQuatonomous",
    role: "Electrical Team Member",
    dates: "Sept 2024 – May 2026",
    location: "Kingston, ON",
    bullets: [
      "Measured current and frequency of thrusters, analyzed waveforms in MatLab to predict and reduce electrical interference.",
      "Used Altium to design a 2 layer battery distribution board, handling over 60 A current, performed impedance matching to improve transistor switching delays, hand soldered components and performed electrical tests to ensure functionality.",
      "Leading the design of a +90% efficient 16V to 5V synchronous buck converter, performing simulations in LTSpice."
    ],
    logo: "aQuatonomous.svg",
  },
  {
    id: "aQua-autonomy-team",
    company: "aQuatonomous",
    role: "Autonomy Team Member",
    dates: "Sept 2025 – May 2026",
    location: "Kingston, ON",
    bullets: [
      "Supported computer vision through data collection, camera calibrations and writing a Python script to run YOLO model.",
      "Planned and implemented state machine based autonomous docking script leveraging LiDAR and computer vision data."
    ],
    logo: "aQuatonomous.svg",
  },
  {
    id: "fyic-logs",
    company: "First Year Integration Conference",
    role: "Logistics Coordinator",
    dates: "Mar 2025 – Nov 2025",
    location: "Kingston, ON",
    bullets: [
      "Organized activities, food and transportation for over 130 engineering delegates from engineering schools across Ontario.",
      "Led delegates through a weekend of educational activities, ensuring workshops and case competition ran smoothly.",
    ],
    logo: "FYIClogo.svg",
  },
  {
    id: "CIBC-dataanalyst-coop",
    company: "CIBC",
    role: "Data Analyst Co-op",
    dates: "May 2025 – Aug 2025",
    location: "Toronto, ON",
    bullets: [
      "Implemented multiple forecasting models to predict fraud and non-fraud disputes with ~ 95% accuracy, enabling capacity planning and resulting in more efficient planning and loss reduction.",
      "Designed an automated reporting workflow using Power Automate, Excel, and Office Scripts to process and sort dispute cases, and standardize inconsistent data, resulting in saving ~ 3 hours daily across managers.",
      "Collaborated and led a team in building a “Coffee Chat Roulette” initiative, developing an Office Scripts based matching program integrated with MS Forms, Excel, and Power Automate to connect employees across teams."
    ],
    logo: "cibc-squareLogo-1632393950332.webp",
  },
  {
    id: "JoeApps",
    company: "Joe Apps Technology Support",
    role: "Summer Co-op",
    dates: "July 2023 – Aug 2023",
    location: "Burlington, ON",
    bullets: [
      "Leveraged WordPress to improve website search engine optimization by ~ 50%,  by adding keywords, alt-text, images and videos, and analysing competition.",
      "Upgraded office equipment through hardware improvements, resulting in improved organization and efficiency across teams.",
    ],
    logo: "joe_apps_technology_support_logo.jpg",
  },

];
