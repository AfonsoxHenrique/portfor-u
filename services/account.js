import { EmailAuthProvider, reauthenticateWithCredential, signOut } from "firebase/auth";
import { doc, updateDoc, serverTimestamp, deleteField } from "firebase/firestore";
import { auth, db } from "../firebase/firebase";
import { unpublishProfile } from "./publicProfile";

export const DELETION_GRACE_DAYS = 30;

// Firestore Timestamp, account deletion on date
export const getDeletionDate = (requestedAt) => {
  if (!requestedAt) return null;
  const start = requestedAt.toDate ? requestedAt.toDate() : new Date(requestedAt);
  return new Date(start.getTime() + DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000);
};

export async function requestAccountDeletion(password) {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");

  // Confirm it's really them before flagging the account
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  } catch (e) {
    if (e.code === "auth/wrong-password" || e.code === "auth/invalid-credential") {
      throw new Error("Incorrect password.");
    }
    if (e.code === "auth/too-many-requests") {
      throw new Error("Too many attempts. Please try again later.");
    }
    throw e;
  }

  // Take the public profile offline straight away
  await unpublishProfile().catch(() => {});

  await updateDoc(doc(db, "users", user.uid), { deletionRequestedAt: serverTimestamp() });
  await signOut(auth);
}

export async function cancelAccountDeletion() {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Not signed in");
  await updateDoc(doc(db, "users", uid), { deletionRequestedAt: deleteField() });
}