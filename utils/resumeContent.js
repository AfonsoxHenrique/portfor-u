const toExperienceEntry = (e) => ({
  sourceId: e.id,
  hidden: false,
  jobTitle: e.jobTitle ?? "",
  company: e.company ?? "",
  location: e.location ?? "",
  workArrangement: e.workArrangement ?? "",
  startDate: e.startDate ?? null,
  endDate: e.currentlyWorkHere ? null : e.endDate ?? null,
  current: !!e.currentlyWorkHere,
  description: e.description ?? "",
});

const toProjectEntry = (p) => ({
  sourceId: p.id,
  hidden: false,
  title: p.title ?? "",
  role: p.role ?? "",
  link: (p.links ?? [])[0] ?? "",
  startDate: p.startDate ?? null,
  endDate: p.endDate ?? null,
  description: p.summary || p.description || "",
  techStack: p.techStack ?? [],
});

const toEducationEntry = (ed) => ({
  sourceId: ed.id,
  hidden: false,
  degree: ed.degree || ed.qualification || "",
  fieldOfStudy: ed.fieldOfStudy ?? "",
  school: ed.school || ed.institution || "",
  startDate: ed.startDate ?? null,
  endDate: ed.endDate ?? null,
  description: ed.description ?? "",
});

const uniqueSkills = (projects) => {
  const seen = new Set();
  const skills = [];
  projects.forEach((p) =>
    (p.techStack ?? []).forEach((tag) => {
      const value = String(tag).trim();
      const key = value.toLowerCase();
      if (value && !seen.has(key)) {
        seen.add(key);
        skills.push(value);
      }
    })
  );
  return skills;
};

// data = { profile, experience[], projects[], education[] } from loadResumeData()
export function createResumeContent({ profile = {}, experience = [], projects = [], education = [] }) {
  return {
    profile: {
      fullName: profile.fullName || [profile.firstName, profile.lastName].filter(Boolean).join(" "),
      headline: profile.headline ?? "",
      email: profile.email ?? "",
      phone: profile.phone ?? "",
      location: profile.location ?? "",
      linkedin: profile.linkedin ?? "",
      portfolio: profile.portfolio ?? "",
    },
    summary: profile.bio ?? "",
    experience: experience.map(toExperienceEntry),
    projects: projects.map(toProjectEntry),
    education: education.map(toEducationEntry),
    skills: uniqueSkills(projects),
  };
}

export function contentToTemplateData(content) {
  const visible = (list = []) => list.filter((entry) => !entry.hidden);

  return {
    profile: { ...content.profile, bio: content.summary },
    experience: visible(content.experience).map((e) => ({ ...e, currentlyWorkHere: e.current })),
    projects: visible(content.projects).map((p) => ({
        title: p.title,
        role: p.role,
        links: p.link ? [p.link] : [],
        startDate: p.startDate,
        endDate: p.endDate,
        summary: p.description,
        techStack: p.techStack,
    })),
    education: visible(content.education).map((ed) => ({
        qualification: ed.degree,
        fieldOfStudy: ed.fieldOfStudy,
        school: ed.school,
        startDate: ed.startDate,
        endDate: ed.endDate,
        description: ed.description,
    })),
    skills: content.skills ?? [],
  };
}

export function addNewEntries(content, freshData) {
  const fresh = createResumeContent(freshData);
  let added = 0;

  const merge = (current = [], incoming = []) => {
    const have = new Set(current.map((e) => e.sourceId).filter(Boolean));
    const extra = incoming.filter((e) => !have.has(e.sourceId)).map((e) => ({ ...e, hidden: true }));
    added += extra.length;
    return [...current, ...extra];
  };

  const skillKeys = new Set((content.skills ?? []).map((s) => s.toLowerCase()));
  const newSkills = fresh.skills.filter((s) => !skillKeys.has(s.toLowerCase()));

   const merged = {
    ...content,
    experience: merge(content.experience, fresh.experience),
    projects: merge(content.projects, fresh.projects),
    education: merge(content.education, fresh.education),
    skills: [...(content.skills ?? []), ...newSkills],
  };

  return { added, content: merged };
}