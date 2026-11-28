jest.mock("firebase/firestore", () => require("../test-utils/firestoreMock").mockFirestore());
jest.mock("../firebase/firebase", () => ({ auth: { currentUser: { uid: "user-1" } }, db: {} }));

import {
  getDoc, getDocs, setDoc, updateDoc, deleteDoc, runTransaction,
} from "firebase/firestore";
import { auth } from "../firebase/firebase";
import {
  publishProfile, unpublishProfile, republishIfVisible, claimUsername, isUsernameAvailable,
} from "../services/publicProfile";
import { docSnap, querySnap } from "../test-utils/firestoreMock";

// Test data
const user = (publicSettings = {}) => ({
  firstName: "Joon",
  lastName: "Kim",
  email: "joon@example.com",
  bio: "Hi",
  publicSettings: { visible: true, username: "joon", ...publicSettings },
});

const projects = [
  { id: "p1", title: "Featured", featured: true, startDate: "2025-01", uid: "user-1", secretNotes: "x",
    images: [{ url: "a" }, { url: "b" }, { url: "c" }, { url: "d" }] },
  { id: "p2", title: "Not featured", featured: false, startDate: "2026-01" },
];
const experience = [{ id: "w1", jobTitle: "Bartender", currentlyWorkHere: true }];
const certificates = [{ id: "c1", name: "AWS", earnedDate: "2025-05" }];

// getDocs is called with collection("users/user-1/<name>")
const mockSubcollections = () =>
  getDocs.mockImplementation((col) => {
    const name = col.path.split("/").pop();
    return Promise.resolve(querySnap({ projects, workExperience: experience, certificates }[name] ?? []));
  });

// What publishProfile wrote to publicProfiles/<username>
const published = () => setDoc.mock.calls[0][1];

