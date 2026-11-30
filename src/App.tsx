import React, { useEffect, useMemo, useState } from 'react';
import {
  Code2,
  GitBranch,
  Layers,
  Monitor,
  MoreHorizontal,
  PackageCheck,
  Sliders,
  X,
} from 'lucide-react';
import { TopBar, WorkspaceTab } from './components/TopBar';
import { BuilderSection, SidebarNav } from './components/SidebarNav';
import { VisualConfigurator } from './components/VisualConfigurator';
import { CodeEditorPane } from './components/CodeEditorPane';
import { LivePreview } from './components/LivePreview';
import { GitPanel } from './components/GitPanel';
import { TemplatesView } from './components/TemplatesView';
import { ExportModal } from './components/ExportModal';
import { EcosystemPanel } from './components/EcosystemPanel';
import {
  analyzeInstalledPackages,
  applyPackagesToSwayModel,
  getAllConfigurableApps,
  PackageAnalysisResult,
  parsePackageList,
} from './packages/packageAnalyzer';
import {
  createDefaultEcosystemSettings,
  deriveSystemPalette,
  EcosystemSettings,
  generateUnifiedEcosystemFiles,
} from './ecosystem/ecosystemEngine';
import {
  buildSageSwayConfig,
  COLOR_THEME_PRESETS,
  CONFIG_TEMPLATES,
  ConfigTemplate,
} from './sway/presets';
import {
  parseSwayConfig,
  serializeSwayConfig,
  validateSwayConfig,
} from './sway/parser';
import { SwayConfigModel } from './sway/types';
import {
  createDefaultWaybarModel,
  WAYBAR_THEME_PRESETS,
} from './waybar/presets';
import {
  parseWaybarFiles,
  serializeWaybarCss,
  serializeWaybarJson,
  validateWaybarFiles,
} from './waybar/parser';
import { WaybarConfigModel } from './waybar/types';
import {
  ConfigBundle,
  ConfigFileId,
  GitRepoState,
  commitChanges,
  computeBundleDiff,
  createBranch,
  createInitialRepo,
  getHeadCommit,
  rollbackToCommit,
  switchBranch,
} from './git/gitEngine';

import { AppLang, tr } from './i18n/translations';

const STORAGE_KEY_REPO = 'swayforge_git_repo_v1';
const STORAGE_KEY_FILES = 'swayforge_working_files_v1';
const STORAGE_KEY_PACKAGES = 'swayforge_packages_v1';
const STORAGE_KEY_ECOSYSTEM = 'swayforge_ecosystem_v1';
const STORAGE_KEY_LANG = 'swayforge_lang_v1';

function createInitialBundle(): ConfigBundle {
  const defaultSway = CONFIG_TEMPLATES[0].config;
  const defaultWaybar = createDefaultWaybarModel();
  return {
    'sway/config': defaultSway,
    'waybar/config.jsonc': serializeWaybarJson(defaultWaybar),
    'waybar/style.css': serializeWaybarCss(defaultWaybar),
  };
}

function loadInitialState(): { files: ConfigBundle; repo: GitRepoState } {
  const fallbackFiles = createInitialBundle();
  try {
    const savedFilesRaw = localStorage.getItem(STORAGE_KEY_FILES);
    const savedRepoRaw = localStorage.getItem(STORAGE_KEY_REPO);
    if (savedFilesRaw && savedRepoRaw) {
      const files = JSON.parse(savedFilesRaw) as ConfigBundle;
      const repo = JSON.parse(savedRepoRaw) as GitRepoState;
      if (files['sway/config'] && repo.currentBranch && repo.commits) {
        return { files, repo };
      }
    }
  } catch {
    // Ignore corrupted localStorage and re-seed cleanly
  }
  return {
    files: fallbackFiles,
    repo: createInitialRepo(fallbackFiles),
  };
}

