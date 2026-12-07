
import scrapedRoutine from "../data/routine_all.json";

// Convert Excel routine records into CampusWise format
export const routineData = scrapedRoutine
  .filter((item) => item.section && item.course_code)
  .map((item, index) => {
    const isLab = Boolean(item.lab_group);

    const room = String(item.room || "TBA");

    let building = "Not specified";

    if (room.toLowerCase().includes("annex")) {
      building = "Annex";
    } else if (room.toLowerCase().includes("online")) {
      building = "Online";
    }

    return {
      id: index + 1,
      courseCode: item.course_code,
      courseName: item.course_code,
      faculty: item.faculty || "TBA",
      day: item.day,
      startTime: item.start_time,
      endTime: item.end_time,
      room: room,
      building: building,
      section: item.section,
      labSection: item.lab_group || null,
      type: isLab ? "Lab" : "Theory",
    };
  });

// Weekly class days
export const days = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
];

// Extract actual batch-sections from Excel
export const sections = [
  ...new Set(routineData.map((item) => item.section)),
].sort((a, b) =>
  a.localeCompare(b, undefined, { numeric: true })
);

// Extract real lab groups for each section
export const labSections = Object.fromEntries(
  sections.map((section) => [
    section,
    [
      ...new Set(
        routineData
          .filter(
            (item) =>
              item.section === section &&
              item.labSection
          )
          .map((item) => item.labSection)
      ),
    ].sort(),
  ])
);

// Filter by selected batch-section and lab group
export const getStudentRoutine = (
  selectedSection,
  selectedLab
) => {
  return routineData.filter((course) => {
    if (course.section !== selectedSection) {
      return false;
    }

    if (course.type === "Theory") {
      return true;
    }

    return course.labSection === selectedLab;
  });
};

