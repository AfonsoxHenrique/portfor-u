const { onSchedule } = require("firebase-functions/v2/scheduler");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");

if (!admin.apps.length) admin.initializeApp();

const GRACE_DAYS = 30;

exports.deleteExpiredAccounts = onSchedule(
  {
    schedule: "every day 03:00",
    timeZone: "Australia/Melbourne",
    region: "australia-southeast1",
  },
  async () => {
    const db = admin.firestore();
    const cutoff = admin.firestore.Timestamp.fromMillis(Date.now() - GRACE_DAYS * 24 * 60 * 60 * 1000);

    const expired = await db.collection("users").where("deletionRequestedAt", "<=", cutoff).get();
    logger.info(`Accounts to delete: ${expired.size}`);

    for (const userDoc of expired.docs) {
      const uid = userDoc.id;
      const username = userDoc.get("publicSettings.username");

      try {
        await admin.auth().deleteUser(uid).catch((e) => {
          if (e.code !== "auth/user-not-found") throw e;
        });

        await admin.storage().bucket().deleteFiles({ prefix: `users/${uid}/` });

        if (username) {
          await db.doc(`publicProfiles/${username}`).delete();
          await db.doc(`usernames/${username}`).delete();
        }

        await db.recursiveDelete(userDoc.ref);

        logger.info(`Deleted account ${uid}`);
      } catch (error) {
        logger.error(`Failed to delete account ${uid}`, error);
      }
    }
  }
);