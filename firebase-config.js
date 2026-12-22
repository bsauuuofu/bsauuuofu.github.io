/* ==================================================================
   FIREBASE SETTINGS — the only file you edit to connect Firebase
   ------------------------------------------------------------------
   Firebase console -> Project settings -> General -> Your apps -> Web.
   Copy these two values from the config it shows you.

   Both are safe to publish. They only say WHICH project to use; the
   rules in database.rules.json decide who may change anything.
   Never put a password or a "service account" file in this repository.

   While these are empty, the website shows the .json files instead.
   ================================================================== */
window.FIREBASE_CONFIG = {
  apiKey:      'AIzaSyAmOWYRnpN0LWiLd9LP4QHXg7QwUcJU3DY',
  databaseURL: 'https://bsauu-website-default-rtdb.firebaseio.com'
};
