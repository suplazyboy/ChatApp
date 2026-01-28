import { useState, useCallback, useRef } from 'react';
import { fileApi } from '../services/file.api';

const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB

interface UploadProgress {
  fileId: number | null;
  progress: number;
  status: 'idle' | 'hashing' | 'uploading' | 'completed' | 'error';
  error?: string;
}

interface UploadResult {
  id: number;
  url: string;
  thumbnailUrl: string | null;
  name: string;
  size: number;
  mimeType: string;
}

export function useFileUpload() {
  const [uploadProgress, setUploadProgress] = useState<UploadProgress>({
    fileId: null,
    progress: 0,
    status: 'idle',
  });

  const abortControllerRef = useRef<AbortController | null>(null);

  const calculateHash = async (file: File): Promise<string> => {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  };

  const calculateChunkHash = async (chunk: Blob): Promise<string> => {
    const buffer = await chunk.arrayBuffer();
    // Use a simpler hash for chunks
    const hashBuffer = await crypto.subtle.digest('SHA-1', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  };

  const uploadFile = useCallback(async (file: File): Promise<UploadResult> => {
    abortControllerRef.current = new AbortController();

    try {
      // 1. Calculate file hash
      setUploadProgress({ fileId: null, progress: 0, status: 'hashing' });
      const fileHash = await calculateHash(file);

      // 2. Initialize upload
      const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
      const initResult = await fileApi.initUpload({
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        hash: fileHash,
        totalChunks,
      });

      // Instant upload (file already exists)
      if (initResult.instantUpload) {
        setUploadProgress({ fileId: initResult.fileId, progress: 100, status: 'completed' });
        return await fileApi.getFile(initResult.fileId);
      }

      const fileId = initResult.fileId;
      const uploadedChunks = new Set(initResult.uploadedChunks);

      setUploadProgress({ fileId, progress: 0, status: 'uploading' });

      // 3. Upload chunks
      let completedChunks = uploadedChunks.size;

      for (let i = 0; i < totalChunks; i++) {
        // Check if cancelled
        if (abortControllerRef.current?.signal.aborted) {
          throw new Error('Upload cancelled');
        }

        // Skip already uploaded chunks (resume upload)
        if (uploadedChunks.has(i)) {
          continue;
        }

        const start = i * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, file.size);
        const chunk = file.slice(start, end);
        const chunkHash = await calculateChunkHash(chunk);

        await fileApi.uploadChunk(fileId, i, chunk, chunkHash);

        completedChunks++;
        const progress = Math.round((completedChunks / totalChunks) * 100);
        setUploadProgress((prev) => ({ ...prev, progress }));
      }

      // 4. Complete upload
      const completeResult = await fileApi.completeUpload(fileId);

      setUploadProgress({ fileId, progress: 100, status: 'completed' });

      return completeResult;
    } catch (error: any) {
      setUploadProgress((prev) => ({
        ...prev,
        status: 'error',
        error: error.message,
      }));
      throw error;
    }
  }, []);

  const cancelUpload = useCallback(() => {
    abortControllerRef.current?.abort();
    setUploadProgress({ fileId: null, progress: 0, status: 'idle' });
  }, []);

  const resetUpload = useCallback(() => {
    setUploadProgress({ fileId: null, progress: 0, status: 'idle' });
  }, []);

  return {
    uploadFile,
    cancelUpload,
    resetUpload,
    uploadProgress,
  };
}
