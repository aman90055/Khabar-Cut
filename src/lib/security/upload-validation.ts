export type UploadCategory = 'image' | 'avatar' | 'media';

interface FileSignatureRule {
  mime: string;
  ext: string;
  mediaType: 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  matches: (buf: Buffer) => boolean;
}

const ASCII = (buf: Buffer, offset: number, length: number) =>
  buf.subarray(offset, offset + length).toString('ascii');

const IMAGE_RULES: FileSignatureRule[] = [
  {
    mime: 'image/jpeg',
    ext: 'jpg',
    mediaType: 'IMAGE',
    matches: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    mime: 'image/png',
    ext: 'png',
    mediaType: 'IMAGE',
    matches: (b) =>
      b.length >= 8 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47 &&
      b[4] === 0x0d &&
      b[5] === 0x0a &&
      b[6] === 0x1a &&
      b[7] === 0x0a,
  },
  {
    mime: 'image/gif',
    ext: 'gif',
    mediaType: 'IMAGE',
    matches: (b) => {
      if (b.length < 6) return false;
      const head = ASCII(b, 0, 6);
      return head === 'GIF87a' || head === 'GIF89a';
    },
  },
  {
    mime: 'image/webp',
    ext: 'webp',
    mediaType: 'IMAGE',
    matches: (b) => b.length >= 12 && ASCII(b, 0, 4) === 'RIFF' && ASCII(b, 8, 4) === 'WEBP',
  },
  {
    mime: 'image/avif',
    ext: 'avif',
    mediaType: 'IMAGE',
    matches: (b) => {
      if (b.length < 12 || ASCII(b, 4, 4) !== 'ftyp') return false;
      const brand = ASCII(b, 8, 4);
      return brand === 'avif' || brand === 'avis' || brand === 'mif1' || brand === 'msf1';
    },
  },
];

const MEDIA_EXTRA_RULES: FileSignatureRule[] = [
  {
    mime: 'video/mp4',
    ext: 'mp4',
    mediaType: 'VIDEO',
    matches: (b) => {
      if (b.length < 12 || ASCII(b, 4, 4) !== 'ftyp') return false;
      const brand = ASCII(b, 8, 4).toLowerCase();
      return !['avif', 'avis', 'qt  '].includes(brand);
    },
  },
  {
    mime: 'video/quicktime',
    ext: 'mov',
    mediaType: 'VIDEO',
    matches: (b) => b.length >= 12 && ASCII(b, 4, 4) === 'ftyp' && ASCII(b, 8, 4) === 'qt  ',
  },
  {
    mime: 'video/webm',
    ext: 'webm',
    mediaType: 'VIDEO',
    matches: (b) =>
      b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3,
  },
  {
    mime: 'application/pdf',
    ext: 'pdf',
    mediaType: 'DOCUMENT',
    matches: (b) => b.length >= 5 && ASCII(b, 0, 5) === '%PDF-',
  },
];

const ALLOWED_BY_CATEGORY: Record<UploadCategory, { rules: FileSignatureRule[]; maxBytesByType: Record<string, number> }> = {
  image: {
    rules: IMAGE_RULES,
    maxBytesByType: { IMAGE: 10 * 1024 * 1024 },
  },
  avatar: {
    rules: IMAGE_RULES.filter((r) => r.mime !== 'image/gif'),
    maxBytesByType: { IMAGE: 5 * 1024 * 1024 },
  },
  media: {
    rules: [...IMAGE_RULES, ...MEDIA_EXTRA_RULES],
    maxBytesByType: {
      IMAGE: 10 * 1024 * 1024,
      DOCUMENT: 15 * 1024 * 1024,
      VIDEO: 50 * 1024 * 1024,
    },
  },
};

export interface ValidatedUpload {
  mime: string;
  ext: string;
  mediaType: 'IMAGE' | 'VIDEO' | 'DOCUMENT';
}

export function validateUploadedFile(
  buffer: Buffer,
  declaredMime: string,
  category: UploadCategory
): { ok: true; file: ValidatedUpload } | { ok: false; error: string } {
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: 'फ़ाइल खाली है (Empty file)' };
  }

  const config = ALLOWED_BY_CATEGORY[category];
  const normalizedMime = (declaredMime || '').toLowerCase().trim();

  // Block dangerous active content explicitly even if disguised
  if (
    normalizedMime.includes('svg') ||
    normalizedMime.includes('html') ||
    normalizedMime.includes('javascript') ||
    normalizedMime.includes('xml')
  ) {
    return { ok: false, error: 'सुरक्षा कारणों से यह फ़ाइल प्रकार अमान्य है।' };
  }

  const matchedRule = config.rules.find((rule) => rule.matches(buffer));
  if (!matchedRule) {
    return {
      ok: false,
      error:
        category === 'media'
          ? 'अमान्य फ़ाइल प्रकार। केवल JPG, PNG, WebP, GIF, AVIF, MP4, WebM, MOV या PDF अपलोड करें।'
          : 'अमान्य इमेज फ़ाइल। केवल JPG, PNG, WebP या AVIF इमेज ही अपलोड करें।',
    };
  }

  const maxBytes = config.maxBytesByType[matchedRule.mediaType] ?? 10 * 1024 * 1024;
  if (buffer.length > maxBytes) {
    const maxMB = Math.round(maxBytes / (1024 * 1024));
    return { ok: false, error: `फ़ाइल का आकार ${maxMB}MB से कम होना चाहिए।` };
  }

  return {
    ok: true,
    file: {
      mime: matchedRule.mime,
      ext: matchedRule.ext,
      mediaType: matchedRule.mediaType,
    },
  };
}
