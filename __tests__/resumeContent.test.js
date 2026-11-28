import { createResumeContent, contentToTemplateData, addNewEntries } from "../utils/resumeContent";
import { buildResumeHtml } from "../utils/resumeTemplate";

const profileData = () => ({
  profile: {
    firstName: "Joon",
    lastName: "Kim",
    headline: "Student Developer",
    email: "joon@example.com",
    bio: "I build mobile apps.",
  },
  experience: [
    {
      id: "w1",
      jobTitle: "Barista",
      company: "Cafe",
      startDate: "2024-01",
      endDate: "2025-01",
      currentlyWorkHere: true, // end date should be ignored for a current role
    },
  ],
  projects: [
    { id: "p1", title: "Portfor-U", links: ["https://github.com/joon/pfu"], summary: "Portfolio app", techStack: ["React", "Firebase"] },
    { id: "p2", title: "Poster", description: "Design work", techStack: ["react", "Figma", " "] },
  ],
  education: [
    { id: "e1", degree: "Bachelor of IT", fieldOfStudy: "Software Engineering", school: "Uni" },
  ],
});

describe("createResumeContent", () => {
  const content = createResumeContent(profileData());

  it("builds the full name from first and last name", () => {
    expect(content.profile.fullName).toBe("Joon Kim");
  });

  it("uses About me (bio) as the summary", () => {
    expect(content.summary).toBe("I build mobile apps.");
  });

  it("fills missing profile fields with empty strings", () => {
    expect(content.profile.phone).toBe("");
    expect(content.profile.linkedin).toBe("");
  });

  it("keeps the source id and starts every entry visible", () => {
    expect(content.experience[0]).toEqual(expect.objectContaining({ sourceId: "w1", hidden: false }));
    expect(content.projects.map((p) => p.sourceId)).toEqual(["p1", "p2"]);
  });

  it("clears the end date for a current role", () => {
    expect(content.experience[0].current).toBe(true);
    expect(content.experience[0].endDate).toBeNull();
  });

  it("uses the first project link and falls back from summary to description", () => {
    expect(content.projects[0].link).toBe("https://github.com/joon/pfu");
    expect(content.projects[1].link).toBe("");
    expect(content.projects[1].description).toBe("Design work");
  });

  it("collects unique skills, ignoring case and blanks", () => {
    expect(content.skills).toEqual(["React", "Firebase", "Figma"]);
  });

  it("works with no data at all", () => {
    const empty = createResumeContent({});
    expect(empty.experience).toEqual([]);
    expect(empty.skills).toEqual([]);
    expect(empty.profile.fullName).toBe("");
  });
});

describe("contentToTemplateData", () => {
  it("leaves hidden entries out", () => {
    const content = createResumeContent(profileData());
    content.projects[1].hidden = true;
    const data = contentToTemplateData(content);
    expect(data.projects.map((p) => p.title)).toEqual(["Portfor-U"]);
  });

  it("maps fields to the names the template reads", () => {
    const data = contentToTemplateData(createResumeContent(profileData()));
    expect(data.profile.bio).toBe("I build mobile apps.");
    expect(data.experience[0].currentlyWorkHere).toBe(true);
    expect(data.projects[0].links).toEqual(["https://github.com/joon/pfu"]);
    expect(data.projects[0].summary).toBe("Portfolio app");
    expect(data.projects[1].links).toEqual([]);
  });

  it("shows the qualification on the built resume, not just the school", () => {
    const html = buildResumeHtml(contentToTemplateData(createResumeContent(profileData())));
    expect(html).toContain("Bachelor of IT, Software Engineering");
  });
});

describe("addNewEntries", () => {
  it("adds items that are new in the profile, hidden by default", () => {
    const original = createResumeContent(profileData());
    const fresh = profileData();
    fresh.projects.push({ id: "p3", title: "New Project", techStack: ["Expo"] });

    const { added, content } = addNewEntries(original, fresh);

    expect(added).toBe(1);
    const newOne = content.projects.find((p) => p.sourceId === "p3");
    expect(newOne.hidden).toBe(true);
    expect(content.skills).toEqual(["React", "Firebase", "Figma", "Expo"]);
  });

  it("does not duplicate entries the resume already has", () => {
    const original = createResumeContent(profileData());
    const { added, content } = addNewEntries(original, profileData());
    expect(added).toBe(0);
    expect(content.projects).toHaveLength(2);
  });

  it("keeps the user's edits to existing entries", () => {
    const original = createResumeContent(profileData());
    original.projects[0].title = "Edited title";
    const { content } = addNewEntries(original, profileData());
    expect(content.projects[0].title).toBe("Edited title");
  });

  it("does not change the original content object", () => {
    const original = createResumeContent(profileData());
    const fresh = profileData();
    fresh.education.push({ id: "e2", degree: "Diploma", school: "TAFE" });
    addNewEntries(original, fresh);
    expect(original.education).toHaveLength(1);
  });
});
