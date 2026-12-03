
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
