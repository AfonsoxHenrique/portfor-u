const mockCallable = jest.fn();
jest.mock("firebase/functions", () => ({
  getFunctions: jest.fn(() => ({})),
  httpsCallable: jest.fn(() => (...args) => mockCallable(...args)),
}));
jest.mock("../firebase/firebaseConfig", () => ({}));

import { analyzeSavedResume, analyzeLocalPdf, MAX_LOCAL_PDF_BYTES } from "../services/analyzer";

const analysis = { overallScore: 82, breakdown: [], strengths: [], suggestions: [] };

// fetch(uri) returning a file of the given size
const mockFileOfSize = (bytes) => {
  global.fetch = jest.fn().mockResolvedValue({
    arrayBuffer: () => Promise.resolve(new Uint8Array(bytes).buffer),
  });
};

beforeEach(() => {
  mockCallable.mockReset();
  mockCallable.mockResolvedValue({ data: { analysis } });
});

describe("analyzeSavedResume", () => {
  it("sends the resume id and target role, and returns the analysis", async () => {
    await expect(analyzeSavedResume("r1", "Junior Developer")).resolves.toEqual(analysis);
    expect(mockCallable).toHaveBeenCalledWith({ resumeId: "r1", targetRole: "Junior Developer" });
  });

  it("defaults the target role to an empty string", async () => {
    await analyzeSavedResume("r1");
    expect(mockCallable).toHaveBeenCalledWith({ resumeId: "r1", targetRole: "" });
  });

  it("passes on the server's error message", async () => {
    mockCallable.mockRejectedValue({ message: "Resume not found." });
    await expect(analyzeSavedResume("r1")).rejects.toThrow("Resume not found.");
  });

  it("uses a friendly message when the error has none", async () => {
    mockCallable.mockRejectedValue({});
    await expect(analyzeSavedResume("r1")).rejects.toThrow("Resume analysis failed. Please try again.");
  });
});

describe("analyzeLocalPdf", () => {
  it("sends the file as base64 and returns the analysis", async () => {
    mockFileOfSize(3);
    await expect(analyzeLocalPdf("file:///cv.pdf", "Designer")).resolves.toEqual(analysis);
    expect(mockCallable).toHaveBeenCalledWith({ fileBase64: "AAAA", targetRole: "Designer" });
  });

  it("rejects an empty file without calling the server", async () => {
    mockFileOfSize(0);
    await expect(analyzeLocalPdf("file:///empty.pdf")).rejects.toThrow("The file is empty.");
    expect(mockCallable).not.toHaveBeenCalled();
  });

  // Boundary value analysis on the 5 MB limit
  it("accepts a file of exactly 5 MB", async () => {
    mockFileOfSize(MAX_LOCAL_PDF_BYTES);
    await expect(analyzeLocalPdf("file:///cv.pdf")).resolves.toEqual(analysis);
  });

  it("rejects a file 1 byte over 5 MB without calling the server", async () => {
    mockFileOfSize(MAX_LOCAL_PDF_BYTES + 1);
    await expect(analyzeLocalPdf("file:///big.pdf")).rejects.toThrow("Please choose a PDF smaller than 5 MB.");
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
