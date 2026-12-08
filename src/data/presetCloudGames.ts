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
 * 常见二游与热门官方网页云游戏内置目录（默认不显示在主界面，搜索后可一键添加）
 */
export const PRESET_CLOUD_GAMES: PresetCloudGame[] = [
  {
    id: 'endfield-cloud',
    name: '云·终末地',
    url: 'https://endfield.hypergryph.com/cloud',
    icon: 'https://endfield.hypergryph.com/favicon.ico',
    publisher: '鹰角网络',
    keywords: ['终末地', '明日方舟', 'endfield', '鹰角', '二游'],
  },
  {
    id: 'genshin-cloud',
    name: '云·原神',
    url: 'https://ys.mihoyo.com/cloud/',
    icon: 'https://ys.mihoyo.com/favicon.ico',
    publisher: '米哈游',
    keywords: ['原神', 'genshin', 'ys', '米哈游', 'mihoyo', '二游'],
  },
  {
    id: 'starrail-cloud',
    name: '云·星穹铁道',
    url: 'https://sr.mihoyo.com/cloud/',
    icon: 'https://sr.mihoyo.com/favicon.ico',
    publisher: '米哈游',
    keywords: ['星穹铁道', '崩铁', '星铁', 'starrail', 'hsr', '米哈游', 'mihoyo', '二游'],
  },
  {
    id: 'zzz-cloud',
    name: '云·绝区零',
    url: 'https://zzz.mihoyo.com/cloud/',
    icon: 'https://zzz.mihoyo.com/favicon.ico',
    publisher: '米哈游',
    keywords: ['绝区零', 'zzz', '米哈游', 'mihoyo', '二游'],
  },
  {
    id: 'bh3-cloud',
    name: '云·崩坏3',
    url: 'https://bh3.mihoyo.com/cloud/',
    icon: 'https://bh3.mihoyo.com/favicon.ico',
    publisher: '米哈游',
    keywords: ['崩坏3', '崩坏', 'bh3', 'honkai', '米哈游', '二游'],
  },
  {
    id: 'wutheringwaves-cloud',
    name: '云·鸣潮',
    url: 'https://mc.kurogames.com/cloud/',
    icon: 'https://mc.kurogames.com/favicon.ico',
    publisher: '库洛游戏',
    keywords: ['鸣潮', 'mc', 'wuwa', '库洛', 'kuro', '二游'],
  },
  {
    id: 'infinitynikki-cloud',
    name: '云·无限暖暖',
    url: 'https://infinitynikki.nuanpaper.com/cloud',
    icon: 'https://infinitynikki.nuanpaper.com/favicon.ico',
    publisher: '叠纸游戏',
    keywords: ['无限暖暖', '暖暖', 'nikki', '叠纸', '二游'],
  },
  {
    id: 'deepspace-cloud',
    name: '云·恋与深空',
    url: 'https://deepspace.papegames.com/cloud',
    icon: 'https://deepspace.papegames.com/favicon.ico',
    publisher: '叠纸游戏',
    keywords: ['恋与深空', '深空', 'deepspace', '叠纸', '乙游', '二游'],
  },
  {
    id: 'reverse1999-cloud',
    name: '云·重返未来：1999',
    url: 'https://re.bluepoch.com/cloud/',
    icon: 'https://re.bluepoch.com/favicon.ico',
    publisher: '深蓝互动',
    keywords: ['重返未来', '1999', '深蓝', 'bluepoch', '二游'],
  },
  {
    id: 'snowbreak-cloud',
    name: '云·尘白禁区',
    url: 'https://www.cbjq.com/cloud/',
    icon: 'https://www.cbjq.com/favicon.ico',
    publisher: '西山居',
    keywords: ['尘白禁区', '尘白', 'cbjq', 'snowbreak', '二游'],
  },
  {
    id: 'arknights-cloud',
    name: '云·明日方舟',
    url: 'https://ak.hypergryph.com/cloud',
    icon: 'https://ak.hypergryph.com/favicon.ico',
    publisher: '鹰角网络',
    keywords: ['明日方舟', '方舟', 'arknights', 'ak', '鹰角', '二游'],
  },
  {
    id: 'tencent-start',
    name: 'START 云游戏',
    url: 'https://start.qq.com/',
    icon: 'https://start.qq.com/favicon.ico',
    publisher: '腾讯',
    keywords: ['start', '腾讯', '云游戏', '平台'],
  },
  {
    id: 'netease-cg',
    name: '网易云游戏',
    url: 'https://cg.163.com/',
    icon: 'https://cg.163.com/favicon.ico',
    publisher: '网易',
    keywords: ['网易', '163', '云游戏', '平台'],
  },
  {
    id: 'migufun',
    name: '咪咕快游',
    url: 'https://www.migufun.com/',
    icon: 'https://www.migufun.com/favicon.ico',
    publisher: '咪咕',
    keywords: ['咪咕', '快游', '云游戏', '平台'],
  },
];