export const courseNames = {
  // SOFTWARE ENGINEERING - CORE
  "SE 111": "Computer Fundamentals",
  "SE 112": "Computer Fundamentals Lab",
  "SE 113": "Introduction to Software Engineering",
  "SE 121": "Structured Programming",
  "SE 122": "Structured Programming Lab",
  "SE 123": "Discrete Mathematics",
  "SE 131": "Data Structure",
  "SE 132": "Data Structure Lab",
  "SE 133": "Software Development Capstone Project",

  "SE 211": "Object Oriented Concepts",
  "SE 212": "Software Requirement Specifications & Analysis",
  "SE 213": "Digital Electronics & Logic Design",
  "SE 214": "Algorithms Design & Analysis",
  "SE 215": "Algorithms Design & Analysis Lab",
  "SE 216": "Object Oriented Programming",
  "SE 217": "Object Oriented Programming Lab",
  "SE 221": "Object Oriented Design",
  "SE 222": "Computer Architecture",
  "SE 223": "Database System",
  "SE 224": "Database System Lab",
  "SE 225": "Data Communication & Computer Networking",
  "SE 226": "Data Communication & Computer Networking Lab",
  "SE 231": "System Analysis & Design Capstone Project",
  "SE 232": "Operating System & System Programming",
  "SE 233": "Operating System & System Programming Lab",
  "SE 234": "Theory of Computing",
  "SE 235": "Desktop & Web Programming",
  "SE 236": "Desktop & Web Programming Lab",

  "SE 311": "Design Pattern",
  "SE 312": "Software Quality Assurance and Testing",
  "SE 313": "Software Quality Assurance & Testing Lab",
  "SE 321": "Software Engineering Web Application",
  "SE 322": "Software Engineering Web Application Lab",
  "SE 323": "Software Architecture & Design",
  "SE 331": "Software Engineering Design Capstone Project",
  "SE 332": "Information System Security",
  "SE 333": "Artificial Intelligence",
  "SE 334": "Artificial Intelligence Lab",
  "SE 341": "Numerical Analysis",
  "SE 342": "Compiler Design",

  "SE 411": "Software Project Management & Documentation",
  "SE 431": "Final Year Project / Thesis / Internship",
  "SE 441": "Software Engineering Professional Ethics",
  "SE 442": "Management Information System",
  "SE 444": "Data Warehouse & Data Mining",
  "SE 447": "Human Computer Interaction",
  "SE 532": "Introduction to Robotics",
  "SE 544": "Introduction to Machine Learning",
  "SE 599": "Research Methodology & Scientific Writing",

  // GENERAL EDUCATION
  "ENG 101": "English I",
  "BNS 101": "Bangladesh Studies",
  "MAT 101": "Mathematics I",
  "MAT 102": "Mathematics II",
  "PHY 101": "Physics I",
  "STA 101": "Statistics I",
  "AOL 101": "Art of Living",
  "EMP 101": "Employability 360",
  "GE 235": "Principles of Accounting, Business & Economics",
  "GE 324": "Business Analysis & Communication",

  // DATA SCIENCE
  "DS 331": "Introduction to Data Science and Data Management & Analysis",
  "DS 332": "Introduction to Data Science and Data Management & Analysis Lab",
  "DS 411": "Statistical Data Analysis",
  "DS 412": "Statistical Data Analysis Lab",
  "DS 421": "Machine Learning Driven Data Analysis I",
  "DS 422": "Machine Learning Driven Data Analysis Lab I",
  "DS 423": "Machine Learning Driven Data Analysis II and Communicating Data Insights",
  "DS 424": "Machine Learning Driven Data Analysis II and Communicating Data Insights Lab",
  "DS 431": "Data Science Major Capstone Project",

  // CYBER SECURITY
  "CS 211": "Cyber Security Fundamentals",
  "CS 312": "System Security",
  "CS 323": "Cryptography and Secure Application",
  "CS 334": "Ethical Hacking & Countermeasures",
  "CS 335": "Ethical Hacking & Countermeasures Lab",
  "CS 336": "Security Analysis & Penetration Testing",
  "CS 337": "Security Analysis & Penetration Testing Lab",
  "CS 418": "Network & Communication Security",
  "CS 422": "Digital Forensic",
  "CS 439": "Cyber Security Major Capstone Project",

  // ROBOTICS & EMBEDDED SYSTEMS
  "RE 331": "Embedded Programming",
  "RE 332": "Embedded Programming Lab",
  "RE 411": "Embedded Systems Design & Development",
  "RE 412": "Embedded Systems Design & Development Lab",
  "RE 421": "Robotic Process Automation Design & Development",
  "RE 422": "Robotic Process Automation Design & Development Lab",
  "RE 423": "Advanced Robotics",
  "RE 424": "Advanced Robotics Lab",
  "RE 431": "Robotics & Embedded Systems Major Capstone Project",

  // OLDER SWE CURRICULUM
  "SWE 213": "Computer Algorithms with Lab",
  "SWE 311": "Computer Architecture & Organization",
  "SWE 321": "Data Communication with Lab",
  "SWE 331": "Object Oriented Software Development (Lab Based)",
  "SWE 332": "Software Engineering Project II (Web Programming)",
  "SWE 333": "Desktop & Web Programming with Lab",
  "SWE 411": "Computer Network with Lab",
  "SWE 412": "Management Information System",
  "SWE 413": "Software Engineering and Cyber Laws",
  "SWE 422": "Numerical Analysis with Lab",
  "SWE 426": "Distributive Computing and Networking Security with Lab",
  "SWE 438": "Internet Marketing with Lab",
  "SWE 439": "Project Thesis",
};

// Normalizes codes such as SE312, SE-312 and SE 312.
export const normalizeCourseCode = (code) => {
  const normalized = String(code || "")
    .trim()
    .toUpperCase()
    .replace(/[\s_-]+/g, "");

  const match = normalized.match(/^([A-Z]+)(\d+[A-Z]?)$/);

  return match
    ? `${match[1]} ${match[2]}`
    : String(code || "").trim().toUpperCase();
};

// Returns the matching name without changing the routine data.
export const getCourseName = (code, fallbackName = "") => {
  const normalized = normalizeCourseCode(code);

  return courseNames[normalized] || fallbackName || "";
};

// Adds course names only to classes already present.
export const enrichRoutineCourses = (routine = []) => {
  return routine.map((course) => {
    const code = normalizeCourseCode(course.courseCode);

    return {
      ...course,
      courseCode: code,
      courseName: getCourseName(code, course.courseName),
    };
  });
};
