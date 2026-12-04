import type { Project } from "../types";

/**
 * All portfolio projects.
 *
 * To add a project: append a new object to this array. No component code
 * needs to change. Each `images` entry is a filename that must exist in
 * `public/images/projects/`.

 */
export const projects: Project[] = [
  {
    id: "autonomous-surface-vessel",
    title: "Autonomous Surface Vessel | aQuatonomous",
    skills: ["KiCad", "LTspice", "PCB Design", "Power Electronics", "RF Telemetry"],
    description:
      "As Electrical Director, I lead the redesign and optimization of the team's power and telemetry systems as we prepare for RoboBoat 2027. This includes designing custom voltage regulators and PCBs, testing radios for reliable ground station communication, and teaching students the fundamentals of electronics and robotics.",
    years: "2026-2027",
    images: [
      "aquapowersystemdiagram.png",
      "5V_regulator_efficiency.svg",
      "12V_regulator_efficiency.svg",
    ],
  },
  {
    id: "heart-of-the-jungle-sdr",
    title: "Heart of the Jungle: an SDR Art Piece (WIP)",
    skills: ["SDR", "RF", "PCB Design", "LED Drivers", "Raspberry Pi", "C"],
    description:
      "Developing an art piece that uses a wideband software-defined radio to measure and visualize the amplitude of signals from 500 kHz to 1 GHz. Currently researching scanning software to log wideband RF power sweeps and testing with a telescopic antenna, with plans to design a custom LED driver board to efficiently power the piece's visuals.",
    years: "2026",
    images: ["sdrpp.png"],
    inspirationUrl: "https://www.youtube.com/watch?v=moBCOEiqiPs",
  },
  {
    id: "wikipedia-speed-run-optimizer",
    title: "Wikipedia Speed Run Optimizer",
    skills: ["Python", "Claude",],
    description:
      "Uses graphs and a variety of searching algorithms to determine the shortest path from one article to another on Wikipedia.",
    years: "2026",
    images: ["Wikipedia-logo-v2.svg.webp"],
    githubUrl: "https://github.com/sachinkhandelwal1/wikipedia-speedrun",
  },
  {
    id: "walking-jumping-classifier",
    title: "Walking / Jumping Classifier",
    skills: ["Python", "Matplotlib", "Numpy", "pandas", "Scikit-learn", "h5py", "tkinter"],
    description:
      "Developed a machine learning model to classify human movement patterns as either walking or jumping based on accelerometer data.",
    years: "2026",
    images: [
      "walking-jumping-classifier-1.png",
      "walking-jumping-classifier-2.png",
      "walking-jumping-classifier-3.png",
    ],
    githubUrl: "https://github.com/benSchwarzz/ELEC292-Project",
  },
  {
    id: "The-Fronternac",
    title: "The Fronternac | aQuatonomous | 3rd Place RoboBoat 2026",
    skills: ["Altium", "Matlab", "LTspice", "Python"],
    description:
      "Supported electrical & autonomy teams in the development of an autonomous surface vessel. Major contributions include developing a custom battery board, truster analysis, autonomous docking, and custom GUI for mapping and navigation.",
    years: "2025-2026",
    images: [
      "the-fronternac-1.jpg",
      "the-fronternac-2.jpg",
      "the-fronternac-3.jpg",
      "the-fronternac-4.jpg",
      "the-fronternac-5.jpg",
      "the-fronternac-6.jpg",
      "the-fronternac-7.jpg",
    ],
  },
  {
    id: "assistive-bluetooth-mouse",
    title: "Head Controlled Assistive Bluetooth Mouse",
    skills: ["C", "ESP32", "BLE", "Python", "3D Printing"],
    description:
      "A head-controlled assistive Bluetooth mouse designed for individuals with limited mobility. Integrates custome 3D printed mounts, a joystick, buttons, and force sensitive resistor to smoothly translate user input into mouse movement, clicks and scrolls.",
    years: "2025",
    images: [
      "assistive-bluetooth-mouse-1.jpg",
      "assistive-bluetooth-mouse-2.png",
      "assistive-bluetooth-mouse-3.png",
    ],
  },
  {
    id: "cvt-temperature-sensor",
    title: " Continous Variable Transmission Temperature Sensor",
    skills: ["C", "Arduino", "SolidWorks", "KiCad"],
    description:
      "A temperature sensor for monitoring the temperature of a continuous variable transmission for the Queen's Baja SAE team. Temperature data saved to an SD card with timestamps for easy analysis and troubleshooting.",
    years: "2025",
    images: [
      "cvt-temperature-sensor-1.jpg",
      "cvt-temperature-sensor-2.png",
    ],
  },
  {
    id: "Nautical-Disaster",
    title: "Nautical Disaster | aQuatonomous",
    skills: [],
    description:
      "Autonomous Surface Vessel built for competition. I helped",
    years: "2024-2025",
    images: [
      "nautical-disaster-1.png",
    ],
  },
  {
    id: "water-filtration-system",
    title: "Water Filtration System",
    skills: ["C", "Arduino", "SolidWorks", "Excel"],
    description:
      "Water filtration system prototype for remote communities in Nunavut. Worked with a variety of pumps, motors, and sensors to design a system that can filter water and monitor the quality of the water.",
    years: "2024",
    images: [
      "water-filtration-system-1.png",
      "water-filtration-system-2.jpg",
    ],
  },
  {
    id: "Laser-Security-System",
    title: "Laser Security System",
    skills: ["C", "Arduino",],
    description:
      "Arduino based security system that uses lasers and photoresistors to detect intruders. The system can be armed and disarmed using a keypad and can trigger an alarm when an intruder is detected.",
    years: "2023 – 2024",
    images: [
      "laser-security-system-1.jpg",
    ],
  },
  {
    id: "digital-logic-fortune-teller",
    title: "Digital Logic Fortune Teller",
    skills: ["Digitl Logic", "Circuit Design"],
    description: "A digital logic fortune telling device taing 10 inputs and using 74-series logic to output a fortune based on the inputs.",
    years: "2023",
    images: [
      "digital-logic-fortune-teller-1.jpg",
      "digital-logic-fortune-teller-2.png",
    ],
  }
];
