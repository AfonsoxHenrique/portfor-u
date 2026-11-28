import { fetchGithubRepos } from "../services/github";

const repo = (overrides = {}) => ({
  id: 101,
  name: "portfor-u_app",
  description: "Portfolio app",
  fork: false,
  topics: ["react-native", "firebase"],
  language: "JavaScript",
  html_url: "https://github.com/joon/portfor-u_app",
  homepage: "https://portfor-u.web.app",
  created_at: "2026-03-14T10:00:00Z",
  pushed_at: "2026-11-02T08:00:00Z",
  stargazers_count: 5,
  ...overrides,
});

const mockGithub = (status, body = []) => {
  global.fetch = jest.fn().mockResolvedValue({
    status,
    ok: status >= 200 && status < 300,
    json: () => Promise.resolve(body),
  });
};

describe("fetchGithubRepos", () => {
  it("calls the GitHub API with a trimmed, encoded username", async () => {
    mockGithub(200, []);
    await fetchGithubRepos("  joon kim ");
    expect(fetch.mock.calls[0][0]).toBe(
      "https://api.github.com/users/joon%20kim/repos?per_page=100&sort=pushed"
    );
  });

  it("turns a repo into a project", async () => {
    mockGithub(200, [repo()]);
    const [project] = await fetchGithubRepos("joon");
    expect(project).toEqual(expect.objectContaining({
      githubRepoId: 101,
      title: "Portfor U App",
      summary: "Portfolio app",
      techStack: ["react-native", "firebase"],
      startDate: "2026-03",
      endDate: "2026-11",
      stars: 5,
    }));
  });

  it("stores links as a list of URLs like other projects", async () => {
    mockGithub(200, [repo()]);
    const [project] = await fetchGithubRepos("joon");
    expect(project.links).toEqual([
      "https://github.com/joon/portfor-u_app",
      "https://portfor-u.web.app",
    ]);
  });

  it("leaves out forked repos", async () => {
    mockGithub(200, [repo(), repo({ id: 102, fork: true })]);
    const projects = await fetchGithubRepos("joon");
    expect(projects.map((p) => p.githubRepoId)).toEqual([101]);
  });

  it("falls back to the main language when there are no topics", async () => {
    mockGithub(200, [repo({ topics: [] })]);
    const [project] = await fetchGithubRepos("joon");
    expect(project.techStack).toEqual(["JavaScript"]);
  });

  it("has an empty tech stack with no topics or language", async () => {
    mockGithub(200, [repo({ topics: [], language: null, description: null })]);
    const [project] = await fetchGithubRepos("joon");
    expect(project.techStack).toEqual([]);
    expect(project.summary).toBe("");
  });

  it.each([
    [404, "GitHub user not found"],
    [403, "GitHub limit reached, try again in a bit"],
    [500, "Couldn't reach GitHub"],
  ])("HTTP %p → %p", async (status, message) => {
    mockGithub(status);
    await expect(fetchGithubRepos("joon")).rejects.toThrow(message);
  });
});
