/** Small stable hash (djb2, base 36). Keys code cells by their starter code; used on both server and client. */
export function hash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** The key a cell's code is saved and tracked under: "<lesson id>:<hash of its starter code>". */
export const cellKey = (lessonId: string, starter: string) => `${lessonId}:${hash(starter)}`;
