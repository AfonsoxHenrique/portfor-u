import { getLinkMeta, normalizeUrl } from "../utils/links";

describe("getLinkMeta", () => {
  it("recognises GitHub", () => {
    expect(getLinkMeta("https://github.com/joon/portfor-u")).toEqual(
      expect.objectContaining({ label: "GitHub", icon: "logo-github" })
    );
  });

  it("ignores www. and letter case", () => {
    expect(getLinkMeta("HTTPS://WWW.Behance.net/joon").label).toBe("Behance");
  });

  it("works without a protocol", () => {
    expect(getLinkMeta("dribbble.com/shots/123").label).toBe("Dribbble");
  });

  it("matches subdomains of a known site", () => {
    expect(getLinkMeta("https://joon.medium.com/my-post").label).toBe("Medium");
  });

  it("tells Google Docs and Google Drive apart", () => {
    expect(getLinkMeta("https://docs.google.com/document/d/1").label).toBe("Google Docs");
    expect(getLinkMeta("https://drive.google.com/file/d/1").label).toBe("Google Drive");
  });

  it("does not match look-alike domains", () => {
    expect(getLinkMeta("https://notgithub.com/joon").label).toBe("notgithub.com");
  });

  it("falls back to the host name for unknown sites", () => {
    expect(getLinkMeta("https://joon.dev/projects?x=1")).toEqual({
      label: "joon.dev",
      icon: "link-outline",
    });
  });

  it('falls back to "Link" for an empty value', () => {
    expect(getLinkMeta("")).toEqual({ label: "Link", icon: "link-outline" });
    expect(getLinkMeta()).toEqual({ label: "Link", icon: "link-outline" });
  });
});

describe("normalizeUrl", () => {
  it("adds https:// when there is no protocol", () => {
    expect(normalizeUrl("github.com/joon")).toBe("https://github.com/joon");
  });

  it("keeps an existing http:// or https://", () => {
    expect(normalizeUrl("http://example.com")).toBe("http://example.com");
    expect(normalizeUrl("HTTPS://example.com")).toBe("HTTPS://example.com");
  });

  it("trims spaces", () => {
    expect(normalizeUrl("  joon.dev  ")).toBe("https://joon.dev");
  });

  it("returns an empty string for blank input", () => {
    expect(normalizeUrl("   ")).toBe("");
  });
});
