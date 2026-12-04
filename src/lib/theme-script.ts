// Runs in <head> before the page paints, so the right theme shows immediately
// (no flash of the wrong theme). Dark is the default; light only if chosen. Kept in a plain module, not a
// "use client" file, so the server layout can import the string.
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");var d=t?t==="dark":true;document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;
