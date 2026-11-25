import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { cacheDirectory, deleteAsync, moveAsync } from "expo-file-system/legacy";
import { addDoc, collection, doc, getDoc, getDocs, serverTimestamp, updateDoc } from "firebase/firestore";

import { auth, db } from "../firebase/firebase"; 
import { uploadFile, deleteFile } from "./storage";

const A4 = { width: 595, height: 842 };
const resumeDoc = (uid, id) => doc(db, "users", uid, "resumes", id);
const requireUid = () => {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You need to be signed in.");
  return uid;
};

const readAll = async (uid, name) => {
  const snap = await getDocs(collection(db, "users", uid, name));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

export async function loadResumeData() {
  const uid = requireUid();
  const [userSnap, experience, projects, education] = await Promise.all([
    getDoc(doc(db, "users", uid)),
    readAll(uid, "workExperience"),
    readAll(uid, "projects"),
    readAll(uid, "education"),
  ]);
  return {
  profile: { ...(userSnap.data() ?? {}), email: auth.currentUser?.email ?? userSnap.data()?.email },
  experience, projects, education,
};
}

export function previewResume(html) {
  return Print.printAsync({ html, ...A4 });
}

export async function generateResumePdf(html, fileName = "Resume") {
  const { uri } = await Print.printToFileAsync({ html, ...A4 });

  try {
    const safeName = `${fileName.replace(/[^a-z0-9 _-]/gi, "").trim().replace(/\s+/g, "_") || "Resume"}.pdf`;
    const target = `${cacheDirectory}${safeName}`;

    await deleteAsync(target, { idempotent: true }); // remove an older copy if it exists
    await moveAsync({ from: uri, to: target });
    return target;
  } catch (error) {
    console.warn("Couldn't rename resume PDF, using the original file:", error);
    return uri;
  }
}

export async function saveGeneratedResume(uri, name, { content = null, sections = null } = {}) {
  const uid = requireUid();
  const storagePath = `users/${uid}/resumes/${Date.now()}.pdf`;
  const { url, size } = await uploadFile(uri, storagePath, "application/pdf");

  const ref = await addDoc(collection(db, "users", uid, "resumes"), {
    name,
    fileName: `${name}.pdf`,
    downloadURL: url,
    storagePath,
    size: size ?? null,
    contentType: "application/pdf",
    source: "generated",
    content,
    sections,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getResume(id) {
  const uid = requireUid();
  const snap = await getDoc(resumeDoc(uid, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

// Uploads the regenerated PDF, saves the edited content, then removes the old PDF.
export async function updateGeneratedResume(id, { uri, name, content, sections, previousStoragePath }) {
  const uid = requireUid();
  const storagePath = `users/${uid}/resumes/${Date.now()}.pdf`;
  const { url, size } = await uploadFile(uri, storagePath, "application/pdf");

  await updateDoc(resumeDoc(uid, id), {
    name,
    fileName: `${name}.pdf`,
    downloadURL: url,
    storagePath,
    size: size ?? null,
    content,
    sections,
    updatedAt: serverTimestamp(),
  });

  if (previousStoragePath && previousStoragePath !== storagePath) {
    deleteFile(previousStoragePath).catch(() => {});
  }
}
