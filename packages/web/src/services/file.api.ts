import api from './api';

interface InitUploadResult {
  fileId: number;
  uploadedChunks: number[];
  chunkSize: number;
  instantUpload: boolean;
}

interface FileInfo {
  id: number;
  url: string;
  thumbnailUrl: string | null;
  name: string;
  size: number;
  mimeType: string;
  width: number | null;
  height: number | null;
  duration: number | null;
}

export const fileApi = {
  async initUpload(data: {
    fileName: string;
    fileSize: number;
    mimeType: string;
    hash: string;
    totalChunks: number;
  }): Promise<InitUploadResult> {
    const response = await api.post('/files/init', data);
    return response.data.data;
  },

  async uploadChunk(fileId: number, chunkIndex: number, chunk: Blob, hash: string): Promise<{ chunkIndex: number; uploaded: boolean; progress: number }> {
    const formData = new FormData();
    formData.append('chunk', chunk);
    formData.append('chunkIndex', chunkIndex.toString());
    formData.append('hash', hash);

    const response = await api.post(`/files/${fileId}/chunk`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data.data;
  },

  async completeUpload(fileId: number): Promise<FileInfo> {
    const response = await api.post(`/files/${fileId}/complete`);
    return response.data.data;
  },

  async getUploadStatus(fileId: number): Promise<{
    fileId: number;
    status: string;
    totalChunks: number;
    uploadedChunks: number[];
    progress: number;
  }> {
    const response = await api.get(`/files/${fileId}/status`);
    return response.data.data;
  },

  async getFile(fileId: number): Promise<FileInfo> {
    const response = await api.get(`/files/${fileId}`);
    return response.data.data.file;
  },

  async deleteFile(fileId: number): Promise<void> {
    await api.delete(`/files/${fileId}`);
  },
};
