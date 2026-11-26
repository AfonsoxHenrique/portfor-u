const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const { initializeApp, getApps } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");

// Initialise Admin once, even if other files also need it later
if (!getApps().length) initializeApp();

// Stored in Firebase Secret Manager, never in code
const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
const MAX_PDF_BYTES = 7 * 1024 * 1024;

const buildPrompt = (targetRole) => `
You are a professional resume reviewer for Portfor U.

Analyze the uploaded resume carefully.

Target job role: ${targetRole || "General job application"}

Return ONLY valid JSON. Do not include Markdown or code fences.

Use exactly this structure:

{
  "overallScore": 0,
  "summary": "Short overall assessment",
  "breakdown": [
    { "label": "Format & Structure", "score": 0 },
    { "label": "Content Quality", "score": 0 },
    { "label": "Keywords & ATS", "score": 0 },
    { "label": "Readability", "score": 0 }
  ],
  "strengths": [
    "Strength 1",
    "Strength 2"
  ],
  "suggestions": [
    "Improvement suggestion 1",
    "Improvement suggestion 2",
    "Improvement suggestion 3"
  ],
  "missingSections": [
    "Missing section 1"
  ],
  "targetRoleAdvice": "Advice for the target job role"
}

Rules:
- All scores must be integers between 0 and 100.
- Be fair, specific and constructive.
- Do not invent qualifications or work experience.
- Give practical suggestions based on the actual resume.
- If information is missing, explain what is missing.
- Use an empty array if there are no missing sections.
- Keep the response concise and suitable for a mobile app.
`;

const extractText = (result) => {
    if (result.output_text) return result.output_text;

    if (Array.isArray(result.steps)) {
        const text = result.steps
            .flatMap((step) => step.content || [])
            .filter((item) => item.type === "text")
            .map((item) => item.text)
            .join("\n");
        if (text) return text;
    }

    if (Array.isArray(result.outputs)) {
        return result.outputs
            .filter((item) => item.type === "text")
            .map((item) => item.text)
            .join("\n");
    }

    return "";
};

const clampScore = (value) => Math.round(Math.min(100, Math.max(0, Number(value) || 0)));

const parseAnalysis = (text) => {
    const cleaned = text
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

    const analysis = JSON.parse(cleaned);

    if (
        typeof analysis.overallScore !== "number" ||
        !Array.isArray(analysis.breakdown) ||
        !Array.isArray(analysis.strengths) ||
        !Array.isArray(analysis.suggestions)
    ) {
        throw new Error("Gemini returned an invalid analysis format.");
    }

    analysis.overallScore = clampScore(analysis.overallScore);
    analysis.breakdown = analysis.breakdown.map((row) => ({
        label: String(row.label ?? ""),
        score: clampScore(row.score),
    }));
    analysis.missingSections = Array.isArray(analysis.missingSections) ? analysis.missingSections : [];

    return analysis;
};

async function callGemini(pdfBase64, targetRole, apiKey) {
    const response = await fetch(GEMINI_API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
            model: GEMINI_MODEL,
            input: [
                { type: "document", data: pdfBase64, mime_type: "application/pdf" },
                { type: "text", text: buildPrompt(targetRole) },
            ],
        }),
        signal: AbortSignal.timeout(90000),
    });

    const result = await response.json();

    if (!response.ok) {
        logger.error("Gemini API error", result);
        throw new Error(result.error?.message || "Gemini API could not analyze the resume.");
    }

    const text = extractText(result);
    if (!text) throw new Error("Gemini returned no text output.");

    return parseAnalysis(text);
}

exports.analyzeResume = onCall(
    {
        region: "australia-southeast1",
        secrets: [GEMINI_API_KEY],
        timeoutSeconds: 120,
        memory: "512MiB",
        maxInstances: 5,
    },
    async (request) => {
        if (!request.auth) {
            throw new HttpsError("unauthenticated", "Please log in to analyse a resume.");
        }

        const uid = request.auth.uid;
        const { resumeId, fileBase64, targetRole = "" } = request.data ?? {};
        const role = String(targetRole).trim().slice(0, 100);

        let pdfBuffer;
        let resumeRef = null;

        if (resumeId) {
            if (typeof resumeId !== "string" || resumeId.includes("/")) {
                throw new HttpsError("invalid-argument", "Invalid resume.");
            }

            resumeRef = getFirestore().doc(`users/${uid}/resumes/${resumeId}`);
            const snap = await resumeRef.get();

            if (!snap.exists) {
                throw new HttpsError("not-found", "That resume couldn't be found.");
            }

            const { storagePath } = snap.data();
            if (!storagePath || !storagePath.startsWith(`users/${uid}/`)) {
                throw new HttpsError("failed-precondition", "This resume doesn't have a file to analyse.");
            }

            [pdfBuffer] = await getStorage().bucket().file(storagePath).download();
        } else if (typeof fileBase64 === "string" && fileBase64) {
            pdfBuffer = Buffer.from(fileBase64.replace(/^data:application\/pdf;base64,/i, ""), "base64");
        } else {
            throw new HttpsError("invalid-argument", "Please choose a resume to analyse.");
        }

        if (!pdfBuffer.length) {
            throw new HttpsError("invalid-argument", "The PDF is empty or invalid.");
        }
        if (pdfBuffer.length > MAX_PDF_BYTES) {
            throw new HttpsError("invalid-argument", "PDF file must be smaller than 7 MB.");
        }
        if (pdfBuffer.subarray(0, 5).toString() !== "%PDF-") {
            throw new HttpsError("invalid-argument", "Only PDF resumes can be analysed.");
        }

        let analysis;
        try {
            analysis = await callGemini(pdfBuffer.toString("base64"), role, GEMINI_API_KEY.value());
        } catch (error) {
            logger.error("Resume analysis error", error);
            throw new HttpsError(
                "internal",
                error.name === "TimeoutError"
                    ? "Resume analysis timed out. Please try again."
                    : "Resume analysis failed. Please try again."
            );
        }

        if (resumeRef) {
            await resumeRef.update({
                analysis: {
                    score: analysis.overallScore,
                    targetRole: role,
                    result: analysis,
                    analyzedAt: FieldValue.serverTimestamp(),
                },
            });
        }

        return { analysis };
    }
);
