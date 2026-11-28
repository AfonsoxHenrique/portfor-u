jest.mock("firebase/firestore", () => require("../test-utils/firestoreMock").mockFirestore());
jest.mock("../firebase/firebase", () => ({
  auth: { currentUser: { uid: "user-1", email: "joon@example.com" } },
  db: {},
}));
jest.mock("../services/storage", () => ({
  uploadFile: jest.fn((_uri, path) => Promise.resolve({ url: `https://cdn/${path}`, path, size: 5000 })),
  deleteFile: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-print", () => ({
  printToFileAsync: jest.fn(() => Promise.resolve({ uri: "file:///cache/Print/abc123.pdf" })),
  printAsync: jest.fn(),
}));
jest.mock("expo-sharing", () => ({}));
jest.mock("expo-file-system/legacy", () => ({
  cacheDirectory: "file:///cache/",
  deleteAsync: jest.fn(() => Promise.resolve()),
  moveAsync: jest.fn(() => Promise.resolve()),
}));

import { addDoc, updateDoc, getDoc, getDocs } from "firebase/firestore";
import { moveAsync } from "expo-file-system/legacy";
import { auth } from "../firebase/firebase";
import { uploadFile, deleteFile } from "../services/storage";
import {
  generateResumePdf, saveGeneratedResume, updateGeneratedResume, getResume, loadResumeData,
} from "../services/resumeBuilder";
import { docSnap, querySnap } from "../test-utils/firestoreMock";

beforeEach(() => {
  jest.clearAllMocks();
  auth.currentUser = { uid: "user-1", email: "joon@example.com" };
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

describe("generateResumePdf", () => {
  it.each([
    ["Joon Kim Resume", "Joon_Kim_Resume.pdf"],
    ["My CV (2026)!", "My_CV_2026.pdf"],
    ["  spaced   out  ", "spaced_out.pdf"],
    ["!!!", "Resume.pdf"], // nothing usable left → default name
  ])("renames %p to %p", async (name, expected) => {
    await expect(generateResumePdf("<html/>", name)).resolves.toBe(`file:///cache/${expected}`);
  });

  it("falls back to the original file if renaming fails", async () => {
    moveAsync.mockRejectedValueOnce(new Error("READ permission"));
    await expect(generateResumePdf("<html/>", "CV")).resolves.toBe("file:///cache/Print/abc123.pdf");
  });
});

describe("saveGeneratedResume", () => {
  it("uploads the PDF and saves a 'generated' resume with its content", async () => {
    const content = { summary: "Hi" };
    const id = await saveGeneratedResume("file:///cv.pdf", "My CV", { content, sections: { skills: false } });

    expect(id).toBe("new-resume-id");
    const [, storagePath] = uploadFile.mock.calls[0];
    expect(storagePath).toMatch(/^users\/user-1\/resumes\/\d+\.pdf$/);

    const [col, data] = addDoc.mock.calls[0];
    expect(col.path).toBe("users/user-1/resumes");
    expect(data).toEqual(expect.objectContaining({
      name: "My CV",
      fileName: "My CV.pdf",
      downloadURL: `https://cdn/${storagePath}`, // a string, not the whole upload result
      storagePath,
      size: 5000,
      source: "generated",
      content,
      sections: { skills: false },
    }));
  });

  it("throws if nobody is signed in", async () => {
    auth.currentUser = null;
    await expect(saveGeneratedResume("file:///cv.pdf", "CV")).rejects.toThrow("You need to be signed in.");
    expect(uploadFile).not.toHaveBeenCalled();
  });
});

describe("updateGeneratedResume", () => {
  it("saves the new PDF, then deletes the old one", async () => {
    await updateGeneratedResume("r1", {
      uri: "file:///cv.pdf", name: "CV", content: {}, sections: {}, previousStoragePath: "users/user-1/resumes/old.pdf",
    });
    expect(updateDoc.mock.calls[0][0].path).toBe("users/user-1/resumes/r1");
    expect(deleteFile).toHaveBeenCalledWith("users/user-1/resumes/old.pdf");
  });

  it("keeps the old PDF if saving the update fails", async () => {
    updateDoc.mockRejectedValueOnce(new Error("offline"));
    await expect(
      updateGeneratedResume("r1", { uri: "file:///cv.pdf", name: "CV", previousStoragePath: "old.pdf" })
    ).rejects.toThrow("offline");
    expect(deleteFile).not.toHaveBeenCalled();
  });

  it("does not try to delete anything without a previous file", async () => {
    await updateGeneratedResume("r1", { uri: "file:///cv.pdf", name: "CV" });
    expect(deleteFile).not.toHaveBeenCalled();
  });
});

describe("getResume", () => {
  it("returns the resume with its id, or null", async () => {
    getDoc.mockResolvedValueOnce(docSnap({ name: "CV" }, "r1"));
    await expect(getResume("r1")).resolves.toEqual({ id: "r1", name: "CV" });
    getDoc.mockResolvedValueOnce(docSnap(null));
    await expect(getResume("nope")).resolves.toBeNull();
  });
});

describe("loadResumeData", () => {
  it("loads the profile and all three collections, using the login email", async () => {
    getDoc.mockResolvedValue(docSnap({ firstName: "Joon", email: "old@example.com" }));
    getDocs.mockImplementation((col) => Promise.resolve(querySnap([{ id: col.path.split("/").pop() }])));

    const data = await loadResumeData();
    expect(data.profile).toEqual({ firstName: "Joon", email: "joon@example.com" });
    expect(data.experience).toEqual([{ id: "workExperience" }]);
    expect(data.projects).toEqual([{ id: "projects" }]);
    expect(data.education).toEqual([{ id: "education" }]);
  });
});
