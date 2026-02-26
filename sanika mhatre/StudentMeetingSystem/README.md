# Student Meeting Booking System

A fully functional, enterprise-grade web application for scheduling student-teacher meetings. Built with Vanilla HTML, CSS, JavaScript, and Firebase, this application features a premium SaaS aesthetic with glassmorphism, smooth animations, and responsive design.

## Features ✨

- **Premium UI/UX:** Glassmorphism layouts, animated gradient backgrounds, soft shadows, hover scaling effects, and micro-interactions.
- **Role-based Authentication:** 
  - Students can sign in and book meetings. 
  - Admin (`admin@system.com`) gets access to a special management dashboard.
- **Booking Flow (Students):** 
  - Validated forms to collect Name, Class, Roll No, Teacher Name, Date, and Time.
  - Interactive "Success" summary page using local session state securely.
- **Management Dashboard (Admin):** 
  - Real-time data feed using Firestore `onSnapshot()`.
  - Filter bookings by Teacher, Date, and Status.
  - Approve or Cancel meetings directly from the UI.
  - Animated Stat cards showing booking counts.
- **Firebase Backend:**
  - Firebase Authentication (Email/Password)
  - Firebase Firestore (Database for appointments)

## Directory Structure 📂

```
StudentMeetingSystem/
│
├── css/
│   └── style.css            # Unified premium stylesheet
│
├── js/
│   ├── firebase.js          # Firebase Configuration and initialization
│   ├── auth.js              # Authentication and login logic
│   ├── booking.js           # Form submission and Firestore writes
│   ├── summary.js           # Reading UI flow state and UI rendering
│   └── admin.js             # Real-time Firestore dashboard logic
│
├── login.html               # Main entry point - User/Admin sign in
├── register.html            # User registration page
├── booking.html             # Student meeting request form
├── summary.html             # Booking confirmation page
├── admin.html               # Management dashboard
└── README.md                # Project documentation
```

## Firebase Setup ⚙️

To run the application, you must connect it to your Firebase instance:

1. Go to the [Firebase Console](https://console.firebase.google.com/).
2. Create a new project.
3. Enable **Authentication** (Sign-in method: Email / Password).
4. Create a **Firestore Database** and start in test mode (for development), or use the following rules conceptually to separate student vs admin access:
   ```javascript
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /appointments/{appointmentId} {
         // Anyone signed in can read/create their own
         allow read, create: if request.auth != null;
         // Only admin can update
         allow update, delete: if request.auth.token.email == 'admin@system.com';
       }
     }
   }
   ```
5. Go to Project Settings -> General -> Your apps -> Web app `(</>)` and copy the `firebaseConfig` object.
6. Open `js/firebase.js` in this project and replace the placeholder `firebaseConfig` with your actual keys.

**Important:** To log into the Admin panel, manually create a user in your Firebase Auth console with the email `admin@system.com` and a password of your choice.

## Future Scalability 🚀
While this covers the core, the system is designed to easily integrate:
- Email notification webhooks for status changes (e.g. `booking_status: approved` triggers an email to the student).
- Real-time Teacher availability slots via nested collections.
- Google Calendar sync and iCal event downloads.

## Running the Application 🏃‍♂️

Simply open `login.html` inside any modern browser. Or serve the directory using `npx serve` or `Live Server` in VS Code for a better local development experience (recommended for Firebase Auth domain restrictions).
