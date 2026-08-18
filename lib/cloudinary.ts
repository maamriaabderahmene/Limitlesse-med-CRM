const ALLOWED_EXTENSIONS: Record<string, string[]> = {
  image: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
  audio: ['mp3', 'ogg', 'wav', 'webm'],
  video: ['mp4', 'webm', 'ogg', 'mov'],
  document: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'txt', 'csv'],
};

const MAX_FILE_SIZES: Record<string, number> = {
  image: 16 * 1024 * 1024,
  audio: 64 * 1024 * 1024,
  video: 64 * 1024 * 1024,
  document: 100 * 1024 * 1024,
};

export type UploadFileType = 'image' | 'audio' | 'video' | 'document';

export interface UploadProgress {
  loaded: number;
  total: number;
  percent: number;
}

export interface UploadResult {
  url: string;
  filename: string;
  mimetype: string;
  size: number;
}

export function detectFileType(mime: string, filename?: string): UploadFileType {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('video/')) return 'video';
  const ext = filename?.split('.').pop()?.toLowerCase();
  if (ext) {
    for (const [type, exts] of Object.entries(ALLOWED_EXTENSIONS)) {
      if (exts.includes(ext)) return type as UploadFileType;
    }
  }
  return 'document';
}

export function validateFile(file: File): string | null {
  const type = detectFileType(file.type, file.name);
  const maxSize = MAX_FILE_SIZES[type] || MAX_FILE_SIZES.document;
  if (file.size > maxSize) {
    return `File exceeds max size of ${Math.round(maxSize / 1024 / 1024)}MB`;
  }
  return null;
}

export function extensionLabel(filename: string): string {
  const ext = filename.split('.').pop()?.toUpperCase() || '';
  const map: Record<string, string> = {
    PDF: 'PDF', DOC: 'DOC', DOCX: 'DOCX', XLS: 'XLS', XLSX: 'XLSX',
    PPT: 'PPT', PPTX: 'PPTX', ZIP: 'ZIP', MP3: 'MP3', MP4: 'MP4',
    JPG: 'JPG', JPEG: 'JPEG', PNG: 'PNG', GIF: 'GIF', WEBP: 'WEBP',
    TXT: 'TXT', CSV: 'CSV',
  };
  return map[ext] || ext;
}

export async function uploadFile(file: File, onProgress?: (pct: number) => void, signal?: AbortSignal): Promise<UploadResult> {
  const validation = validateFile(file);
  if (validation) throw new Error(validation);

  return new Promise<UploadResult>((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload');
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const json = JSON.parse(xhr.responseText);
          if (json.success) resolve(json.data as UploadResult);
          else reject(new Error(json.message || 'Upload failed'));
        } catch { reject(new Error('Invalid upload response')); }
      } else {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error'));
    xhr.onabort = () => reject(new Error('Upload cancelled'));
    if (signal) signal.addEventListener('abort', () => xhr.abort());
    xhr.send(formData);
  });
}

export async function uploadMultipleFiles(files: File[], onProgress?: (pct: number) => void): Promise<UploadResult[]> {
  const results: UploadResult[] = [];
  for (let i = 0; i < files.length; i++) {
    const result = await uploadFile(files[i], (pct) => onProgress?.(Math.round((pct + i * 100) / files.length)));
    results.push(result);
  }
  return results;
}