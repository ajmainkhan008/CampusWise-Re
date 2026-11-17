
import React, { useState } from "react";
import {
  days,
  sections,
  labSections,
  getStudentRoutine,
} from "./RoutineData";
import "./RoutinePage.css";

const timeSlots = [
  { start: "08:30", end: "10:00" },
  { start: "10:00", end: "11:30" },
  { start: "11:30", end: "13:00" },
  { start: "13:00", end: "14:30" },
  { start: "14:30", end: "16:00" },
  { start: "16:00", end: "17:30" },
];

const formatTime = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hour = hours % 12 || 12;
  return `${hour}:${String(minutes).padStart(2, "0")} ${period}`;
};

const RoutinePage = () => {
  const [section, setSection] = useState("B");
  const [lab, setLab] = useState("B2");
  const [selectedSection, setSelectedSection] = useState("B");
  const [selectedLab, setSelectedLab] = useState("B2");
  const [view, setView] = useState("weekly");
  const [search, setSearch] = useState("");
  const [selectedDay, setSelectedDay] = useState("All");

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
  });

  const studentRoutine = getStudentRoutine(
    selectedSection,
    selectedLab
  );

  const sortedRoutine = [...studentRoutine].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );

  const todayClasses = sortedRoutine.filter(
    (course) => course.day === today
  );

  const calculateDuration = (course) => {
    const [sh, sm] = course.startTime.split(":").map(Number);
    const [eh, em] = course.endTime.split(":").map(Number);

    return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
  };

  const weeklyHours = studentRoutine.reduce(
    (total, course) => total + calculateDuration(course),
    0
  );

  const filteredRoutine = sortedRoutine.filter((course) => {
    const query = search.toLowerCase().trim();

    const matchesSearch = [
      course.courseCode,
      course.courseName,
      course.faculty,
      course.room,
      course.building,
    ]
      .some((value) =>
        String(value || "").toLowerCase().includes(query)
      );

    const matchesDay =
      selectedDay === "All" || course.day === selectedDay;

    return matchesSearch && matchesDay;
  });

  const applyRoutine = () => {
    setSelectedSection(section);
    setSelectedLab(lab);
  };

  const handleSectionChange = (value) => {
    setSection(value);
    setLab(`${value}1`);
  };

  const renderClassCard = (course) => (
    <div
      className={`routine-class-card ${
        course.type === "Lab" ? "lab-class" : "theory-class"
      }`}
      key={course.id}
    >
      <div className="routine-class-top">
        <strong>{course.courseCode}</strong>
        <span>{course.type}</span>
      </div>

      <h4>{course.courseName}</h4>
      <p>Faculty: {course.faculty}</p>
      <p>Room: {course.room}</p>

      <div className="routine-class-time">
        {formatTime(course.startTime)} -{" "}
        {formatTime(course.endTime)}
      </div>
    </div>
  );

  return (
    <div className="routine-page">
      {/* Hero Section */}
      <section className="routine-hero">
        <div>
          <p className="routine-eyebrow">
            CAMPUSWISE / CLASS ROUTINE
          </p>
          <h1>My Class Routine</h1>
          <p>
            Your personalized class schedule
            <br />
            Section {selectedSection} • Lab {selectedLab}
          </p>
        </div>

        <button
          className="routine-print-btn"
          onClick={() => window.print()}
        >
          Print / Save as PDF
        </button>
      </section>

      {/* Routine Selector */}
      <section className="routine-selector">
        <div className="routine-section-heading">
          <div>
            <h2>Assigned Routine</h2>
            <p>Choose your theory section and lab group</p>
          </div>
          <div className="routine-current-profile">
            Section {selectedSection} • Lab {selectedLab}
          </div>
        </div>

        <div className="routine-selector-controls">
          <div className="routine-field">
            <label>Section</label>
            <select
              value={section}
              onChange={(e) =>
                handleSectionChange(e.target.value)
              }
            >
              {sections.map((item) => (
                <option key={item} value={item}>
                  Section {item}
                </option>
              ))}
            </select>
          </div>

          <div className="routine-field">
            <label>Lab Group</label>
            <select
              value={lab}
              onChange={(e) => setLab(e.target.value)}
            >
              {labSections[section].map((item) => (
                <option key={item} value={item}>
                  Lab {item}
                </option>
              ))}
            </select>
          </div>

          <button
            className="routine-apply-btn"
            onClick={applyRoutine}
          >
            Apply Routine
          </button>
        </div>
      </section>

      {/* Statistics */}
      <section className="routine-stats">
        <div className="routine-stat-card">
          <p>Today's Classes</p>
          <h2>{todayClasses.length}</h2>
          <span>{today}</span>
        </div>

        <div className="routine-stat-card">
          <p>Weekly Classes</p>
          <h2>{studentRoutine.length}</h2>
          <span>Total scheduled classes</span>
        </div>

        <div className="routine-stat-card">
          <p>Weekly Contact Hours</p>
          <h2>{weeklyHours.toFixed(1)} hrs</h2>
          <span>Class hours per week</span>
        </div>

        <div className="routine-stat-card">
          <p>Active Profile</p>
          <h2>{selectedSection} / {selectedLab}</h2>
          <span>Selected section and lab</span>
        </div>
      </section>

      {/* Today's Lectures */}
      <section className="routine-today">
        <div className="routine-section-heading">
          <div>
            <h2>Today's Lectures ({today})</h2>
            <p>
              Section {selectedSection} • Lab {selectedLab}
            </p>
          </div>
          <div className="routine-current-profile">
            {todayClasses.length} classes today
          </div>
        </div>

        {todayClasses.length === 0 ? (
          <div className="routine-empty">
            No classes scheduled for today.
          </div>
        ) : (
          <div className="routine-today-grid">
            {todayClasses.map(renderClassCard)}
          </div>
        )}
      </section>

      {/* Full Routine */}
      <section className="routine-weekly">
        <div className="routine-section-heading">
          <div>
            <h2>Full Class Routine</h2>
            <p>
              Section {selectedSection} • Lab {selectedLab}
            </p>
          </div>
          <div className="routine-view-buttons">
            <button
              className={view === "weekly" ? "active" : ""}
              onClick={() => setView("weekly")}
            >
              Overall Routine Grid
            </button>
            <button
              className={view === "daily" ? "active" : ""}
              onClick={() => setView("daily")}
            >
              Day-by-Day
            </button>
          </div>
        </div>

        {/* Search */}
        <input
          className="routine-search"
          type="search"
          placeholder="Search course code, title, faculty, room..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {/* Day Filter */}
        <div className="routine-day-filters">
          <button
            className={selectedDay === "All" ? "active" : ""}
            onClick={() => setSelectedDay("All")}
          >
            All Days
          </button>

          {days.map((day) => (
            <button
              key={day}
              className={selectedDay === day ? "active" : ""}
              onClick={() => setSelectedDay(day)}
            >
              {day}{" "}
              {filteredRoutine.filter((c) => c.day === day).length}
            </button>
          ))}
        </div>

        {view === "daily" ? (
          <div className="routine-today-grid">
            {filteredRoutine.length ? (
              filteredRoutine.map(renderClassCard)
            ) : (
              <div className="routine-empty">
                No matching classes found.
              </div>
            )}
          </div>
        ) : (
          <div className="routine-grid-scroll">
            <div className="routine-weekly-grid">
              <div className="routine-grid-header time-header">
                Time
              </div>

              {days.map((day) => (
                <div
                  key={day}
                  className={`routine-grid-header ${
                    day === today ? "today-header" : ""
                  }`}
                >
                  {day}
                  {day === today && (
                    <span className="routine-today-badge">
                      Today
                    </span>
                  )}
                </div>
              ))}

              {timeSlots.map((slot) => (
                <React.Fragment key={slot.start}>
                  <div className="routine-time-cell">
                    {formatTime(slot.start)} -{" "}
                    {formatTime(slot.end)}
                  </div>

                  {days.map((day) => {
                    const classes = filteredRoutine.filter(
                      (course) =>
                        course.day === day &&
                        course.startTime < slot.end &&
                        course.endTime > slot.start
                    );

                    return (
                      <div
                        key={`${day}-${slot.start}`}
                        className={`routine-grid-cell ${
                          day === today ? "today-cell" : ""
                        }`}
                      >
                        {classes.length ? (
                          classes.map(renderClassCard)
                        ) : (
                          <span className="routine-empty-slot">
                            •
                          </span>
                        )}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        <div className="routine-grid-footer">
          <span>
            CampusWise • Section {selectedSection} •
            Lab {selectedLab}
          </span>
          <button onClick={() => window.print()}>
            Print / Download Routine
          </button>
        </div>
      </section>
    </div>
  );
};

export default RoutinePage;
