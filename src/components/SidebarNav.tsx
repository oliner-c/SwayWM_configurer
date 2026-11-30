import React from 'react';
import {
  Sliders,
  Palette,
  Monitor,
  Keyboard,
  PanelTop,
  ListChecks,
  GitBranch,
  Layers,
  PackageCheck,
  Terminal,
  Search,
  Bell,
  Lock,
  FolderOpen,
  Camera,
  Code2,
  ChevronDown,
  X,
} from 'lucide-react';
import { WorkspaceTab } from './TopBar';
import {
  AppConfigSectionId,
  DetectedConfigurableSection,
} from '../packages/packageAnalyzer';
import { AppLang, tr } from '../i18n/translations';

export type BuilderSection =
  | 'general'
  | 'appearance'
  | 'devices'
  | 'keybindings'
  | 'panel'
  | 'rules'
  | AppConfigSectionId;

interface SidebarNavProps {
  activeTab: WorkspaceTab;
  activeSection: BuilderSection;
  onSelectSection: (section: BuilderSection) => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  currentBranch: string;
  isDirty: boolean;
  totalAdded: number;
  totalRemoved: number;
  diagnosticErrors: number;
  analyzedPackageCount?: number;
  detectedSections?: DetectedConfigurableSection[];
  hideOnMobile?: boolean;
  lang?: AppLang;
}

const APP_SECTION_ICONS: Record<
  AppConfigSectionId,
  React.ComponentType<{ className?: string }>
