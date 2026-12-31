import { useEffect, useRef, useState } from 'react';
import { readPreference, writePreference } from './workspace-preferences';

const preferenceKey = 'cf-inkwell:editor-layout:v1';
const defaults = { sidebar: 224, preview: 0.48 };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const dividerWidth = 8;
const minEditor = 320;
const minPreview = 320;

export function useEditorLayout(sidebar: boolean, preview: boolean, expanded: boolean, mobile: boolean) {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(window.innerWidth);
  const [sizes, setSizes] = useState(() => readPreference(preferenceKey, defaults, (value): value is typeof defaults => {
    if (!value || typeof value !== 'object') return false;
    const v = value as typeof defaults;
    return Number.isFinite(v.sidebar) && v.sidebar >= 184 && v.sidebar <= 360
      && Number.isFinite(v.preview) && v.preview >= 0.1 && v.preview <= 0.8;
  }));

  useEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) return;
    const measure = () => setWidth(workspace.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(workspace);
    return () => observer.disconnect();
  }, [mobile]);

  useEffect(() => { writePreference(preferenceKey, sizes); }, [sizes]);

  const previewVisible = preview && width >= 1024 && !expanded;
  const sidebarMax = Math.max(184, Math.min(360, width - minEditor - dividerWidth - (previewVisible ? minPreview + dividerWidth : 0)));
  const sidebarWidth = sidebar ? clamp(sizes.sidebar, 184, sidebarMax) : 0;
  const available = width - (sidebar ? sidebarWidth + dividerWidth : 0) - (previewVisible ? dividerWidth : 0);
  const previewMax = Math.max(minPreview, available - minEditor);
  const previewWidth = previewVisible ? clamp(width * sizes.preview, minPreview, previewMax) : 0;
  const editorWidth = available - previewWidth;

  return {
    workspaceRef, sidebarWidth, sidebarMax, previewWidth, previewVisible, editorWidth,
    editorMin: minEditor, editorMax: available - minPreview,
    setSidebar: (value: number) => setSizes(old => ({ ...old, sidebar: clamp(value, 184, sidebarMax) })),
    setEditor: (value: number) => setSizes(old => ({ ...old, preview: clamp((available - value) / width, 0.1, 0.8) })),
    resetSidebar: () => setSizes(old => ({ ...old, sidebar: defaults.sidebar })),
    resetEditor: () => setSizes(old => ({ ...old, preview: defaults.preview })),
  };
}
