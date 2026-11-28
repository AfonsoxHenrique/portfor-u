// Firebase mocked
jest.mock("firebase/firestore", () => ({}));
jest.mock("../firebase/firebase", () => ({ auth: {}, db: {} }));

import {
  validateUsername,
  normalizeUsername,
  suggestUsername,
  getPublicProfileUrl,
  USERNAME_RULES,
} from "../services/publicProfile";

describe("validateUsername", () => {
  it.each([
    ["ab", false],          
    ["abc", true],          
    ["a".repeat(20), true], 
    ["a".repeat(21), false] 
  ])("length check: %p → valid %p", (handle, valid) => {
    expect(validateUsername(handle) === null).toBe(valid);
  });

  it.each(["joon-kim", "joon123", "123"])("accepts %p", (handle) => {
    expect(validateUsername(handle)).toBeNull();
  });

  it.each(["Joon", "joon_kim", "joon kim", "joon.kim", "-joon", "joon-", ""])(
    "rejects %p with the rules message",
    (handle) => {
      expect(validateUsername(handle)).toBe(USERNAME_RULES);
    }
  );

  it("rejects double hyphens", () => {
    expect(validateUsername("joon--kim")).toBe("No double hyphens, please.");
  });

  it.each(["admin", "login", "settings", "portfor-u"])("rejects reserved name %p", (handle) => {
    expect(validateUsername(handle)).toBe("That username isn't available.");
  });
});

describe("normalizeUsername", () => {
  it("trims, lowercases and removes a leading @", () => {
    expect(normalizeUsername("  @Joon-Kim ")).toBe("joon-kim");
  });

  it("returns an empty string by default", () => {
    expect(normalizeUsername()).toBe("");
  });
});

describe("suggestUsername", () => {
  it("joins first and last name with a hyphen", () => {
    expect(suggestUsername("Joon", "Kim")).toBe("joon-kim");
  });

  it("removes accents and symbols", () => {
    expect(suggestUsername("José", "O'Brien")).toBe("jose-o-brien");
  });

  it("works with only a first name", () => {
    expect(suggestUsername("Joon", "")).toBe("joon");
  });

  it("caps the length at 20 without a trailing hyphen", () => {
    const handle = suggestUsername("Maximiliano", "Fernandez-Rodriguez");
    expect(handle.length).toBeLessThanOrEqual(20);
    expect(handle.endsWith("-")).toBe(false);
  });

  it("always suggests a username that passes validation", () => {
    [["Joon", "Kim"], ["José", "O'Brien"], ["Maximiliano", "Fernandez-Rodriguez"]].forEach(([f, l]) => {
      expect(validateUsername(suggestUsername(f, l))).toBeNull();
    });
  });
});

describe("getPublicProfileUrl", () => {
  it("builds the public link", () => {
    expect(getPublicProfileUrl("joon-kim")).toBe("https://portfor-u.web.app/u/joon-kim");
  });
});
