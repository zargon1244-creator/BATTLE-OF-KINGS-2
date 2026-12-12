import React, { useMemo, useRef, useState } from 'react';
import { Download, FileCode, FolderOpen, Gamepad2, Maximize2, RotateCw } from 'lucide-react';
import { buildZipBlob } from './zipBuilder';

const bokModules = import.meta.glob(
  [
    '/BATTLE_OF_KINGS/**/*',
    '/BATTLE_OF_KINGS/**/.gitkeep',
    '!/BATTLE_OF_KINGS/**/*.wav',
    '!/BATTLE_OF_KINGS/**/*.mp3',
    '!/BATTLE_OF_KINGS/**/*.ogg',
  ],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
) as Record<string, string>;

export default function App() {
  const [activeTab, setActiveTab] = useState<'play' | 'files'>('play');
  const [iframeKey, setIframeKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const projectFiles = useMemo(() => {
    return Object.entries(bokModules)
      .map(([fullPath, content]) => ({
        path: fullPath.replace(/^\//, ''),
        content,
      }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }, []);

  const [selectedPath, setSelectedPath] = useState<string>(
    () => projectFiles.find((f) => f.path.endsWith('index.html'))?.path ?? projectFiles[0]?.path ?? '',
  );

  const selectedFile = useMemo(
    () => projectFiles.find((f) => f.path === selectedPath) ?? projectFiles[0],
    [projectFiles, selectedPath],
  );

  const handleDownloadZip = () => {
    const blob = buildZipBlob(projectFiles);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'BATTLE_OF_KINGS.zip';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleToggleFullscreen = () => {
    const el = iframeRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  return (
    <div className="min-h-screen h-screen flex flex-col bg-[#070b18] text-slate-100">
      <header className="h-14 shrink-0 border-b border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 bg-[#0b1124]">
        <div className="flex items-center gap-3 min-w-0">
          <FolderOpen className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
          <span className="font-display font-bold tracking-wide text-sm sm:text-base text-white whitespace-nowrap shrink-0">
            BATTLE OF KINGS
          </span>
        </div>

        <div
          className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg shrink-0"
          role="tablist"
          aria-label="Project view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'play'}
            onClick={() => setActiveTab('play')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'play'
                ? 'bg-cyan-400 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Play Game</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'files'}
            onClick={() => setActiveTab('files')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'files'
                ? 'bg-cyan-400 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Project Files ({projectFiles.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeTab === 'play' && (
            <>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 rounded-lg hover:border-cyan-400 transition-colors whitespace-nowrap shrink-0"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Fullscreen</span>
              </button>
              <button
                type="button"
                onClick={() => setIframeKey((k) => k + 1)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 rounded-lg hover:border-cyan-400 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Reload</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleDownloadZip}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 rounded-lg hover:bg-emerald-300 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download ZIP</span>
          </button>
        </div>
      </header>

      <main className="flex-1 min-h-0 flex">
        {activeTab === 'play' ? (
          <iframe
            ref={iframeRef}
            key={iframeKey}
            title="BATTLE OF KINGS Game"
            src="/BATTLE_OF_KINGS/index.html"
            allow="fullscreen"
            allowFullScreen
            className="w-full h-full border-0 bg-[#070b18]"
          />
        ) : (
          <div className="flex-1 min-h-0 flex flex-col md:flex-row">
            <aside className="w-full md:w-72 shrink-0 border-b md:border-b-0 md:border-r border-slate-800 bg-[#0a1020] overflow-y-auto p-2 space-y-0.5 max-h-56 md:max-h-none">
              {projectFiles.map((file) => {
                const isSelected = file.path === selectedFile?.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-md font-mono text-xs truncate transition-colors ${
                      isSelected
                        ? 'bg-cyan-400/15 text-cyan-300 border border-cyan-500/30'
                        : 'text-slate-300 hover:bg-slate-800/70 border border-transparent'
                    }`}
                  >
                    {file.path}
                  </button>
                );
              })}
            </aside>

            <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#070b18]">
              <div className="h-10 shrink-0 px-4 border-b border-slate-800 bg-[#0b1124] flex items-center justify-between text-xs text-slate-400">
                <span className="font-mono text-slate-200 truncate">{selectedFile?.path}</span>
                <span className="tabular-nums whitespace-nowrap shrink-0">
                  {selectedFile ? selectedFile.content.split('\n').length : 0} lines
                </span>
              </div>
              <pre className="flex-1 overflow-auto p-4 font-mono text-xs leading-6 text-slate-200">
                {selectedFile?.content ?? ''}
              </pre>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
