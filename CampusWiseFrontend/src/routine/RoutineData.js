
export const routineData = [
  {
    id: 1,
    courseCode: "SE333",
    courseName: "Artificial Intelligence",
    faculty: "CP",
    day: "Wednesday",
    startTime: "08:30",
    endTime: "10:00",
    room: "1504",
    building: "Knowledge Tower",
    section: "B",
    labSection: null,
    type: "Theory",
  },
  {
    id: 2,
    courseCode: "SE332",
    courseName: "Information System Security",
    faculty: "IAT",
    day: "Wednesday",
    startTime: "11:30",
    endTime: "13:00",
    room: "1415B",
    building: "Knowledge Tower",
    section: "B",
    labSection: null,
    type: "Theory",
  },
  {
    id: 3,
    courseCode: "SE331",
    courseName: "Software Engineering Design",
    faculty: "RUA",
    day: "Sunday",
    startTime: "14:30",
    endTime: "16:00",
    room: "ONLINE",
    building: "Online",
    section: "B",
    labSection: "B2",
    type: "Lab",
  },
  {
    id: 4,
    courseCode: "SE334",
    courseName: "Artificial Intelligence Lab",
    faculty: "CP",
    day: "Saturday",
    startTime: "13:00",
    endTime: "14:30",
    room: "710",
    building: "Knowledge Tower",
    section: "B",
    labSection: "B2",
    type: "Lab",
  },
];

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

// 16 Sections: A to P
export const sections = [
  "A", "B", "C", "D",
  "E", "F", "G", "H",
  "I", "J", "K", "L",
  "M", "N", "O", "P",
];

// Exactly 2 lab groups per section
export const labSections = Object.fromEntries(
  sections.map((section) => [
    section,
    [`${section}1`, `${section}2`],
  ])
);

// Filter routine by section and lab group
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
