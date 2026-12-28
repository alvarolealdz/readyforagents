export function publicAlternates(path: string) {
  return { canonical: path, languages: { en: path, "x-default": path } };
}
