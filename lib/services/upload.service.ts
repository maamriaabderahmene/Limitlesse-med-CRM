const ALLOWED_MIME_TYPES: Record<string, string[]> = {
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  audio: ['audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/mp4'],
  video: ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'],
  document: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip',
    'application/x-zip-compressed',
    'text/plain',
    'text/csv',
  ],
};

const MAX_FILE_SIZES: Record<string, number> = {
  image: 100 * 1024 * 1024,
  audio: 200 * 1024 * 1024,
  video: 500 * 1024 * 1024,
  document: 500 * 1024 * 1024,
};

export type UploadFileType = 'image' | 'audio' | 'video' | 'document';

export interface UploadResult {
  url: string;
  filename: string;
  mimetype: string;
  size: number;
}

export interface UploadProgress {
  loaded: number;
  total: number;
  percent: number;
}

export interface UploadOptions {
  onProgress?: (progress: UploadProgress) => void;
  signal?: AbortSignal;
}

export const UploadService = {
  detectFileType(mime: string): UploadFileType {
    for (const [type, mimes] of Object.entries(ALLOWED_MIME_TYPES)) {
      if (mimes.includes(mime)) return type as UploadFileType;
    }
    if (mime.startsWith('image/')) return 'image';
    if (mime.startsWith('audio/')) return 'audio';
    if (mime.startsWith('video/')) return 'video';
    return 'document';
  },

  validateFile(file: File): string | null {
    const mime = file.type;
    const type = this.detectFileType(mime);
    const maxSize = MAX_FILE_SIZES[type] || MAX_FILE_SIZES.document;
    if (file.size > maxSize) {
      return `File exceeds maximum size of ${Math.round(maxSize / 1024 / 1024)}MB`;
    }
    return null;
  },

  extensionLabel(filename: string): string {
    const ext = filename.split('.').pop()?.toUpperCase() || '';
    const map: Record<string, string> = {
      pdf: 'PDF',
      doc: 'DOC',
      docx: 'DOCX',
      xls: 'XLS',
      xlsx: 'XLSX',
      ppt: 'PPT',
      pptx: 'PPTX',
      zip: 'ZIP',
      rar: 'RAR',
      mp3: 'MP3',
      mp4: 'MP4',
      jpg: 'JPG',
      jpeg: 'JPEG',
      png: 'PNG',
      gif: 'GIF',
      webp: 'WEBP',
      txt: 'TXT',
      csv: 'CSV',
    };
    return map[ext.toLowerCase()] || ext;
  },

  async uploadFile(file: File, options?: UploadOptions): Promise<UploadResult> {
    const validation = this.validateFile(file);
    if (validation) throw new Error(validation);
    const formData = new FormData();
    formData.append('file', file);
    if (options?.signal) {
      const res = await fetch('/api/upload', { method: 'POST', body: formData, signal: options.signal });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Upload failed');
      }
      const json = await res.json();
      if (!json.success) throw new Error(json.message || 'Upload failed');
      return json.data as UploadResult;
    }
    return new Promise<UploadResult>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload');
      xhr.withCredentials = true;
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && options?.onProgress) {
          options.onProgress({ loaded: e.loaded, total: e.total, percent: Math.round((e.loaded / e.total) * 100) });
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const json = JSON.parse(xhr.responseText);
            if (json.success) resolve(json.data as UploadResult);
            else reject(new Error(json.message || 'Upload failed'));
          } catch {
            reject(new Error('Invalid upload response'));
          }
        } else {
          reject(new Error(`Upload failed with status ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error('Network error during upload'));
      xhr.onabort = () => reject(new Error('Upload cancelled'));
      if (options?.signal) {
        options.signal.addEventListener('abort', () => xhr.abort());
      }
      xhr.send(formData);
    });
  },

  async uploadMultipleFiles(files: File[], options?: UploadOptions): Promise<UploadResult[]> {
    return Promise.all(files.map((f) => this.uploadFile(f, options)));
  },
};
