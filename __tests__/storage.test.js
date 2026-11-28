jest.mock("firebase/storage", () => ({
  ref: jest.fn((_storage, path) => ({ path })),
  uploadBytes: jest.fn(),
  getDownloadURL: jest.fn(),
  deleteObject: jest.fn(),
}));
jest.mock("../firebase/firebase", () => ({ storage: {} }));

import { uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { uploadFile, deleteFile } from "../services/storage";

// Fake XMLHttpRequest that "reads" a local file into a blob
let fakeBlob;
let xhrShouldFail = false;
class FakeXHR {
  open() {}
  send() {
    if (xhrShouldFail) this.onerror();
    else {
      this.response = fakeBlob;
      this.onload();
    }
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  xhrShouldFail = false;
  fakeBlob = { close: jest.fn() };
  global.XMLHttpRequest = FakeXHR;
  uploadBytes.mockResolvedValue({ metadata: { size: 2048 } });
  getDownloadURL.mockResolvedValue("https://files.example/resume.pdf");
});

describe("uploadFile", () => {
  it("returns the url, path and size in bytes", async () => {
    await expect(uploadFile("file:///resume.pdf", "users/u1/resumes/1.pdf", "application/pdf"))
      .resolves.toEqual({
        url: "https://files.example/resume.pdf",
        path: "users/u1/resumes/1.pdf",
        size: 2048,
      });
  });

  it("uploads with the given content type", async () => {
    await uploadFile("file:///a.jpg", "x/a.jpg", "image/jpeg");
    expect(uploadBytes).toHaveBeenCalledWith({ path: "x/a.jpg" }, fakeBlob, { contentType: "image/jpeg" });
  });

  it("closes the blob afterwards to free memory", async () => {
    await uploadFile("file:///a.jpg", "x/a.jpg", "image/jpeg");
    expect(fakeBlob.close).toHaveBeenCalled();
  });

  it("still closes the blob when the upload fails", async () => {
    uploadBytes.mockRejectedValue(new Error("network"));
    await expect(uploadFile("file:///a.jpg", "x/a.jpg", "image/jpeg")).rejects.toThrow("network");
    expect(fakeBlob.close).toHaveBeenCalled();
  });

  it("gives a friendly error when the local file can't be read", async () => {
    xhrShouldFail = true;
    await expect(uploadFile("file:///missing.jpg", "x/a.jpg", "image/jpeg"))
      .rejects.toThrow("Could not read the selected file");
    expect(uploadBytes).not.toHaveBeenCalled();
  });
});

describe("deleteFile", () => {
  it("deletes the file at the path", async () => {
    deleteObject.mockResolvedValue();
    await deleteFile("users/u1/a.jpg");
    expect(deleteObject).toHaveBeenCalledWith({ path: "users/u1/a.jpg" });
  });

  it("ignores files that are already gone", async () => {
    deleteObject.mockRejectedValue({ code: "storage/object-not-found" });
    await expect(deleteFile("gone.jpg")).resolves.toBeUndefined();
  });

  it("passes on any other error", async () => {
    deleteObject.mockRejectedValue({ code: "storage/unauthorized" });
    await expect(deleteFile("x.jpg")).rejects.toEqual({ code: "storage/unauthorized" });
  });
});
