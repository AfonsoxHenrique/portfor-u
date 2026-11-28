import { buildResumeHtml } from "../utils/resumeTemplate";

const sample = () => ({
  profile: { fullName: "Joon Kim", headline: "Developer", email: "joon@example.com", linkedin: "https://linkedin.com/in/joon/", bio: "Hi there." },
  experience: [
    { jobTitle: "Old Job", company: "A", startDate: "2020-01", endDate: "2021-01", description: "One line" },
    { jobTitle: "Current Job", company: "B", startDate: "2023-03", currentlyWorkHere: true, description: "- Built things\n- Fixed things" },
  ],
  projects: [{ title: "Portfor-U", techStack: ["React", "Firebase"], links: ["https://github.com/joon/pfu"] }],
  education: [{ qualification: "Bachelor of IT", fieldOfStudy: "Software Engineering", school: "Uni", startDate: "2023-02" }],
});

describe("buildResumeHtml", () => {
  it("returns a full HTML document", () => {
    const html = buildResumeHtml(sample());
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain("<h1>Joon Kim</h1>");
  });

  it('falls back to "Your Name" when there is no name', () => {
    expect(buildResumeHtml({})).toContain("<h1>Your Name</h1>");
  });

  it("escapes user input so it cannot inject HTML", () => {
    const html = buildResumeHtml({ profile: { fullName: '<script>alert("x")</script> & Co' } });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; Co");
  });

  it("turns multi-line descriptions into bullet points", () => {
    const html = buildResumeHtml(sample());
    expect(html).toContain("<ul><li>Built things</li><li>Fixed things</li></ul>");
    expect(html).toContain('<p class="body">One line</p>');
  });

  it("shows current roles first with Present", () => {
    const html = buildResumeHtml(sample());
    expect(html.indexOf("Current Job")).toBeLessThan(html.indexOf("Old Job"));
    expect(html).toContain("Mar 2023 – Present");
  });

  it("removes the protocol and trailing slash from links", () => {
    const html = buildResumeHtml(sample());
    expect(html).toContain("linkedin.com/in/joon");
    expect(html).not.toContain("https://linkedin.com");
  });

  it("leaves out sections that are switched off", () => {
    const html = buildResumeHtml(sample(), { projects: false, summary: false });
    expect(html).not.toContain("<h2>Projects</h2>");
    expect(html).not.toContain("<h2>Summary</h2>");
    expect(html).toContain("<h2>Experience</h2>");
  });

  it("leaves out empty sections", () => {
    const html = buildResumeHtml({ profile: { fullName: "A" } });
    expect(html).not.toContain("<h2>");
  });

  it("builds skills from projects without duplicates", () => {
    const data = sample();
    data.projects.push({ title: "Other", techStack: ["react", "Expo"] });
    expect(buildResumeHtml(data)).toContain('<p class="body">React · Firebase · Expo</p>');
  });

  it("uses the resume's own skills list when one is given", () => {
    const data = { ...sample(), skills: ["Teamwork", "teamwork", "SQL"] };
    const html = buildResumeHtml(data);
    expect(html).toContain('<p class="body">Teamwork · SQL</p>');
  });

  it("shows qualification and field of study, with the school underneath", () => {
    const html = buildResumeHtml(sample());
    expect(html).toContain("Bachelor of IT, Software Engineering");
    expect(html).toContain('<div class="subtitle">Uni</div>');
  });
});
