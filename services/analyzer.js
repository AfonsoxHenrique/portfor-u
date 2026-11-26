import { getFunctions, httpsCallable } from "firebase/functions";
import { encode } from "base64-arraybuffer";
import app from "../firebase/firebaseConfig";

// Must match the region in functions/index.js
const functions = getFunctions(app, "australia-southeast1");
const analyzeResumeCallable = httpsCallable(functions, "analyzeResume", { timeout: 130000 });

// Files sent from the phone are base64 encoded, which makes them ~33% bigger,
// so the limit is lower than for saved resumes.
export const MAX_LOCAL_PDF_BYTES = 5 * 1024 * 1024;

const toFriendlyError = (error) =>
    new Error(error?.message || "Resume analysis failed. Please try again.");

// A resume already saved in My Resumes: the function reads it from Storage
// and saves the score onto it.
export async function analyzeSavedResume(resumeId, targetRole = "") {
    try {
        const { data } = await analyzeResumeCallable({ resumeId, targetRole });
        return data.analysis;
    } catch (error) {
        throw toFriendlyError(error);
    }
}

// A PDF picked on the phone: nothing is saved.
export async function analyzeLocalPdf(uri, targetRole = "") {
    const response = await fetch(uri);
    const buffer = await response.arrayBuffer();

    if (!buffer.byteLength) throw new Error("The file is empty.");
    if (buffer.byteLength > MAX_LOCAL_PDF_BYTES) {
        throw new Error("Please choose a PDF smaller than 5 MB.");
    }

    try {
        const { data } = await analyzeResumeCallable({ fileBase64: encode(buffer), targetRole });
        return data.analysis;
    } catch (error) {
        throw toFriendlyError(error);
    }
}