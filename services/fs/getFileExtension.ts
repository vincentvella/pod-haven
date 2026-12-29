const KNOWN = /\.(mp3|m4a|m4b|m4v|mp4|mov|aac|wav|ogg|opus|flac)$/i;

/** Extension for a downloaded episode. Many podcast hosts leave it out of the address. */
export function getFileExtension(url: string) {
  return url.split(/[?#]/)[0].match(KNOWN)?.[1].toLowerCase() ?? "mp3";
}
