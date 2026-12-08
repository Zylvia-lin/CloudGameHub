/// <reference types="vite/client" />
import type { CloudGameHubAPI } from '../shared/types';

declare global {
  interface Window {
    cloudGameHub: CloudGameHubAPI;
  }
}
