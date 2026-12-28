// Photos picked for a service or product. Files can't be stored with the typed answers, so a row keeps only a key to its file.
const picked = new Map<string, File>();

// `id` is the saved row, so editing updates it instead of making a new one.
export type RowPhoto = { id?: string | null; photoPath?: string | null; photoKey?: string };

export function rememberPhoto(file: File): string {
  const key = crypto.randomUUID();
  picked.set(key, file);
  return key;
}

// Undefined after a page reload: the file is gone and the row falls back to its saved photo, if any.
// The app also puts short videos in the shared gallery; they are told apart by the file ending.
export const isVideo = (src: string | null | undefined): boolean => /\.(mp4|m4v|mov|webm)(\?|#|$)/i.test(src ?? "");

export const pickedPhoto = (key: string | undefined): File | undefined => (key ? picked.get(key) : undefined);
