/* ==================================================================
   CONNECTIONS — Firebase (login and text) and Google Drive (photos)
   ------------------------------------------------------------------
   All three values are safe to publish. Only people on the "admins"
   list in Firebase can change anything.
   Never put a password in this file.
   ================================================================== */
window.FIREBASE_CONFIG = {
  apiKey:         'AIzaSyAmOWYRnpN0LWiLd9LP4QHXg7QwUcJU3DY',
  databaseURL:    'https://bsauu-website-default-rtdb.firebaseio.com',
  driveScriptURL: '',  // paste the web app URL here: https://script.google.com/macros/s/..../exec

  alumniFormURL:  ''   // paste your Google Form link here: opens from "Are you an alum? Add your info"
};
