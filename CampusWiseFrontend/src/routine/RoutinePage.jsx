
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import CampusWiseLogo from "../components/CampusWiseLogo";
import api from "../services/api";

import {
  days,
  sections,
  labSections,
  getStudentRoutine,
} from "./RoutineData";

import "./RoutinePage.css";
import "./RoutineEffects.css";

// =====================================
// TIME SLOTS
// =====================================

const TIME_SLOTS = [
  ["08:30", "10:00"],
  ["10:00", "11:30"],
  ["11:30", "13:00"],
  ["13:00", "14:30"],
  ["14:30", "16:00"],
  ["16:00", "17:30"],
];

// =====================================
// HELPER FUNCTIONS
// =====================================

const toMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const formatTime = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hour = hours % 12 || 12;

  return `${hour}:${String(minutes).padStart(2, "0")} ${period}`;
};

// =====================================
// CLASS CARD COMPONENT
// =====================================

function ClassCard({ course, compact = false }) {
  const isLab = course.type === "Lab";

  return (
    <article
      className={`cw-class-card ${
        isLab ? "cw-lab" : "cw-theory"
      } ${compact ? "cw-compact" : ""}`}
      title={`${course.courseName} | ${course.room}`}
    >
      <div className="cw-class-top">
        <span className="cw-course-code">
          {course.courseCode}
        </span>

        <span className="cw-class-type">
          {course.type}
        </span>
      </div>

      <h4>{course.courseName}</h4>

      <div className="cw-class-meta">
        <span>◷ {formatTime(course.startTime)}</span>
        <span>⌖ {course.room}</span>
        <span>♙ {course.faculty}</span>
      </div>

      {!compact && course.building && (
        <div className="cw-class-building">
          {course.building}
        </div>
      )}
    </article>
  );
}

// Match the profile section to Excel section labels (e.g. E + batch 44 -> 44-E).
// Never choose an unrelated section as a default.
const matchProfileSection = (profile) => {
  const rawSection = String(profile?.section ?? "").trim().toUpperCase();
  const rawBatch = String(profile?.batch ?? "").trim().toUpperCase();
  if (!rawSection) return "";

  const candidates = [rawSection];
  if (rawBatch) {
    candidates.push(`${rawBatch}-${rawSection}`);
  }
  return sections.find((item) =>
    candidates.includes(String(item).trim().toUpperCase())
  ) || "";
};

const matchProfileLab = (section, profile) => {
  const rawLab = String(profile?.lab_section ?? "").trim().toUpperCase();
  if (!section || !rawLab) return "";
  return (labSections[section] || []).find(
    (item) => String(item).trim().toUpperCase() === rawLab
  ) || "";
};

// =====================================
// MAIN ROUTINE PAGE
// =====================================