beforeEach(() => {
  jest.clearAllMocks();
  auth.currentUser = { uid: "user-1" };
  mockSubcollections();
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

describe("publishProfile: privacy", () => {
  it("writes to publicProfiles/<username>", async () => {
    getDoc.mockResolvedValue(docSnap(user()));
    await publishProfile();
    expect(setDoc.mock.calls[0][0].path).toBe("publicProfiles/joon");
    expect(published().username).toBe("joon");
  });

  it("hides the email when showEmail is off (the default)", async () => {
    getDoc.mockResolvedValue(docSnap(user()));
    await publishProfile();
    expect(published().contact.email).toBe("");
  });

  it("shows the email only when showEmail is on", async () => {
    getDoc.mockResolvedValue(docSnap(user({ showEmail: true })));
    await publishProfile();
    expect(published().contact.email).toBe("joon@example.com");
  });

  it('publishes only featured projects in "featured" mode', async () => {
    getDoc.mockResolvedValue(docSnap(user({ projects: "featured" })));
    await publishProfile();
    expect(published().projects.map((p) => p.title)).toEqual(["Featured"]);
  });

  it('publishes all projects in "all" mode, featured first', async () => {
    getDoc.mockResolvedValue(docSnap(user({ projects: "all" })));
    await publishProfile();
    expect(published().projects.map((p) => p.title)).toEqual(["Featured", "Not featured"]);
  });

  it('publishes no projects in "none" mode and does not even read them', async () => {
    getDoc.mockResolvedValue(docSnap(user({ projects: "none" })));
    await publishProfile();
    expect(published().projects).toEqual([]);
    const readPaths = getDocs.mock.calls.map(([col]) => col.path);
    expect(readPaths).not.toContain("users/user-1/projects");
  });

  it("only copies public-safe project fields and max 3 images", async () => {
    getDoc.mockResolvedValue(docSnap(user()));
    await publishProfile();
    const project = published().projects[0];
    expect(project).not.toHaveProperty("uid");
    expect(project).not.toHaveProperty("secretNotes");
    expect(project.images).toEqual(["a", "b", "c"]);
  });

  it("leaves out experience and certificates when they are switched off", async () => {
    getDoc.mockResolvedValue(docSnap(user({ showExperience: false, showCertificates: false })));
    await publishProfile();
    expect(published().experience).toEqual([]);
    expect(published().certificates).toEqual([]);
  });

  it("still publishes if certificates can't be read", async () => {
    getDoc.mockResolvedValue(docSnap(user()));
    getDocs.mockImplementation((col) =>
      col.path.endsWith("certificates")
        ? Promise.reject(new Error("permission-denied"))
        : Promise.resolve(querySnap([]))
    );
    await publishProfile();
    expect(published().certificates).toEqual([]);
  });

  it("marks the profile as visible after publishing", async () => {
    getDoc.mockResolvedValue(docSnap(user()));
    await publishProfile();
    expect(updateDoc).toHaveBeenCalledWith(
      expect.objectContaining({ path: "users/user-1" }),
      expect.objectContaining({ "publicSettings.visible": true })
    );
  });

  it("throws NO_USERNAME and writes nothing if there is no username", async () => {
    getDoc.mockResolvedValue(docSnap(user({ username: null })));
    await expect(publishProfile()).rejects.toThrow("NO_USERNAME");
    expect(setDoc).not.toHaveBeenCalled();
  });

  it("throws if nobody is signed in", async () => {
    auth.currentUser = null;
    await expect(publishProfile()).rejects.toThrow("Not signed in");
  });
});

describe("unpublishProfile", () => {
  it("deletes the public copy and marks the profile hidden", async () => {
    getDoc.mockResolvedValue(docSnap(user()));
    await unpublishProfile();
    expect(deleteDoc.mock.calls[0][0].path).toBe("publicProfiles/joon");
    expect(updateDoc).toHaveBeenCalledWith(expect.anything(), { "publicSettings.visible": false });
  });
});

describe("republishIfVisible", () => {
  it("republishes when the profile is visible", async () => {
    getDoc.mockResolvedValue(docSnap(user({ visible: true })));
    await republishIfVisible();
    expect(setDoc).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the profile is hidden", async () => {
    getDoc.mockResolvedValue(docSnap(user({ visible: false })));
    await republishIfVisible();
    expect(setDoc).not.toHaveBeenCalled();
  });

  it("does nothing when there is no username yet", async () => {
    getDoc.mockResolvedValue(docSnap(user({ username: null })));
    await republishIfVisible();
    expect(setDoc).not.toHaveBeenCalled();
  });

  it("never throws, so a failed republish can't break saving", async () => {
    getDoc.mockRejectedValue(new Error("offline"));
    await expect(republishIfVisible()).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalled();
  });
});

describe("claimUsername", () => {
  // Runs the transaction callback against a fake transaction
  const runWith = (currentUsername, owner) => {
    const tx = {
      get: jest.fn((ref) =>
        Promise.resolve(
          ref.path.startsWith("users/")
            ? docSnap(user({ username: currentUsername }))
            : docSnap(owner ? { uid: owner } : null)
        )
      ),
      set: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    runTransaction.mockImplementation((_db, fn) => fn(tx));
    return tx;
  };

  it("claims a free username", async () => {
    const tx = runWith(null, null);
    await claimUsername("joon-kim");
    expect(tx.set.mock.calls[0][0].path).toBe("usernames/joon-kim");
    expect(tx.update).toHaveBeenCalledWith(expect.anything(), { "publicSettings.username": "joon-kim" });
    expect(tx.delete).not.toHaveBeenCalled();
  });

  it("rejects a username owned by someone else", async () => {
    const tx = runWith(null, "someone-else");
    await expect(claimUsername("joon")).rejects.toThrow("USERNAME_TAKEN");
    expect(tx.set).not.toHaveBeenCalled();
    expect(tx.update).not.toHaveBeenCalled();
  });

  it("releases the old username and removes the old public profile", async () => {
    const tx = runWith("old-name", null);
    await claimUsername("new-name");
    expect(tx.delete.mock.calls[0][0].path).toBe("usernames/old-name");
    expect(deleteDoc.mock.calls[0][0].path).toBe("publicProfiles/old-name");
  });

  it("does nothing when claiming the username you already have", async () => {
    const tx = runWith("joon", "user-1");
    await claimUsername("joon");
    expect(tx.set).not.toHaveBeenCalled();
    expect(tx.delete).not.toHaveBeenCalled();
    expect(deleteDoc).not.toHaveBeenCalled();
  });
});

describe("isUsernameAvailable", () => {
  it.each([
    ["nobody has it", null, true],
    ["you already own it", { uid: "user-1" }, true],
    ["someone else owns it", { uid: "user-2" }, false],
  ])("%s → %p", async (_label, data, expected) => {
    getDoc.mockResolvedValue(docSnap(data));
    await expect(isUsernameAvailable("joon")).resolves.toBe(expected);
  });
});
