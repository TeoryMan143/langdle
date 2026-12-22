/** `localStorage` key of the chosen theme, `dark` or `light`; none follows the system. */
export const THEME_KEY = 'theme';

/** Puts `.dark` on `<html>` before the first paint, from the layout's `<head>`. */
export const themeScript = `try{var t=localStorage.getItem('${THEME_KEY}');document.documentElement.classList.toggle('dark',t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches)}catch(e){}`;
