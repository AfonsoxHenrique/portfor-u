# Portfor-U

Portfor-U is a mobile application developed using React Native, Expo, JavaScript, and Firebase. The application helps users manage professional profile information and resumes.

Below is the guide to recreate the project in case our backend shuts down and the project is inaccessible.

## Technologies Used

- React Native
- Expo and Expo Router
- JavaScript
- Firebase Authentication
- Cloud Firestore
- Firebase Storage
- Visual Studio Code
- Git and GitHub

## Getting Started

### Prerequisites

Before running the project, install:

- Node.js
- Git
- Visual Studio Code
- Expo Go on a compatible mobile device, or Android Studio for an Android emulator

### Installation

1. Clone or download the project repository.
2. Open the project folder in Visual Studio Code.
3. Open the terminal in the project directory.
4. Install the dependencies:

   ```bash
   npm install
   ```

5. Configure Firebase as described below.
6. Start the development server:

   ```bash
   npx expo start
   ```

Follow the instructions in the terminal to open the application on a device or emulator.

## Firebase Setup

The application uses Firebase for authentication, database storage, and uploaded files. The Portfor-U team used Australia-southeast1 as the location of
the Firebase server just to keep data in Australia.

### Firebase Authentication

1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Create a new Firebase project or select an existing one.
3. Open Authentication and enable the sign-in methods required by the application (Email verification).
4. Configure the Firebase initialization file in the `firebase` folder.

### Cloud Firestore

Data Model in Firestore

```text
users/{uid}
  profile fields: firstName, lastName, fullName, email, role, photoURL, photoPath,
                  phone (private), location, headline, bio, linkedin, portfolio
  publicSettings: { visible, username, projects, showExperience,
                    showCertificates, showEmail, publishedAt }

  projects/{id}         category, title, summary, description, role, techStack[],
                        links[], images[{ url, path }], startDate, endDate,
                        featured, source ("manual" | "github"), githubRepoId
  workExperience/{id}   jobTitle, company, location, workArrangement,
                        startDate, endDate, currentlyWorkHere, description
  education/{id}        qualification details, institution, dates, description
  certificates/{id}     certificate details and verification result
  resumes/{id}          fileName, name, downloadURL, storagePath, size, contentType,
                        source ("generated" for built resumes), analysis { score, ... },
                        content + sections (built resumes only)
```

usernames/{handle} { uid }: one owner per username
publicProfiles/{handle} published, public-safe copy of a portfolio

### Firebase Storage

Data Model in Storage

```text

```

The current resume screen supports PDF and DOCX uploads up to 10 MB.

### Cloud Functions

The functions/ folder containts server-sided code that must never run in the app:

| Function            | Purpose                                                                                                                                                                     |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| analyzeResume       | Sends a resume PDF to Gemini and returns a structured analysis. For saved resumes it reads the file from Storage and saves the score onto the resume. Logged-in users only. |
| checkCertificateURL | Checks certificate verification links with supported issuers (currently Credly). Logged-in users only.                                                                      |

### Firebase Deploy

``bash
npx firebase-tools login
npx firebase-tools use --add # pick your Firebase project
npx firebase-tools functions:secrets:set GEMINI_API_KEY
cd functions && npm install && cd ..
npx expo export --platform web
npx firebase-tools deploy # rules, functions and hosting

````

If `firebase.json` contains `"site": "portfor-u"`, change it to your own Hosting site ID (Firebase Console → Hosting) or remove it.

### Updating an existing deployment

Deploy only what changed, so you don't overwrite anything edited in the console:

```bash
npx firebase-tools deploy --only hosting      # after npx expo export --platform web
npx firebase-tools deploy --only functions
npx firebase-tools deploy --only firestore:rules,storage
````

## Project Structure

```text
app/                      Screens and routes (Expo Router)
  (auth)/                 Login, sign up, email verification
  (dashboard)/            Tab screens: home, resumes, experience, education,
                          certificates, admin
  (profile)/              Profile, edit profile, change password, public profile settings
  u/[username].jsx        Public portfolio page (app + web)
components/               Reusable UI, grouped by feature (ui, form, home,
                          resume, experience, settings, public)
services/                 All Firebase reads/writes and external calls
hooks/                    useAuthUser, useUserProfile
utils/                    Dates, links, resume template and content helpers
constants/                Project categories
theme/                    Colour palettes (light/dark), spacing, ThemeContext
firebase/                 Firebase config (native and web)
functions/                Cloud Functions (analyzeResume, checkCertificateURL)
firestore.rules           Firestore security rules
storage.rules             Storage security rules
firebase.json             Firebase Hosting and Functions configuration
```

## Long-Term Maintenance and Data Backup

The project is intended to remain accessible for future maintenance. The source code and Firebase backend must be treated separately.

Keeping the source code in GitHub does not preserve Firebase user accounts, Firestore records, or uploaded Storage files.

To ensure the project can be restored in the future:

1. Keep the source code and dependency lockfile in the repository.
2. Keep firestore.rules, storage.rules and firebase.json in sync with what is published in the console.
3. Document enabled services, sign-in methods, secrets (names only, never values) and the data model above.
4. Back up Firebase Storage files separately.
5. Preserve Firestore and Storage security rules and any required indexes.
6. Address Firebase Authentication user exports separately if existing accounts must be retained.
7. Test the application with a newly configured Firebase project before the original backend is discontinued.

If the original Firebase project becomes unavailable, create a new project, enable the required services, configure the app with the new Firebase settings, restore any available backups, and test the application.

Without backups, the source code may still be available, but the original database records, user accounts, and uploaded files cannot be recovered automatically.

## Troubleshooting

- **Authentication errors:** Check that Firebase Authentication is enabled and the correct sign-in method is configured.
- **Firestore permission errors:** Check the security rules and confirm that the user is signed in.
- **Resume files cannot be opened:** Verify that the Storage object exists and that its path and access permissions are correct.
- **Resume files remain after deleting records:** Firestore and Firebase Storage are separate services. Both the document and the associated file must be deleted.
- **Expo cannot start:** Check Node.js, project dependencies, and the Expo development server.

## Official Documentation

- [Expo Documentation](https://docs.expo.dev/)
- [Firebase Documentation](https://firebase.google.com/docs)
- [Firestore Export and Import](https://firebase.google.com/docs/firestore/manage-data/export-import)
- [Firebase Console](https://console.firebase.google.com/)

---
