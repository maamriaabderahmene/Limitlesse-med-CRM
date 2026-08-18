'use client';

import { useState, useCallback, useRef } from 'react';
import { uploadFile, uploadMultipleFiles, detectFileType, UploadResult } from '@/lib/cloudinary';

export interface UseMessagingUploadReturn {
  uploadFile: (file: File) => Promise<UploadResult>;
  uploadMultipleFiles: (files: File[]) => Promise<UploadResult[]>;
  uploadImage: (file: File) => Promise<UploadResult>;
  uploadAudio: (file: File) => Promise<UploadResult>;
  uploadVideo: (file: File) => Promise<UploadResult>;
  uploadDocument: (file: File) => Promise<UploadResult>;
  progress: number;
  uploading: boolean;
  error: string | null;
  result: UploadResult | null;
  reset: () => void;
  cancel: () => void;
}

export function useMessagingUpload(): UseMessagingUploadReturn {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    setProgress(0);
    setError(null);
    setResult(null);
    setUploading(false);
  }, []);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    abortRef.current?.abort();
    setUploading(false);
  }, []);

  const doUpload = useCallback(async (file: File): Promise<UploadResult> => {
    setUploading(true);
    setError(null);
    setResult(null);
    setProgress(0);
    controllerRef.current = new AbortController();
    try {
      const res = await uploadFile(file, (pct) => setProgress(pct), controllerRef.current.signal);
      setResult(res);
      return res;
    } catch (err) {
      if (err instanceof Error && err.message === 'Upload cancelled') {
        setProgress(0);
        throw err;
      }
      const message = err instanceof Error ? err.message : 'Upload failed';
      setError(message);
      throw err;
    } finally {
      setUploading(false);
      controllerRef.current = null;
    }
  }, []);

  const uploadSingle = useCallback(async (file: File) => doUpload(file), [doUpload]);

  const uploadMultiple = useCallback(async (files: File[]): Promise<UploadResult[]> => {
    setUploading(true);
    setError(null);
    setResult(null);
    setProgress(0);
    try {
      const results = await uploadMultipleFiles(files, (pct) => setProgress(pct));
      setResult(results[results.length - 1] || null);
      return results;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setError(message);
      throw err;
    } finally {
      setUploading(false);
    }
  }, []);

  const uploadImage = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) throw new Error('File is not an image');
    return doUpload(file);
  }, [doUpload]);

  const uploadAudio = useCallback(async (file: File) => {
    if (!file.type.startsWith('audio/')) throw new Error('File is not audio');
    return doUpload(file);
  }, [doUpload]);

  const uploadVideo = useCallback(async (file: File) => {
    if (!file.type.startsWith('video/')) throw new Error('File is not a video');
    return doUpload(file);
  }, [doUpload]);

  const uploadDocument = useCallback(async (file: File) => doUpload(file), [doUpload]);

  return {
    uploadFile: uploadSingle,
    uploadMultipleFiles: uploadMultiple,
    uploadImage,
    uploadAudio,
    uploadVideo,
    uploadDocument,
    progress,
    uploading,
    error,
    result,
    reset,
    cancel,
  };
}