export default function RoutinePage() {
  const navigate = useNavigate();

  // No hardcoded section/lab: load the signed-in student's profile.
  const [section, setSection] = useState("");
  const [lab, setLab] = useState("");
  const [activeSection, setActiveSection] = useState("");
  const [activeLab, setActiveLab] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileNotice, setProfileNotice] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadMyRoutine = async () => {
      try {
        const response = await api.get("/auth/me/");
        if (cancelled) return;

        const mySection = matchProfileSection(response.data);
        const myLab = matchProfileLab(mySection, response.data);
        setSection(mySection);
        setLab(myLab);
        setActiveSection(mySection);
        setActiveLab(myLab);

        if (!mySection) {
          setProfileNotice("Your profile section does not match an available routine. Update your profile or choose a section below.");
        } else if (!myLab) {
          setProfileNotice("Your profile lab group is missing or not listed for this section. Choose a lab group below if needed.");
        } else {
          setProfileNotice("");
        }
      } catch (err) {
        if (cancelled) return;
        if (err.response?.status === 401) {
          navigate("/");
          return;
        }
        setProfileNotice("Could not load your profile. Please refresh the page or choose a section manually.");
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    };

    loadMyRoutine();
    return () => { cancelled = true; };
  }, [navigate]);

  // View options
  const [view, setView] = useState("grid");
  const [activeDay, setActiveDay] = useState("All");
  const [search, setSearch] = useState("");

  // Live clock
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  const today = now.toLocaleDateString("en-US", {
    weekday: "long",
  });

  const currentMinutes =
    now.getHours() * 60 + now.getMinutes();

  // =====================================
  // ROUTINE DATA
  // =====================================

  const routine = useMemo(() => {
    if (!activeSection) return [];
    return getStudentRoutine(
      activeSection,
      activeLab
    );
  }, [activeSection, activeLab]);

  const sortedRoutine = useMemo(() => {
    return [...routine].sort(
      (a, b) =>
        toMinutes(a.startTime) -
        toMinutes(b.startTime)
    );
  }, [routine]);

  const todayClasses = sortedRoutine.filter(
    (course) => course.day === today
  );

  // =====================================
  // LIVE CLASS STATUS
  // =====================================

  const currentClass = todayClasses.find(
    (course) =>
      toMinutes(course.startTime) <=
        currentMinutes &&
      toMinutes(course.endTime) >
        currentMinutes
  );

  const nextClass = todayClasses.find(
    (course) =>
      toMinutes(course.startTime) >
      currentMinutes
  );

  const remainingMinutes = nextClass
    ? toMinutes(nextClass.startTime) -
      currentMinutes
    : null;

  const nextClassCountdown =
    remainingMinutes !== null
      ? `${Math.floor(remainingMinutes / 60)}h ${
          remainingMinutes % 60
        }m`
      : null;

  // =====================================
  // STATISTICS
  // =====================================

  const weeklyHours = routine.reduce(
    (total, course) => {
      const duration =
        toMinutes(course.endTime) -
        toMinutes(course.startTime);

      return total + Math.max(0, duration) / 60;
    },
    0
  );

  // =====================================
  // SEARCH
  // =====================================

  const filteredRoutine = sortedRoutine.filter(
    (course) => {
      const courseText = [
        course.courseCode,
        course.courseName,
        course.faculty,
        course.room,
        course.building,
        course.type,
      ]
        .join(" ")
        .toLowerCase();

      return courseText.includes(
        search.toLowerCase().trim()
      );
    }
  );

  const displayedDays =
    activeDay === "All"
      ? days
      : [activeDay];

  // =====================================
  // BUTTON FUNCTIONS
  // =====================================

  const applyRoutine = () => {
    if (!section) return;
    setProfileNotice("");
    setActiveSection(section);
    setActiveLab((labSections[section] || []).includes(lab) ? lab : "");
    setSearch("");
    setActiveDay("All");
  };

  const changeSection = (value) => {
    setSection(value);
    setLab(labSections[value]?.[0] || "");
  };

  const selectDay = (day) => {
    setActiveDay(day);

    if (day !== "All") {
      setView("agenda");
    }
  };

  const printRoutine = () => {
    setView("grid");
    setActiveDay("All");
    setSearch("");

    setTimeout(() => {
      window.print();
    }, 250);
  };

  // =====================================
  // JSX
  // =====================================

  return (
    <div className="routine-page">

      {/* =========================
          HEADER
      ========================= */}

      <header className="cw-topbar">
        <div className="cw-topbar-inner">

          <div className="cw-brand">
            <CampusWiseLogo size="sm" showTagline={false} />
          </div>

          <div className="cw-top-actions">

            <button
              type="button"
              className="cw-back-button"
              onClick={() =>
                navigate("/dashboard")
              }
            >
              <span>←</span>
              <span>Back to Dashboard</span>
            </button>

            <button
              type="button"
              className="cw-bell-button"
              title="Notifications coming soon"
              aria-label="Notifications coming soon"
              disabled
            >
              🔔
            </button>

            <button
              type="button"
              className="cw-profile-button"
              onClick={() =>
                navigate("/profile")
              }
              title="My Profile"
            >
              <span className="cw-avatar">
                S
              </span>

              <span className="cw-profile-text">
                <strong>Student</strong>
                <small>My Profile</small>
              </span>

              <span className="cw-chevron">
                ⌄
              </span>
            </button>

          </div>
        </div>
      </header>

      {/* =========================
          MAIN CONTENT
      ========================= */}

      <main className="cw-main">

        {/* =====================
            HERO
        ===================== */}

        <section className="cw-hero">

          <div className="cw-hero-content">

            <span className="cw-hero-tag">
              <span className="cw-green-dot" />
              YOUR ACADEMIC COMPANION
            </span>

            <h1>
              My Class Routine
              <span className="cw-hero-period">
                .
              </span>
            </h1>

            <p>
              Stay organized, stay ahead.
              Your personalized academic
              schedule, all in one place.
            </p>

            <div className="cw-hero-chips">
              <span>
                Software Engineering
              </span>

              <span>
                Section {activeSection}
              </span>

              <span>
                Lab {activeLab || "N/A"}
              </span>
            </div>

          </div>

          <div className="cw-hero-side">

            <div className="cw-hero-calendar">

              <span className="cw-hero-calendar-label">
                TODAY'S SCHEDULE
              </span>

              <strong>{today}</strong>

              <span>
                {todayClasses.length} classes
                scheduled
              </span>

            </div>

            <button
              type="button"
              className="cw-hero-export"
              onClick={printRoutine}
            >
              ↓ Download Routine
            </button>

          </div>

        </section>

        {/* =====================
            ROUTINE SELECTOR
        ===================== */}

        <section className="cw-selector-panel">

          <div className="cw-selector-summary">

            <div className="cw-section-icon">
              {activeSection}
            </div>

            <div>

              <span className="cw-muted-label">
                YOUR SELECTED ROUTINE
              </span>

              <h3>
                Section {activeSection}

                <span className="cw-summary-dot">
                  •
                </span>

                Lab {activeLab || "N/A"}
              </h3>

              <p>
                Switch sections to explore
                other schedules
              </p>

            </div>
          </div>

          {profileNotice && (
            <p role="status" style={{ margin: "0 0 12px", color: "#a15c00" }}>
              {profileNotice}
            </p>
          )}

          <div className="cw-selector-form">

            <label>
              Theory Section

              <select
                value={section}
                disabled={profileLoading}
                onChange={(e) =>
                  changeSection(
                    e.target.value
                  )
                }
              >
                <option value="">{profileLoading ? "Loading your section..." : "Select a section"}</option>
                {sections.map((item) => (
                  <option
                    key={item}
                    value={item}
                  >
                    Section {item}
                  </option>
                ))}
              </select>

            </label>

            <label>
              Lab Group

              <select
                value={lab}
                disabled={profileLoading || !section}
                onChange={(e) =>
                  setLab(e.target.value)
                }
              >
                <option value="">Select a lab group</option>
                {!(labSections[section] || []).length && (
                  <option value="">No lab group listed</option>
                )}
                {(labSections[section] || []).map(
                  (item) => (
                    <option
                      key={item}
                      value={item}
                    >
                      Lab {item}
                    </option>
                  )
                )}
              </select>

            </label>

            <button
              type="button"
              className="cw-primary-button"
              onClick={applyRoutine}
              disabled={profileLoading || !section}
            >
              Apply →
            </button>

          </div>

        </section>

        {/* =====================
            STATISTICS
        ===================== */}

        <section className="cw-stats">

          <div className="cw-stat">

            <div className="cw-stat-icon cw-blue-icon">
              ▦
            </div>

            <p>Today's Classes</p>

            <h2>
              {todayClasses.length}
            </h2>

            <span>
              Scheduled for {today}
            </span>

          </div>

          <div className="cw-stat">

            <div className="cw-stat-icon cw-violet-icon">
              ▤
            </div>

            <p>Weekly Classes</p>

            <h2>
              {routine.length}
            </h2>

            <span>
              Total lectures & labs
            </span>

          </div>

          <div className="cw-stat">

            <div className="cw-stat-icon cw-teal-icon">
              ◷
            </div>

            <p>Weekly Contact Hours</p>

            <h2>
              {weeklyHours.toFixed(1)}
              <small> hrs</small>
            </h2>

            <span>
              Total scheduled time
            </span>

          </div>

          <div className="cw-stat">

            <div className="cw-stat-icon cw-orange-icon">
              ⌁
            </div>

            <p>Selected Lab</p>

            <h2>
              {activeLab || "N/A"}
            </h2>

            <span>
              Section {activeSection}
            </span>

          </div>

        </section>

        {/* =====================
            LIVE CLASS STATUS
        ===================== */}

        <section className="cw-status-panel">

          <div className="cw-status-left">

            <div className="cw-status-symbol">
              ◷
            </div>

            <div>

              <span className="cw-muted-label">
                LIVE CLASS STATUS
              </span>

              {currentClass ? (
                <>
                  <h3>
                    Class in Progress
                  </h3>

                  <p>
                    {currentClass.courseName}
                    {" • "}
                    Room {currentClass.room}
                  </p>
                </>
              ) : nextClass ? (
                <>
                  <h3>
                    Next Up:{" "}
                    {nextClass.courseName}
                  </h3>

                  <p>
                    {formatTime(
                      nextClass.startTime
                    )}
                    {" • "}
                    Room {nextClass.room}
                  </p>
                </>
              ) : (
                <>
                  <h3>
                    No More Classes Today
                  </h3>

                  <p>
                    You're all caught up
                    for today.
                  </p>
                </>
              )}

            </div>

          </div>

          <div className="cw-status-right">

            {currentClass ? (
              <>
                <small>
                  ONGOING NOW
                </small>
                <strong>
                  Live Class
                </strong>
              </>
            ) : nextClass ? (
              <>
                <small>
                  STARTS IN
                </small>
                <strong>
                  {nextClassCountdown}
                </strong>
              </>
            ) : (
              <>
                <small>STATUS</small>
                <strong>
                  All Done ✓
                </strong>
              </>
            )}

          </div>

        </section>

        {/* =====================
            TODAY'S CLASSES
        ===================== */}

        <section className="cw-panel cw-today-panel">

          <div className="cw-panel-heading">

            <div>

              <span className="cw-section-overline">
                YOUR DAY AT A GLANCE
              </span>

              <h2>
                Today's Classes
              </h2>

              <p>
                {today}
                {" • "}
                Section {activeSection}
                {" • "}
                Lab {activeLab || "N/A"}
              </p>

            </div>

            <span className="cw-count-pill">
              {todayClasses.length} Classes
            </span>

          </div>

          {todayClasses.length > 0 ? (

            <div className="cw-today-list">

              {todayClasses.map(
                (course) => (
                  <ClassCard
                    key={course.id}
                    course={course}
                  />
                )
              )}

            </div>

          ) : (

            <div className="cw-empty-state">

              <span>☀</span>

              <h3>
                No classes today
              </h3>

              <p>
                Enjoy your free time!
              </p>

            </div>

          )}

        </section>

        {/* =====================
            WEEKLY ROUTINE
        ===================== */}

        <section className="cw-panel cw-weekly-panel">

          <div className="cw-panel-heading">

            <div>

              <span className="cw-section-overline">
                ACADEMIC PLANNER
              </span>

              <h2>
                Weekly Timetable
              </h2>

              <p>
                Section {activeSection}
                {" • "}
                Lab {activeLab || "N/A"}
              </p>

            </div>

            <div className="cw-view-switch">

              <button
                type="button"
                className={
                  view === "grid"
                    ? "active"
                    : ""
                }
                onClick={() => {
                  setView("grid");
                  setActiveDay("All");
                }}
              >
                ▦ Grid View
              </button>

              <button
                type="button"
                className={
                  view === "agenda"
                    ? "active"
                    : ""
                }
                onClick={() =>
                  setView("agenda")
                }
              >
                ☷ Agenda
              </button>

            </div>

          </div>

          {/* SEARCH */}

          <div className="cw-toolbar">

            <div className="cw-search-wrap">

              <span>⌕</span>

              <input
                type="search"
                placeholder="Search courses, faculty, room..."
                value={search}
                onChange={(e) =>
                  setSearch(
                    e.target.value
                  )
                }
              />

            </div>

            <div className="cw-legend">

              <span>
                <i className="cw-legend-theory" />
                Theory
              </span>

              <span>
                <i className="cw-legend-lab" />
                Lab
              </span>

            </div>

          </div>

          {/* DAY FILTERS */}

          <div className="cw-days">

            <button
              type="button"
              className={
                activeDay === "All"
                  ? "active"
                  : ""
              }
              onClick={() => {
                setActiveDay("All");
                setView("grid");
              }}
            >
              All Days
            </button>

            {days.map((day) => (

              <button
                type="button"
                key={day}
                className={
                  activeDay === day
                    ? "active"
                    : ""
                }
                onClick={() =>
                  selectDay(day)
                }
              >
                {day.slice(0, 3)}

                <span>
                  {
                    routine.filter(
                      (course) =>
                        course.day === day
                    ).length
                  }
                </span>
              </button>

            ))}

          </div>

          {/* GRID VIEW */}

          {view === "grid" ? (

            <div className="cw-grid-scroll">

              <div className="cw-timetable">

                <div className="cw-grid-day cw-grid-time-label">
                  Time
                </div>

                {days.map((day) => (

                  <div
                    key={day}
                    className={`cw-grid-day ${
                      day === today
                        ? "cw-grid-today"
                        : ""
                    }`}
                  >
                    {day.slice(0, 3)}

                    {day === today && (
                      <small>
                        Today
                      </small>
                    )}
                  </div>

                ))}

                {TIME_SLOTS.map(
                  ([start, end]) => (

                    <React.Fragment key={start}>

                      <div className="cw-grid-time">

                        <strong>
                          {formatTime(start)}
                        </strong>

                        <span>
                          {formatTime(end)}
                        </span>

                      </div>

                      {days.map((day) => {

                        const classes =
                          filteredRoutine.filter(
                            (course) =>
                              course.day === day &&
                              course.startTime >= start &&
                              course.startTime < end
                          );

                        return (

                          <div
                            key={`${day}-${start}`}
                            className={`cw-grid-cell ${
                              day === today
                                ? "cw-highlight-cell"
                                : ""
                            }`}
                          >

                            {classes.length ? (

                              classes.map(
                                (course) => (

                                  <ClassCard
                                    key={course.id}
                                    course={course}
                                    compact
                                  />

                                )
                              )

                            ) : (

                              <span className="cw-grid-empty">
                                ·
                              </span>

                            )}

                          </div>

                        );
                      })}

                    </React.Fragment>

                  )
                )}

              </div>

            </div>

          ) : (

            /* AGENDA VIEW */

            <div className="cw-agenda">

              {displayedDays.map((day) => {

                const classes =
                  filteredRoutine.filter(
                    (course) =>
                      course.day === day
                  );

                return (

                  <div
                    className="cw-agenda-day"
                    key={day}
                  >

                    <div className="cw-agenda-heading">

                      <h3>
                        {day}
                      </h3>

                      <span>
                        {classes.length} classes
                      </span>

                    </div>

                    {classes.length ? (

                      <div className="cw-agenda-cards">

                        {classes.map(
                          (course) => (

                            <ClassCard
                              key={course.id}
                              course={course}
                            />

                          )
                        )}

                      </div>

                    ) : (

                      <p className="cw-agenda-empty">
                        No classes scheduled
                      </p>

                    )}

                  </div>

                );
              })}

            </div>

          )}

          {/* PRINT FOOTER */}

          <div className="cw-table-footer">

            <span>
              CampusWise
              {" • "}
              Section {activeSection}
              {" • "}
              Lab {activeLab || "N/A"}
            </span>

            <button
              type="button"
              onClick={printRoutine}
            >
              ↓ Print / Save PDF
            </button>

          </div>

        </section>

        {/* =====================
            FOOTER
        ===================== */}

        <footer className="cw-footer">

          <span>
            © CampusWise • Made for smarter student life
          </span>

          <span>
            Fall 2026 • DIU SWE Excel Routine
          </span>

        </footer>

      </main>

    </div>
  );
}
