import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Notifications
  showNotification: (title: string, body: string) => {
    return ipcRenderer.invoke('show-notification', title, body);
  },

  // Badge count (macOS dock badge)
  setBadge: (count: number) => {
    return ipcRenderer.invoke('set-badge', count);
  },

  // Platform info
  platform: process.platform,
});

// Type definitions for the exposed API
declare global {
  interface Window {
    electronAPI: {
      showNotification: (title: string, body: string) => Promise<void>;
      setBadge: (count: number) => Promise<void>;
      platform: NodeJS.Platform;
    };
  }
}