export default function App() {
  const [initial] = useState(() => loadInitialState());
  const [files, setFiles] = useState<ConfigBundle>(initial.files);
  const [repo, setRepo] = useState<GitRepoState>(initial.repo);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('builder');
  const [activeSection, setActiveSection] = useState<BuilderSection>('appearance');
  const [activeCodeFile, setActiveCodeFile] = useState<ConfigFileId>('sway/config');
  const [builderSplitCode, setBuilderSplitCode] = useState<boolean>(true);
  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [mobileShowPreview, setMobileShowPreview] = useState<boolean>(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState<boolean>(false);

  const [packageListRaw, setPackageListRaw] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_PACKAGES) ?? '';
    } catch {
      return '';
    }
  });
  const [ecosystem, setEcosystem] = useState<EcosystemSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ECOSYSTEM);
      if (saved) return { ...createDefaultEcosystemSettings(), ...JSON.parse(saved) };
    } catch {
      // Ignore malformed stored settings
    }
    return createDefaultEcosystemSettings();
  });

  const [lang, setLang] = useState<AppLang>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_LANG) === 'en' ? 'en' : 'ru';
    } catch {
      return 'ru';
    }
  });

  // Persist working files, Git repository, and language to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_FILES, JSON.stringify(files));
      localStorage.setItem(STORAGE_KEY_REPO, JSON.stringify(repo));
      localStorage.setItem(STORAGE_KEY_PACKAGES, packageListRaw);
      localStorage.setItem(STORAGE_KEY_ECOSYSTEM, JSON.stringify(ecosystem));
      localStorage.setItem(STORAGE_KEY_LANG, lang);
    } catch {
      // Ignore storage quota errors
    }
  }, [files, repo, packageListRaw, ecosystem, lang]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.title =
        lang === 'en'
          ? 'SwayForge — SwayWM & Waybar Configurator'
          : 'SwayForge — Редактор конфигурации SwayWM';
    }
  }, [lang]);

  // Parsed models for visual configurator & live desktop preview
  const swayModel = useMemo(() => parseSwayConfig(files['sway/config']), [files]);
  const waybarModel = useMemo(
    () => parseWaybarFiles(files['waybar/config.jsonc'], files['waybar/style.css']),
    [files]
  );

  // Live diagnostics
  const swayDiagnostics = useMemo(
    () => validateSwayConfig(files['sway/config']),
    [files]
  );
  const waybarDiagnostics = useMemo(
    () => validateWaybarFiles(files['waybar/config.jsonc'], files['waybar/style.css']),
    [files]
  );
  const totalErrorCount =
    swayDiagnostics.filter((d) => d.severity === 'error').length +
    waybarDiagnostics.filter((d) => d.severity === 'error').length;

  // Package analyzer & Unified system ecosystem generation
  const packageAnalysis = useMemo(
    () => analyzeInstalledPackages(parsePackageList(packageListRaw)),
    [packageListRaw]
  );
  const configurableAppSections = useMemo(
    () => getAllConfigurableApps(packageAnalysis),
    [packageAnalysis]
  );
  const systemPalette = useMemo(
    () => deriveSystemPalette(swayModel, waybarModel, ecosystem.colorMode),
    [swayModel, waybarModel, ecosystem.colorMode]
  );
  const ecosystemFiles = useMemo(
    () => generateUnifiedEcosystemFiles(swayModel, waybarModel, ecosystem),
    [swayModel, waybarModel, ecosystem]
  );

  // Git diff vs HEAD
  const headCommit = useMemo(() => getHeadCommit(repo), [repo]);
  const workingDiff = useMemo(() => {
    const baseFiles = headCommit?.files ?? files;
    return computeBundleDiff(baseFiles, files);
  }, [headCommit, files]);

  // Bidirectional updaters
  const handleUpdateSwayModel = (updater: (prev: SwayConfigModel) => SwayConfigModel) => {
    const nextModel = updater(swayModel);
    const nextConfig = serializeSwayConfig(nextModel);
    setFiles((prev) => ({ ...prev, 'sway/config': nextConfig }));
  };

  const handleUpdateWaybarModel = (updater: (prev: WaybarConfigModel) => WaybarConfigModel) => {
    const nextModel = updater(waybarModel);
    setFiles((prev) => ({
      ...prev,
      'waybar/config.jsonc': serializeWaybarJson(nextModel),
      'waybar/style.css': serializeWaybarCss(nextModel),
    }));
  };

  const handleChangeRawFile = (fileId: ConfigFileId, content: string) => {
    setFiles((prev) => ({ ...prev, [fileId]: content }));
  };

  const handleApplySyncedTheme = (themeId: string) => {
    const swayPreset = COLOR_THEME_PRESETS.find((t) => t.id === themeId);
    const waybarPreset = WAYBAR_THEME_PRESETS[themeId];
    if (!swayPreset) return;

    const nextSway: SwayConfigModel = {
      ...swayModel,
      colors: structuredClone(swayPreset.colors),
      bar: {
        ...swayModel.bar,
        colors: structuredClone(swayPreset.barColors),
      },
      outputs: swayModel.outputs.some((o) => o.name === '*')
        ? swayModel.outputs.map((o) =>
            o.name === '*' ? { ...o, background: swayPreset.wallpaper } : o
          )
        : [
            {
              id: 'out-bg',
              name: '*',
              resolution: '',
              refreshRate: '',
              position: '',
              scale: 1,
              background: swayPreset.wallpaper,
            },
            ...swayModel.outputs,
          ],
    };

    const nextWaybar: WaybarConfigModel = waybarPreset
      ? {
          ...waybarModel,
          height: waybarPreset.height,
          marginTop: waybarPreset.marginTop,
          marginLeft: waybarPreset.marginLeft,
          marginRight: waybarPreset.marginRight,
          spacing: waybarPreset.spacing,
          ...(waybarPreset.modulesLeft ? { modulesLeft: [...waybarPreset.modulesLeft] } : {}),
          ...(waybarPreset.modulesCenter ? { modulesCenter: [...waybarPreset.modulesCenter] } : {}),
          ...(waybarPreset.modulesRight ? { modulesRight: [...waybarPreset.modulesRight] } : {}),
          ...(waybarPreset.clockFormat ? { clockFormat: waybarPreset.clockFormat } : {}),
          ...(waybarPreset.memoryFormat ? { memoryFormat: waybarPreset.memoryFormat } : {}),
          ...(waybarPreset.networkFormatWifi
            ? { networkFormatWifi: waybarPreset.networkFormatWifi }
            : {}),
          ...(waybarPreset.pulseaudioFormat
            ? { pulseaudioFormat: waybarPreset.pulseaudioFormat }
            : {}),
          ...(waybarPreset.batteryFormat ? { batteryFormat: waybarPreset.batteryFormat } : {}),
          style: { ...waybarPreset.style },
        }
      : waybarModel;

    setFiles({
      'sway/config': serializeSwayConfig(nextSway),
      'waybar/config.jsonc': serializeWaybarJson(nextWaybar),
      'waybar/style.css': serializeWaybarCss(nextWaybar),
    });
  };

  const handleApplyTemplate = (tpl: ConfigTemplate) => {
    const isAutoSage = tpl.id === 'sage-auto';
    const prefersDark =
      isAutoSage &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    const effectiveThemeId = isAutoSage
      ? prefersDark
        ? 'sage-dark'
        : 'sage-light'
      : tpl.themeId;
    const swayConfig = isAutoSage ? buildSageSwayConfig('auto', prefersDark) : tpl.config;

    const waybarPreset = WAYBAR_THEME_PRESETS[effectiveThemeId];
    const nextWaybar = createDefaultWaybarModel();
    if (waybarPreset) {
      nextWaybar.height = waybarPreset.height;
      nextWaybar.marginTop = waybarPreset.marginTop;
      nextWaybar.marginLeft = waybarPreset.marginLeft;
      nextWaybar.marginRight = waybarPreset.marginRight;
      nextWaybar.spacing = waybarPreset.spacing;
      if (waybarPreset.modulesLeft) nextWaybar.modulesLeft = [...waybarPreset.modulesLeft];
      if (waybarPreset.modulesCenter) nextWaybar.modulesCenter = [...waybarPreset.modulesCenter];
      if (waybarPreset.modulesRight) nextWaybar.modulesRight = [...waybarPreset.modulesRight];
      if (waybarPreset.clockFormat) nextWaybar.clockFormat = waybarPreset.clockFormat;
      if (waybarPreset.memoryFormat) nextWaybar.memoryFormat = waybarPreset.memoryFormat;
      if (waybarPreset.networkFormatWifi) {
        nextWaybar.networkFormatWifi = waybarPreset.networkFormatWifi;
      }
      if (waybarPreset.pulseaudioFormat) {
        nextWaybar.pulseaudioFormat = waybarPreset.pulseaudioFormat;
      }
      if (waybarPreset.batteryFormat) nextWaybar.batteryFormat = waybarPreset.batteryFormat;
      nextWaybar.style = { ...waybarPreset.style };
      if (tpl.id === 'catppuccin-rice') {
        nextWaybar.position = 'bottom';
        nextWaybar.marginBottom = 6;
        nextWaybar.marginTop = 0;
      }
    }

    setFiles({
      'sway/config': swayConfig,
      'waybar/config.jsonc': serializeWaybarJson(nextWaybar),
      'waybar/style.css': serializeWaybarCss(nextWaybar),
    });

    const parsedNext = parseSwayConfig(swayConfig);
    setEcosystem((prev) => ({
      ...prev,
      terminalApp: parsedNext.variables.term.includes('foot')
        ? 'foot'
        : parsedNext.variables.term.includes('kitty')
        ? 'kitty'
        : 'alacritty',
      launcherApp: parsedNext.variables.menu.includes('fuzzel') ? 'fuzzel' : 'wofi',
      uiCornerRadius: Math.min(20, Math.max(4, nextWaybar.style.borderRadius)),
      colorMode: tpl.id === 'sage-light' ? 'light' : tpl.id === 'sage-dark' ? 'dark' : 'auto',
    }));

    setActiveTab('builder');
  };

  const handleSyncSwayWithPackages = (analysis: PackageAnalysisResult) => {
    const nextModel = applyPackagesToSwayModel(swayModel, analysis);
    setFiles((prev) => ({ ...prev, 'sway/config': serializeSwayConfig(nextModel) }));
    setEcosystem((prev) => ({
      ...prev,
      terminalApp:
        analysis.recommendedTerm === 'foot'
          ? 'foot'
          : analysis.recommendedTerm === 'kitty'
          ? 'kitty'
          : 'alacritty',
      launcherApp: analysis.recommendedMenu.includes('fuzzel') ? 'fuzzel' : 'wofi',
      notifyApp: analysis.detected.notifications.includes('swaync') ? 'swaync' : prev.notifyApp,
    }));
  };

  // Git Actions
  const handleCommit = (message: string) => {
    const result = commitChanges(repo, files, message);
    setRepo(result.repo);
  };

  const handleRollback = (commitHash: string) => {
    const result = rollbackToCommit(repo, commitHash, 'revert-commit');
    setRepo(result.repo);
    setFiles(result.restoredFiles);
  };

  const handleCreateBranch = (branchName: string) => {
    const nextRepo = createBranch(repo, branchName);
    setRepo(nextRepo);
  };

  const handleSwitchBranch = (branchName: string) => {
    const result = switchBranch(repo, branchName);
    setRepo(result.repo);
    setFiles(result.files);
  };

  const handleSelectWorkspaceTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setMobileShowPreview(false);
    setMobileMoreOpen(false);
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#0B0F17] text-slate-100 overflow-x-hidden lg:overflow-hidden">
      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectWorkspaceTab}
        onOpenExport={() => setExportOpen(true)}
        lang={lang}
        onChangeLang={setLang}
      />

      {/* Tablet (< lg & >= md) Workspace/Preview Switcher */}
      <div className="hidden md:flex lg:hidden items-center justify-between px-4 py-2 border-b border-slate-800/80 bg-[#0E131E] shrink-0">
        <span className="text-xs text-slate-400">
          {mobileShowPreview
            ? tr(lang, 'Предпросмотр рабочего стола', 'Live Desktop Preview')
            : tr(lang, 'Рабочая область', 'Workspace')}
        </span>
        <button
          type="button"
          onClick={() => setMobileShowPreview((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-[#090D14] text-sky-300"
        >
          <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {mobileShowPreview
              ? tr(lang, 'Вернуться к настройкам', 'Back to Editor')
              : tr(lang, 'Открыть предпросмотр', 'Open Live Preview')}
          </span>
        </button>
      </div>

      {/* Main 3-Pane Studio Workspace */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 pb-16 md:pb-0">
        <SidebarNav
          activeTab={activeTab}
          activeSection={activeSection}
          onSelectSection={(sec) => {
            setActiveSection(sec);
            setMobileShowPreview(false);
            if (sec === 'panel') {
              setActiveCodeFile('waybar/config.jsonc');
            } else {
              setActiveCodeFile('sway/config');
            }
          }}
          onSelectTab={handleSelectWorkspaceTab}
          currentBranch={repo.currentBranch}
          isDirty={workingDiff.isDirty}
          totalAdded={workingDiff.totalAdded}
          totalRemoved={workingDiff.totalRemoved}
          diagnosticErrors={totalErrorCount}
          analyzedPackageCount={packageAnalysis.totalPackages}
          detectedSections={configurableAppSections}
          hideOnMobile={activeTab !== 'builder' || mobileShowPreview}
          lang={lang}
        />

        {/* Center Workspace Pane */}
        <div
          className={`${
            mobileShowPreview ? 'hidden lg:flex' : 'flex'
          } flex-1 min-w-0 min-h-0 border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-[#0E131E] flex-col`}
        >
          {activeTab === 'builder' && (
            <>
              <div className="hidden md:flex px-4 py-2 border-b border-slate-800/80 bg-[#0B0F17] items-center justify-between gap-2 shrink-0">
                <span className="text-xs text-slate-400">
                  {tr(
                    lang,
                    'Режим редактирования: визуальная форма + код',
                    'Edit mode: visual form + code'
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setBuilderSplitCode((v) => !v)}
                  className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-700 text-slate-300 hover:text-slate-100 hover:bg-slate-800 transition-colors"
                >
                  {builderSplitCode
                    ? tr(lang, 'Скрыть нижний код', 'Hide bottom code')
                    : tr(lang, 'Показать код и автодополнение', 'Show code & autocomplete')}
                </button>
              </div>
              <div className="flex-1 min-h-0 flex flex-col">
                <div
                  className={
                    builderSplitCode
                      ? 'flex-1 md:flex-none md:h-[54%] min-h-[260px] md:border-b md:border-slate-800/80'
                      : 'flex-1 min-h-0'
                  }
                >
                  <VisualConfigurator
                    section={activeSection}
                    sway={swayModel}
                    waybar={waybarModel}
                    ecosystem={ecosystem}
                    palette={systemPalette}
                    packageAnalysis={packageAnalysis}
                    onUpdateSway={handleUpdateSwayModel}
                    onUpdateWaybar={handleUpdateWaybarModel}
                    onUpdateEcosystem={setEcosystem}
                    onApplySyncedTheme={handleApplySyncedTheme}
                    lang={lang}
                  />
                </div>
                {builderSplitCode && (
                  <div className="hidden md:block h-[46%] min-h-[240px]">
                    <CodeEditorPane
                      activeFile={activeCodeFile}
                      onSelectFile={setActiveCodeFile}
                      files={files}
                      onChangeFile={handleChangeRawFile}
                      swayDiagnostics={swayDiagnostics}
                      waybarDiagnostics={waybarDiagnostics}
                      lang={lang}
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'code' && (
            <CodeEditorPane
              activeFile={activeCodeFile}
              onSelectFile={setActiveCodeFile}
              files={files}
              onChangeFile={handleChangeRawFile}
              swayDiagnostics={swayDiagnostics}
              waybarDiagnostics={waybarDiagnostics}
              lang={lang}
            />
          )}

          {activeTab === 'git' && (
            <GitPanel
              repo={repo}
              workingFiles={files}
              workingDiff={workingDiff}
              waybar={waybarModel}
              onCommit={handleCommit}
              onRollback={handleRollback}
              onCreateBranch={handleCreateBranch}
              onSwitchBranch={handleSwitchBranch}
              lang={lang}
            />
          )}

          {activeTab === 'ecosystem' && (
            <EcosystemPanel
              packageListRaw={packageListRaw}
              onChangePackageListRaw={setPackageListRaw}
              analysis={packageAnalysis}
              ecosystem={ecosystem}
              onUpdateEcosystem={setEcosystem}
              palette={systemPalette}
              generatedFiles={ecosystemFiles}
              onSyncSwayWithPackages={handleSyncSwayWithPackages}
              onOpenExport={() => setExportOpen(true)}
              lang={lang}
            />
          )}

          {activeTab === 'templates' && (
            <TemplatesView
              onApplyTemplate={handleApplyTemplate}
              onImportSwayConfig={(raw) => {
                setFiles((prev) => ({ ...prev, 'sway/config': raw }));
                handleSelectWorkspaceTab('builder');
              }}
              currentSwayConfig={files['sway/config']}
              lang={lang}
            />
          )}
        </div>

        {/* Right Real-Time Live Preview Pane */}
        <div
          className={`${
            mobileShowPreview ? 'flex' : 'hidden lg:flex'
          } w-full lg:w-[480px] xl:w-[540px] shrink-0 min-h-[420px] lg:min-h-0 flex-col`}
        >
          <LivePreview
            sway={swayModel}
            waybar={waybarModel}
            ecosystem={ecosystem}
            palette={systemPalette}
            detected={packageAnalysis.detected}
            lang={lang}
          />
        </div>
      </main>

      {/* Smartphone Fixed Bottom Thumb Navigation (< md) */}
      <nav
        aria-label={tr(lang, 'Мобильная навигация', 'Mobile navigation')}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 pb-safe bg-[#0B0F17]/95 backdrop-blur-md border-t border-slate-800/90 grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => handleSelectWorkspaceTab('builder')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors ${
            !mobileShowPreview && activeTab === 'builder'
              ? 'text-sky-400'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="w-[18px] h-[18px]" aria-hidden="true" />
          <span className="text-[10px] font-medium tracking-tight">
            {tr(lang, 'Сборка', 'Builder')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectWorkspaceTab('code')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors ${
            !mobileShowPreview && activeTab === 'code'
              ? 'text-sky-400'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Code2 className="w-[18px] h-[18px]" aria-hidden="true" />
          <span className="text-[10px] font-medium tracking-tight">
            {tr(lang, 'Код', 'Code')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileShowPreview(true);
            setMobileMoreOpen(false);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors ${
            mobileShowPreview ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Monitor className="w-[18px] h-[18px]" aria-hidden="true" />
          <span className="text-[10px] font-medium tracking-tight">
            {tr(lang, 'Превью', 'Preview')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectWorkspaceTab('ecosystem')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors ${
            !mobileShowPreview && activeTab === 'ecosystem'
              ? 'text-sky-400'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <PackageCheck className="w-[18px] h-[18px]" aria-hidden="true" />
          <span className="text-[10px] font-medium tracking-tight">
            {tr(lang, 'Пакеты', 'Packages')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          aria-expanded={mobileMoreOpen}
          className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors ${
            mobileMoreOpen || (!mobileShowPreview && (activeTab === 'git' || activeTab === 'templates'))
              ? 'text-sky-400'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <MoreHorizontal className="w-[18px] h-[18px]" aria-hidden="true" />
          <span className="text-[10px] font-medium tracking-tight">
            {tr(lang, 'Ещё', 'More')}
          </span>
        </button>
      </nav>

      {/* Smartphone "More" Action Sheet (Git & Templates + Status) */}
      {mobileMoreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr(lang, 'Дополнительные разделы', 'Additional views')}
          className="fixed inset-0 z-50 md:hidden flex flex-col justify-end bg-black/65 backdrop-blur-sm"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0E131E] border-t border-slate-800 rounded-t-3xl p-4 pb-6 space-y-3 pb-safe"
          >
            <div className="w-10 h-1.5 bg-slate-700 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                {tr(lang, 'Версии, шаблоны и состояние', 'Versions, Templates & Status')}
              </h3>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label={tr(lang, 'Закрыть меню', 'Close menu')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleSelectWorkspaceTab('git')}
                className={`flex items-center justify-between px-4 min-h-[48px] rounded-xl border text-sm font-medium transition-colors ${
                  activeTab === 'git' && !mobileShowPreview
                    ? 'bg-sky-500/15 border-sky-400/60 text-sky-300'
                    : 'bg-[#090D14] border-slate-800 text-slate-200'
                }`}
              >
                <span className="flex items-center gap-3">
                  <GitBranch className="w-4 h-4 text-sky-400" aria-hidden="true" />
                  <span>{tr(lang, 'Git-история и ветки', 'Git History & Branches')}</span>
                </span>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {workingDiff.isDirty
                    ? `+${workingDiff.totalAdded}/-${workingDiff.totalRemoved}`
                    : repo.currentBranch}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectWorkspaceTab('templates')}
                className={`flex items-center justify-between px-4 min-h-[48px] rounded-xl border text-sm font-medium transition-colors ${
                  activeTab === 'templates' && !mobileShowPreview
                    ? 'bg-sky-500/15 border-sky-400/60 text-sky-300'
                    : 'bg-[#090D14] border-slate-800 text-slate-200'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Layers className="w-4 h-4 text-sky-400" aria-hidden="true" />
                  <span>{tr(lang, 'Готовые шаблоны и импорт', 'Templates & Import')}</span>
                </span>
                <span className="text-xs text-slate-400">Nordic · Sage</span>
              </button>
            </div>

            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
              <span>
                {tr(lang, 'Ветка:', 'Branch:')}{' '}
                <strong className="font-mono text-slate-200">{repo.currentBranch}</strong>
              </span>
              <span
                className={`font-mono tabular-nums ${
                  totalErrorCount > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {totalErrorCount === 0
                  ? tr(lang, '0 ошибок синтаксиса', '0 syntax errors')
                  : tr(lang, `${totalErrorCount} ошибок`, `${totalErrorCount} errors`)}
              </span>
            </div>
          </div>
        </div>
      )}

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        files={files}
        repo={repo}
        ecosystemFiles={ecosystemFiles}
        palette={systemPalette}
        ecosystem={ecosystem}
        lang={lang}
      />
    </div>
  );
}