> = {
  'app-alacritty': Terminal,
  'app-foot': Terminal,
  'app-kitty': Terminal,
  'app-wofi': Search,
  'app-fuzzel': Search,
  'app-mako': Bell,
  'app-swaync': Bell,
  'app-swaylock': Lock,
  'app-satty': Camera,
  'app-yazi': FolderOpen,
  'app-nvim': Code2,
  'app-gtk': FolderOpen,
};

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  activeSection,
  onSelectSection,
  onSelectTab,
  currentBranch,
  isDirty,
  totalAdded,
  totalRemoved,
  diagnosticErrors,
  analyzedPackageCount = 0,
  detectedSections = [],
  hideOnMobile = false,
  lang = 'ru',
}) => {
  const [mobileDrawerOpen, setMobileDrawerOpen] = React.useState(false);

  const builderSections: Array<{
    id: BuilderSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'general', label: tr(lang, 'Переменные и окна', 'Variables & Windows'), icon: Sliders },
    { id: 'appearance', label: tr(lang, 'Отступы и цвета', 'Gaps & Colors'), icon: Palette },
    { id: 'devices', label: tr(lang, 'Мониторы и ввод', 'Displays & Input'), icon: Monitor },
    { id: 'keybindings', label: tr(lang, 'Горячие клавиши', 'Keybindings'), icon: Keyboard },
    { id: 'panel', label: tr(lang, 'Waybar и Swaybar', 'Waybar & Swaybar'), icon: PanelTop },
    { id: 'rules', label: tr(lang, 'Правила и запуск', 'Rules & Autostart'), icon: ListChecks },
  ];

  const activeSectionMeta =
    builderSections.find((s) => s.id === activeSection) ??
    detectedSections.find((s) => s.id === activeSection);
  const ActiveSectionIcon =
    builderSections.find((s) => s.id === activeSection)?.icon ??
    (activeSection.startsWith('app-')
      ? APP_SECTION_ICONS[activeSection as AppConfigSectionId]
      : Sliders);

  return (
    <aside
      className={`${
        hideOnMobile ? 'hidden lg:flex' : 'flex'
      } w-full lg:w-[228px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-[#0E131E] flex-col justify-between`}
    >
      {/* Mobile Compact Section Picker + Horizontal Quick Pills (< lg) */}
      <div className="lg:hidden px-3 py-2 flex items-center gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          aria-expanded={mobileDrawerOpen}
          aria-label={tr(lang, 'Открыть список всех разделов', 'Open all sections menu')}
          className="inline-flex items-center gap-2 px-3 min-h-[40px] rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-sky-300 whitespace-nowrap shrink-0"
        >
          <ActiveSectionIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{activeSectionMeta?.label ?? tr(lang, 'Разделы', 'Sections')}</span>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1.5 overflow-x-auto pr-1">
          {builderSections.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeTab === 'builder' && activeSection === sec.id;
            return (
              <button
                key={`mob-pill-${sec.id}`}
                type="button"
                onClick={() => {
                  onSelectSection(sec.id);
                  onSelectTab('builder');
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-[40px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-sky-500/20 border border-sky-400/50 text-sky-300'
                    : 'bg-[#090D14] border border-slate-800 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{sec.label}</span>
              </button>
            );
          })}
          {detectedSections.map((appSec) => {
            const Icon = APP_SECTION_ICONS[appSec.id];
            const isActive = activeTab === 'builder' && activeSection === appSec.id;
            return (
              <button
                key={`mob-pill-${appSec.id}`}
                type="button"
                onClick={() => {
                  onSelectSection(appSec.id);
                  onSelectTab('builder');
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-[40px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-sky-500/20 border border-sky-400/50 text-sky-300'
                    : 'bg-[#090D14] border border-slate-800 text-slate-300'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    appSec.installed === true ? 'text-emerald-400' : 'text-sky-400/80'
                  }`}
                  aria-hidden="true"
                />
                <span>{appSec.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Sections Bottom Sheet Drawer */}
      {mobileDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr(lang, 'Выбор раздела и программы', 'Select section or application')}
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-black/65 backdrop-blur-sm"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0E131E] border-t border-slate-800 rounded-t-3xl max-h-[82vh] flex flex-col overflow-hidden pb-safe"
          >
            <div className="w-10 h-1.5 bg-slate-700 rounded-full mx-auto mt-3 mb-1 shrink-0" />
            <div className="px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                {tr(lang, 'Разделы и программы', 'Sections & Applications')}
              </h3>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label={tr(lang, 'Закрыть список разделов', 'Close sections menu')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto">
              <div>
                <p className="text-xs font-medium text-slate-400 mb-2">
                  {tr(lang, 'SwayWM и Waybar', 'SwayWM & Waybar')}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {builderSections.map((sec) => {
                    const Icon = sec.icon;
                    const isActive = activeTab === 'builder' && activeSection === sec.id;
                    return (
                      <button
                        key={`sheet-${sec.id}`}
                        type="button"
                        onClick={() => {
                          onSelectSection(sec.id);
                          onSelectTab('builder');
                          setMobileDrawerOpen(false);
                        }}
                        className={`flex items-center gap-2 px-3 min-h-[44px] rounded-xl border text-xs font-medium text-left transition-colors ${
                          isActive
                            ? 'bg-sky-500/15 border-sky-400/60 text-sky-300'
                            : 'bg-[#090D14] border-slate-800 text-slate-200'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{sec.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {detectedSections.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-2">
                    {tr(lang, 'Программы', 'Applications')} ({detectedSections.length})
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {detectedSections.map((appSec) => {
                      const Icon = APP_SECTION_ICONS[appSec.id];
                      const isActive = activeTab === 'builder' && activeSection === appSec.id;
                      const iconColor =
                        appSec.installed === true
                          ? 'text-emerald-400'
                          : appSec.installed === false
                          ? 'text-slate-500'
                          : 'text-sky-400/80';
                      return (
                        <button
                          key={`sheet-${appSec.id}`}
                          type="button"
                          onClick={() => {
                            onSelectSection(appSec.id);
                            onSelectTab('builder');
                            setMobileDrawerOpen(false);
                          }}
                          className={`flex items-center justify-between gap-2 px-3 min-h-[44px] rounded-xl border text-xs font-medium text-left transition-colors ${
                            isActive
                              ? 'bg-sky-500/15 border-sky-400/60 text-sky-300'
                              : 'bg-[#090D14] border-slate-800 text-slate-200'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} aria-hidden="true" />
                            <span className="truncate">{appSec.label}</span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 shrink-0">
                            {appSec.packageName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Desktop Left Sidebar (>= lg) */}
      <div className="hidden lg:block p-3 space-y-5 overflow-y-auto">
        <div>
          <p className="px-2.5 pb-1.5 text-xs font-medium text-slate-400">
            {tr(lang, 'Разделы', 'Sections')}
          </p>
          <div className="flex flex-col gap-1">
            {builderSections.map((sec) => {
              const Icon = sec.icon;
              const isActive = activeTab === 'builder' && activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    onSelectSection(sec.id);
                    onSelectTab('builder');
                  }}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 text-left ${
                    isActive
                      ? 'bg-slate-800 text-sky-300'
                      : 'text-slate-300 hover:bg-slate-800/50 hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{sec.label}</span>
                </button>
              );
            })}

            {detectedSections.length > 0 && (
              <>
                <div className="my-1.5 border-t border-slate-800/70" />
                <p className="px-2.5 pt-1 pb-0.5 text-[11px] font-medium text-slate-500">
                  {tr(lang, 'Программы', 'Applications')}
                </p>
                {detectedSections.map((appSec) => {
                  const Icon = APP_SECTION_ICONS[appSec.id];
                  const isActive = activeTab === 'builder' && activeSection === appSec.id;
                  const iconColor =
                    appSec.installed === true
                      ? 'text-emerald-400'
                      : appSec.installed === false
                      ? 'text-slate-500'
                      : 'text-sky-400/80';
                  return (
                    <button
                      key={appSec.id}
                      type="button"
                      title={appSec.configPath}
                      onClick={() => {
                        onSelectSection(appSec.id);
                        onSelectTab('builder');
                      }}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 text-left ${
                        isActive
                          ? 'bg-slate-800 text-sky-300'
                          : 'text-slate-300 hover:bg-slate-800/50 hover:text-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${iconColor}`} aria-hidden="true" />
                        <span className="truncate">{appSec.label}</span>
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {appSec.packageName}
                      </span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </div>

        <div className="hidden lg:block border-t border-slate-800/80 pt-4">
          <p className="px-2.5 pb-1.5 text-xs font-medium text-slate-400">
            {tr(lang, 'Версии и пресеты', 'Versions & Presets')}
          </p>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => onSelectTab('git')}
              className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                activeTab === 'git'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-300 hover:bg-slate-800/50 hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <GitBranch className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tr(lang, 'Git-история', 'Git History')}</span>
              </span>
              {isDirty && (
                <span className="font-mono text-[11px] text-amber-400 tabular-nums">
                  +{totalAdded}/-{totalRemoved}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('templates')}
              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                activeTab === 'templates'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-300 hover:bg-slate-800/50 hover:text-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{tr(lang, 'Готовые шаблоны', 'Templates')}</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('ecosystem')}
              className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                activeTab === 'ecosystem'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-300 hover:bg-slate-800/50 hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <PackageCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tr(lang, 'Пакеты и среда', 'Packages & Ecosystem')}</span>
              </span>
              {analyzedPackageCount > 0 && (
                <span className="font-mono text-[11px] text-sky-300 tabular-nums">
                  {analyzedPackageCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Git & Validation summary */}
      <div className="hidden lg:block p-3 border-t border-slate-800/80 bg-[#0B0F17]/60 space-y-1.5 text-xs">
        <div className="flex items-center justify-between text-slate-400">
          <span>{tr(lang, 'Ветка Git', 'Git Branch')}</span>
          <span className="font-mono text-slate-200 truncate max-w-[115px]">{currentBranch}</span>
        </div>
        <div className="flex items-center justify-between text-slate-400">
          <span>{tr(lang, 'Состояние', 'Status')}</span>
          {isDirty ? (
            <button
              type="button"
              onClick={() => onSelectTab('git')}
              className="text-amber-400 hover:text-amber-300 font-medium tabular-nums"
            >
              {tr(lang, 'Есть правки', 'Modified')}
            </button>
          ) : (
            <span className="text-emerald-400">{tr(lang, 'Сохранено', 'Clean')}</span>
          )}
        </div>
        <div className="flex items-center justify-between text-slate-400">
          <span>{tr(lang, 'Проверка синтаксиса', 'Syntax Check')}</span>
          <span
            className={`font-mono tabular-nums ${
              diagnosticErrors > 0 ? 'text-rose-400' : 'text-slate-300'
            }`}
          >
            {diagnosticErrors === 0
              ? tr(lang, '0 ошибок', '0 errors')
              : tr(lang, `${diagnosticErrors} ошиб.`, `${diagnosticErrors} err.`)}
          </span>
        </div>
      </div>
    </aside>
  );
};
