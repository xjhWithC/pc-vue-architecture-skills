import { ref } from 'vue';
import { defineStore } from 'pinia';

export type ThemeMode = 'light' | 'dark';
export type Density = 'compact' | 'default' | 'comfortable';

const THEME_KEY = 'pc_theme';
const DENSITY_KEY = 'pc_density';
const SIDEBAR_KEY = 'pc_sider_collapsed';

function readPref(key: string, fallback: string): string {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function savePref(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 忽略：偏好存不下不影响功能
  }
}

export const useAppStore = defineStore('app', () => {
  const theme = ref<ThemeMode>(readPref(THEME_KEY, 'light') === 'dark' ? 'dark' : 'light');
  const density = ref<Density>(readPref(DENSITY_KEY, 'default') as Density);
  const sidebarCollapsed = ref(readPref(SIDEBAR_KEY, '0') === '1');

  /** 主题同时落到 data-theme（我们自己的 token）与 html.dark（Element Plus 暗色变量） */
  function applyTheme(): void {
    const root = document.documentElement;
    root.dataset.theme = theme.value;
    root.classList.toggle('dark', theme.value === 'dark');
  }

  function applyDensity(): void {
    document.documentElement.dataset.density = density.value;
  }

  function toggleTheme(): void {
    theme.value = theme.value === 'dark' ? 'light' : 'dark';
    savePref(THEME_KEY, theme.value);
    applyTheme();
  }

  function setDensity(next: Density): void {
    density.value = next;
    savePref(DENSITY_KEY, next);
    applyDensity();
  }

  function toggleSidebar(): void {
    sidebarCollapsed.value = !sidebarCollapsed.value;
    savePref(SIDEBAR_KEY, sidebarCollapsed.value ? '1' : '0');
  }

  return { theme, density, sidebarCollapsed, applyTheme, applyDensity, toggleTheme, setDensity, toggleSidebar };
});
