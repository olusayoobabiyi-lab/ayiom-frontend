/**
 * Resolve year from an album object or its date string.
 */
export function getAlbumYear(album) {
  if (!album) return new Date().getFullYear();
  const numericYear = parseInt(album.year, 10);
  if (Number.isInteger(numericYear) && numericYear >= 1900 && numericYear <= 2100) {
    return numericYear;
  }
  if (typeof album.date === "string") {
    const match = album.date.match(/\b(19|20)\d{2}\b/);
    if (match) return parseInt(match[0], 10);
  }
  if (album.createdAt) {
    return new Date(album.createdAt).getFullYear();
  }
  return new Date().getFullYear();
}

/**
 * Parse a video URL into either an embeddable iframe source (YouTube/Vimeo)
 * or a direct HTML5 video source (e.g., Cloudflare R2 MP4/WebM/MOV).
 */
export function parseVideoSource(url) {
  if (!url || typeof url !== "string") {
    return { kind: "video", src: "", thumbnail: "" };
  }

  const trimmed = url.trim();

  // YouTube (watch, shorts, youtu.be, embed)
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  if (ytMatch && ytMatch[1]) {
    const id = ytMatch[1];
    return {
      kind: "iframe",
      src: `https://www.youtube.com/embed/${id}?rel=0`,
      thumbnail: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
    };
  }

  // Vimeo
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch && vimeoMatch[1]) {
    return {
      kind: "iframe",
      src: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      thumbnail: "",
    };
  }

  return {
    kind: "video",
    src: trimmed,
    thumbnail: "",
  };
}
