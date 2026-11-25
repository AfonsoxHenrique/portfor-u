const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Everything the user typed goes through this before it touches the HTML.
const esc = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// "2026-03" -> "Mar 2026"
const formatMonth = (ym) => {
  if (!ym || typeof ym !== "string") return "";
  const [year, month] = ym.split("-");
  const name = MONTHS[Number(month) - 1];
  return name ? `${name} ${year}` : year;
};

const formatRange = (start, end) => {
  const from = formatMonth(start);
  const to = end ? formatMonth(end) : "Present";
  if (!from) return end ? to : "";
  return `${from} – ${to}`;
};

const stripProtocol = (url) => String(url ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");

// Multi-line descriptions become bullet points; a single line stays a paragraph.
const renderText = (text) => {
  const lines = String(text ?? "")
    .split("\n")
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);
  if (lines.length === 0) return "";
  if (lines.length === 1) return `<p class="body">${esc(lines[0])}</p>`;
  return `<ul>${lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>`;
};

const section = (title, inner) =>
  inner ? `<section><h2>${esc(title)}</h2>${inner}</section>` : "";

const entry = ({ title, subtitle, meta, body }) => `
  <div class="entry">
    <div class="row">
      <div class="title">${esc(title)}</div>
      <div class="meta">${esc(meta)}</div>
    </div>
    ${subtitle ? `<div class="subtitle">${esc(subtitle)}</div>` : ""}
    ${body ?? ""}
  </div>`;

const byNewest = (a, b) => {
  // Current roles (no end date) first, then newest start date. "YYYY-MM" sorts as text.
  const aEnd = a.endDate || "9999-99";
  const bEnd = b.endDate || "9999-99";
  if (aEnd !== bEnd) return aEnd < bEnd ? 1 : -1;
  return String(b.startDate ?? "").localeCompare(String(a.startDate ?? ""));
};

const CSS = `
  @page { size: A4; margin: 14mm 15mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, "Helvetica Neue", Helvetica, Roboto, Arial, sans-serif;
    font-size: 10.5pt;
    line-height: 1.42;
    color: #1a1a1a;
  }
  h1 { font-size: 22pt; margin: 0; letter-spacing: 0.2px; }
  .headline { font-size: 11.5pt; color: #444; margin-top: 2px; }
  .contact { margin-top: 6px; font-size: 9.5pt; color: #444; }
  .contact span + span::before { content: "  |  "; color: #999; }
  h2 {
    font-size: 10pt;
    text-transform: uppercase;
    letter-spacing: 1.2px;
    color: #111;
    border-bottom: 1px solid #bbb;
    padding-bottom: 3px;
    margin: 16px 0 8px;
    break-after: avoid;
    page-break-after: avoid;
  }
  .entry { margin-bottom: 9px; break-inside: avoid; page-break-inside: avoid; }
  .row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .title { font-weight: 700; }
  .meta { font-size: 9.5pt; color: #555; white-space: nowrap; }
  .subtitle { color: #333; font-style: italic; }
  .body { margin: 3px 0 0; }
  .tech { margin: 3px 0 0; font-size: 9.5pt; color: #444; }
  ul { margin: 3px 0 0; padding-left: 16px; }
  li { margin-bottom: 1.5px; }
`;

/**
 * @param {object} data     { profile, experience[], projects[], education[] }
 * @param {object} options  { summary, experience, projects, education, skills } (booleans, default true)
 * @returns {string} full HTML document
 */
export function buildResumeHtml(data = {}, options = {}) {
  const { profile = {}, experience = [], projects = [], education = [] } = data;
  const show = { summary: true, experience: true, projects: true, education: true, skills: true, ...options };

  const name = profile.fullName || [profile.firstName, profile.lastName].filter(Boolean).join(" ") || "Your Name";

  const contact = [
    profile.email,
    profile.phone,
    profile.location,
    profile.linkedin && stripProtocol(profile.linkedin),
    profile.portfolio && stripProtocol(profile.portfolio),
  ]
    .filter(Boolean)
    .map((item) => `<span>${esc(item)}</span>`)
    .join("");

  const summaryHtml = show.summary && profile.bio ? `<p class="body">${esc(profile.bio)}</p>` : "";

  const experienceHtml = show.experience
    ? [...experience]
        .sort(byNewest)
        .map((job) =>
          entry({
            title: job.jobTitle,
            subtitle: [job.company, job.location, job.workArrangement].filter(Boolean).join(" · "),
            meta: formatRange(job.startDate, job.currentlyWorkHere ? null : job.endDate),
            body: renderText(job.description),
          })
        )
        .join("")
    : "";

  const projectsHtml = show.projects
    ? [...projects]
        .sort(byNewest)
        .map((project) => {
          const link = (project.links ?? [])[0];
          const tech = (project.techStack ?? []).join(", ");
          return entry({
            title: project.title,
            subtitle: [project.role, link && stripProtocol(link)].filter(Boolean).join(" · "),
            meta: formatRange(project.startDate, project.endDate),
            body:
              renderText(project.summary || project.description) +
              (tech ? `<p class="tech"><strong>Tech:</strong> ${esc(tech)}</p>` : ""),
          });
        })
        .join("")
    : "";

  const educationHtml = show.education
    ? [...education]
        .sort(byNewest)
        .map((item) =>
          entry({
            title: [item.qualification, item.fieldOfStudy].filter(Boolean).join(", ") || item.school || item.institution,
            subtitle: item.qualification || item.fieldOfStudy ? item.school || item.institution : "",
            meta: formatRange(item.startDate, item.endDate),
            body: renderText(item.description),
          })
        )
        .join("")
    : "";

  const seen = new Set();
  const skills = [];
  if (show.skills) {
    // Use the resume's own edited skills list if it has one; otherwise build it from projects.
    const tags = Array.isArray(data.skills)
      ? data.skills
      : projects.flatMap((project) => project.techStack ?? []);

    tags.forEach((tag) => {
      const value = String(tag).trim();
      const key = value.toLowerCase();
      if (value && !seen.has(key)) {
        seen.add(key);
        skills.push(value);
      }
    });
  }
  const skillsHtml = skills.length ? `<p class="body">${esc(skills.join(" · "))}</p>` : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(name)} – Resume</title>
<style>${CSS}</style>
</head>
<body>
  <header>
    <h1>${esc(name)}</h1>
    ${profile.headline ? `<div class="headline">${esc(profile.headline)}</div>` : ""}
    ${contact ? `<div class="contact">${contact}</div>` : ""}
  </header>
  ${section("Summary", summaryHtml)}
  ${section("Experience", experienceHtml)}
  ${section("Projects", projectsHtml)}
  ${section("Education", educationHtml)}
  ${section("Skills", skillsHtml)}
</body>
</html>`;
}
