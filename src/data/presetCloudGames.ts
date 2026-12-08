import presetData from './presetCloudGames.json';

export interface PresetCloudGame {
  id: string;
  name: string;
  url: string;
  icon: string;
  publisher: string;
  keywords: string[];
}

export const REPO_URL = 'https://github.com/Zylvia-lin/CloudGameHub';
export const ISSUES_URL = 'https://github.com/Zylvia-lin/CloudGameHub/issues';

/**
 * 常见二游与热门官方网页云游戏内置目录（数据维护在 presetCloudGames.json）
 */
export const PRESET_CLOUD_GAMES: PresetCloudGame[] = presetData;
