// Tiny module (no imports): current language. English is the default.
const KEY = 'kk_lang';
export const getLang = () => {
  try {
    return localStorage.getItem(KEY) === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
};
export const setLang = (l) => {
  try {
    localStorage.setItem(KEY, l === 'bn' ? 'bn' : 'en');
  } catch {
    /* ignore */
  }
  location.reload();
};
