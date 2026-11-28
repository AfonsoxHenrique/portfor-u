jest.mock("firebase/firestore", () => require("../test-utils/firestoreMock").mockFirestore());
jest.mock("../firebase/firebase", () => ({ auth: { currentUser: { uid: "user-1" } }, db: {} }));
jest.mock("../services/storage", () => ({
  uploadFile: jest.fn((uri, path) => Promise.resolve({ url: `https://cdn/${uri}`, path, size: 10 })),
  deleteFile: jest.fn(() => Promise.resolve()),
}));

import { setDoc, updateDoc, deleteDoc, getDoc, writeBatch } from "firebase/firestore";
import { auth } from "../firebase/firebase";
import { uploadFile, deleteFile } from "../services/storage";
import {
  addProject, updateProject, deleteProject, importProjects, getProject, setProjectFeatured,
} from "../services/projects";
import { docSnap } from "../test-utils/firestoreMock";

beforeEach(() => {
  jest.clearAllMocks();
  auth.currentUser = { uid: "user-1" };
});

describe("addProject", () => {
  it("saves under the signed-in user with defaults", async () => {
    const id = await addProject({ title: "Poster" });
    const [ref, data] = setDoc.mock.calls[0];
    expect(ref.path).toBe(`users/user-1/projects/${id}`);
    expect(data).toEqual(expect.objectContaining({
      title: "Poster", images: [], source: "manual", featured: false,
    }));
  });

  it("keeps featured and source if they are given", async () => {
    await addProject({ title: "X", featured: true, source: "github" });
    expect(setDoc.mock.calls[0][1]).toEqual(expect.objectContaining({ featured: true, source: "github" }));
  });

  it("uploads images into the project's own folder", async () => {
    const id = await addProject({ title: "X" }, ["a.jpg", "b.jpg"]);
    const paths = uploadFile.mock.calls.map(([, path]) => path);
    expect(paths).toHaveLength(2);
    paths.forEach((p) => expect(p).toMatch(new RegExp(`^users/user-1/projects/${id}/\\d+_\\d\\.jpg$`)));
    expect(setDoc.mock.calls[0][1].images).toHaveLength(2);
  });

  it("does not save the project if an image upload fails", async () => {
    uploadFile.mockRejectedValueOnce(new Error("upload failed"));
    await expect(addProject({ title: "X" }, ["a.jpg"])).rejects.toThrow("upload failed");
    expect(setDoc).not.toHaveBeenCalled();
  });

  it("throws if nobody is signed in", async () => {
    auth.currentUser = null;
    await expect(addProject({ title: "X" })).rejects.toThrow("Not signed in");
  });
});

describe("updateProject", () => {
  it("keeps old images, adds new ones and deletes removed ones", async () => {
    const kept = { url: "https://cdn/old.jpg", path: "old/path.jpg" };
    const removed = { url: "https://cdn/gone.jpg", path: "gone/path.jpg" };

    await updateProject("p1", { title: "New" }, { keptImages: [kept], newImageUris: ["new.jpg"], removedImages: [removed] });

    const [ref, data] = updateDoc.mock.calls[0];
    expect(ref.path).toBe("users/user-1/projects/p1");
    expect(data.images[0]).toEqual(kept);
    expect(data.images[1].url).toBe("https://cdn/new.jpg");
    expect(deleteFile).toHaveBeenCalledWith("gone/path.jpg");
  });

  it("only deletes removed images after the project is saved", async () => {
    updateDoc.mockRejectedValueOnce(new Error("offline"));
    await expect(updateProject("p1", {}, { removedImages: [{ path: "x.jpg" }] })).rejects.toThrow("offline");
    expect(deleteFile).not.toHaveBeenCalled();
  });
});

describe("deleteProject", () => {
  it("deletes the document and all its images", async () => {
    await deleteProject({ id: "p1", images: [{ path: "a.jpg" }, { path: "b.jpg" }] });
    expect(deleteDoc.mock.calls[0][0].path).toBe("users/user-1/projects/p1");
    expect(deleteFile).toHaveBeenCalledTimes(2);
  });

  it("works for a project with no images", async () => {
    await expect(deleteProject({ id: "p1" })).resolves.toBeUndefined();
    expect(deleteFile).not.toHaveBeenCalled();
  });
});

describe("importProjects", () => {
  const batch = { set: jest.fn(), commit: jest.fn(() => Promise.resolve()) };
  beforeEach(() => {
    batch.set.mockClear();
    batch.commit.mockClear();
    writeBatch.mockReturnValue(batch);
  });

  const repos = [
    { githubRepoId: 1, title: "Repo One", summary: "First" },
    { githubRepoId: 2, title: "Repo Two", summary: "Second" },
  ];

  it("imports every repo as a GitHub project", async () => {
    await expect(importProjects(repos)).resolves.toBe(2);
    expect(batch.commit).toHaveBeenCalledTimes(1);
    expect(batch.set.mock.calls[0][1]).toEqual(expect.objectContaining({
      title: "Repo One", description: "First", source: "github", featured: false, images: [],
    }));
  });

  it("skips repos that were already imported", async () => {
    await expect(importProjects(repos, [{ githubRepoId: 1 }])).resolves.toBe(1);
    expect(batch.set.mock.calls[0][1].title).toBe("Repo Two");
  });

  it("does not write anything when every repo is already imported", async () => {
    await expect(importProjects(repos, [{ githubRepoId: 1 }, { githubRepoId: 2 }])).resolves.toBe(0);
    expect(batch.commit).not.toHaveBeenCalled();
  });
});

describe("getProject", () => {
  it("returns the project with its id", async () => {
    getDoc.mockResolvedValue(docSnap({ title: "X" }, "p1"));
    await expect(getProject("p1")).resolves.toEqual({ id: "p1", title: "X" });
  });

  it("returns null when it doesn't exist", async () => {
    getDoc.mockResolvedValue(docSnap(null));
    await expect(getProject("nope")).resolves.toBeNull();
  });
});

describe("setProjectFeatured", () => {
  it("updates only the featured flag", async () => {
    await setProjectFeatured("p1", true);
    expect(updateDoc).toHaveBeenCalledWith(
      expect.objectContaining({ path: "users/user-1/projects/p1" }),
      { featured: true, updatedAt: "SERVER_TIME" }
    );
  });
});
