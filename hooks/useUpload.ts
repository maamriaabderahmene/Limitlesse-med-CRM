'use client';

import { useState, useCallback, useRef } from 'react';
import { UploadService, UploadResult, UploadFileType, UploadProgress } from '@/lib/services/upload.service';

export interface UseUploadReturn {
  uploadFile: (file: File) => Promise<UploadResult>;
  uploadMultipleFiles: (files: File[]) => Promise<UploadResult[]>;
  uploadImage: (file: File) => Promise<UploadResult>;
  uploadAudio: (file: File) => Promise<UploadResult>;
  uploadVideo: (file: File) => Promise<UploadResult>;
  uploadDocument: (file: File) => Promise<UploadResult>;
  deleteFile: (publicId: string) => Promise<void>;
  progress: UploadProgress | null;
  uploading: boolean;
  error: string | null;
  result: UploadResult | null;
  reset: () => void;
}

export function useUpload(): UseUploadReturn {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    setProgress(null);
    setError(null);
    setResult(null);
    setUploading(false);
  }, []);

  const uploadFile = useCallback(async (file: File): Promise<UploadResult> => {
    setUploading(true);
    setError(null);
    setResult(null);
    abortRef.current = new AbortController();
    try {
      const res = await UploadService.uploadFile(file, {
        onProgress: setProgress,
        signal: abortRef.current.signal,
      });
      setResult(res);
      return res;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setError(message);
      throw err;
    } finally {
      setUploading(false);
      setProgress(null);
      abortRef.current = null;
    }
  }, []);

  const uploadMultipleFiles = useCallback(async (files: File[]): Promise<UploadResult[]> => {
    setUploading(true);
    setError(null);
    abortRef.current = new AbortController();
    try {
      const results = await UploadService.uploadMultipleFiles(files, {
        onProgress: setProgress,
        signal: abortRef.current.signal,
      });
      return results;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setError(message);
      throw err;
    } finally {
      setUploading(false);
      setProgress(null);
      abortRef.current = null;
    }
  }, []);

  const uploadImage = useCallback((file: File) => {
    const mime = file.type;
    if (!mime.startsWith('image/')) return Promise.reject(new Error('File is not an image'));
    return uploadFile(file);
  }, [uploadFile]);

  const uploadAudio = useCallback((file: File) => {
    const mime = file.type;
    if (!mime.startsWith('audio/')) return Promise.reject(new Error('File is not audio'));
    return uploadFile(file);
  }, [uploadFile]);

  const uploadVideo = useCallback((file: File) => {
    const mime = file.type;
    if (!mime.startsWith('video/')) return Promise.reject(new Error('File is not a video'));
    return uploadFile(file);
  }, [uploadFile]);

  const uploadDocument = useCallback((file: File) => uploadFile(file), [uploadFile]);

  const deleteFile = useCallback(async (_publicId: string) => {
    // Cloudinary deletion handled server-side if needed
  }, []);

  return {
    uploadFile,
    uploadMultipleFiles,
    uploadImage,
    uploadAudio,
    uploadVideo,
    uploadDocument,
    deleteFile,
    progress,
    uploading,
    error,
    result,
    reset,
  };
}
