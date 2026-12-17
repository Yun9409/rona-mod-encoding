import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FolderSearch,
  Gamepad2,
  Globe,
  Languages,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type {
  RonaGameEntry,
  RonaLocaleCharset,
  RonaLocaleConfig,
  RonaLocaleProfile,
} from './rona-sdk';

const CHARSET_OPTIONS: Array<{ value: RonaLocaleCharset; label: string; decoder: string }> = [
  { value: 'MS932', label: 'Shift-JIS / CP932 (일본어 Windows)', decoder: 'shift_jis' },
  { value: 'EUC-KR', label: 'CP949 / EUC-KR (한국어 Windows)', decoder: 'euc-kr' },
  { value: 'GBK', label: 'GBK / CP936 (중국어 간체)', decoder: 'gbk' },
  { value: 'Big5', label: 'Big5 / CP950 (중국어 번체)', decoder: 'big5' },
  { value: 'UTF-8', label: 'UTF-8 (변환 없음)', decoder: 'utf-8' },
];

const FALLBACK_CONFIG: RonaLocaleConfig = {
  enabled: true,
  defaultProfileId: 'jp-cp932',
  gameOverrides: {},
  profiles: [
    {
      id: 'jp-cp932',
      name: '일본어 (Windows CP932 · JST)',
      description: 'ja-JP · Shift-JIS · Asia/Tokyo',
      locale: 'ja-JP',
      timezone: 'Asia/Tokyo',
      tzOffsetMinutes: -540,
      charset: 'MS932',
      fontFallback: 'jp',
      spoofNavigator: true,
      spoofTimezone: true,
      transcodeFiles: true,
      builtin: true,
    },
    {
      id: 'kr-cp949',
      name: '한국어 (CP949/EUC-KR · KST)',
      description: 'ko-KR · EUC-KR · Asia/Seoul',
      locale: 'ko-KR',
      timezone: 'Asia/Seoul',
      tzOffsetMinutes: -540,
      charset: 'EUC-KR',
      fontFallback: 'kr',
      spoofNavigator: true,
      spoofTimezone: false,
      transcodeFiles: true,
      builtin: true,
    },
    {
      id: 'cn-gbk',
      name: '중국어 간체 (GBK · CST)',
      description: 'zh-CN · GBK · Asia/Shanghai',
      locale: 'zh-CN',
      timezone: 'Asia/Shanghai',
      tzOffsetMinutes: -480,
      charset: 'GBK',
      fontFallback: 'sc',
      spoofNavigator: true,
      spoofTimezone: true,
      transcodeFiles: true,
      builtin: true,
    },
    {
      id: 'tw-big5',
      name: '중국어 번체 (Big5 · Taipei)',
      description: 'zh-TW · Big5 · Asia/Taipei',
      locale: 'zh-TW',
      timezone: 'Asia/Taipei',
      tzOffsetMinutes: -480,
      charset: 'Big5',
      fontFallback: 'tc',
      spoofNavigator: true,
      spoofTimezone: true,
      transcodeFiles: true,
      builtin: true,
    },
  ],
};

function decodeMojibakeLocal(raw: string, charset: RonaLocaleCharset): string {
  if (!raw || charset === 'UTF-8') return raw;
  const opt = CHARSET_OPTIONS.find((c) => c.value === charset);
  if (!opt) return raw;
  try {
    const bytes: number[] = [];
    for (let i = 0; i < raw.length; i++) {
      const code = raw.charCodeAt(i);
      if (code > 0xff) return raw;
      bytes.push(code);
    }
    const dec = new TextDecoder(opt.decoder, { fatal: false });
    const out = dec.decode(new Uint8Array(bytes));
    return out && !out.includes('\uFFFD') ? out : raw;
  } catch {
    return raw;
  }
}

export const App: React.FC = () => {
  const [platform, setPlatform] = useState<'android' | 'web'>('web');
  const [config, setConfig] = useState<RonaLocaleConfig>(FALLBACK_CONFIG);
  const [games, setGames] = useState<RonaGameEntry[]>([]);
  const [notice, setNotice] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  // New Profile Form
  const [addingProfile, setAddingProfile] = useState(false);
  const [newName, setNewName] = useState('');
  const [newLocale, setNewLocale] = useState('ja-JP');
  const [newTimezone, setNewTimezone] = useState('Asia/Tokyo');
  const [newTzOffset, setNewTzOffset] = useState(-540);
  const [newCharset, setNewCharset] = useState<RonaLocaleCharset>('MS932');
  const [newFont, setNewFont] = useState<RonaLocaleProfile['fontFallback']>('jp');

  // Folder Mojibake Repair (`window.rona.fs`)
  const [repairCharset, setRepairCharset] = useState<RonaLocaleCharset>('MS932');
  const [repairPath, setRepairPath] = useState('');
  const [repairBusy, setRepairBusy] = useState(false);
  const [repairPreview, setRepairPreview] = useState<{
    folderPath: string;
    scannedCount: number;
    repairedCount: number;
    samples: Array<{ before: string; after: string }>;
    applied: boolean;
    charset: RonaLocaleCharset;
  } | null>(null);

  // Live String Mojibake Recovery Tool
  const [sampleInput, setSampleInput] = useState('');
  const [sampleCharset, setSampleCharset] = useState<RonaLocaleCharset>('MS932');
  const [sampleOutput, setSampleOutput] = useState('');

  const loadAll = useCallback(async () => {
    if (!window.rona) return;
    try {
      const [info, cfg, gameList] = await Promise.all([
        window.rona.info.get(),
        window.rona.encoding.getConfig(),
        window.rona.encoding.listGames(),
      ]);
      setPlatform(info.platform);
      document.documentElement.classList.toggle('dark', info.theme === 'dark');
      if (cfg && Array.isArray(cfg.profiles)) setConfig(cfg);
      if (Array.isArray(gameList)) setGames(gameList);
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : '초기 설정을 불러오지 못했습니다.',
      });
    }
  }, []);

  useEffect(() => {
    void loadAll();
    if (!window.rona) return;
    return window.rona.ui.onThemeChange((theme) => {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    });
  }, [loadAll]);

  useEffect(() => {
    let cancelled = false;
    if (!sampleInput.trim()) {
      setSampleOutput('');
      return;
    }
    const localDecoded = decodeMojibakeLocal(sampleInput, sampleCharset);
    setSampleOutput(localDecoded);
    if (window.rona?.encoding?.repairText) {
      void window.rona.encoding
        .repairText({ text: sampleInput, sourceCharset: sampleCharset })
        .then((res) => {
          if (!cancelled && res?.after) setSampleOutput(res.after);
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [sampleInput, sampleCharset]);

  const updateConfig = useCallback(
    (updater: (prev: RonaLocaleConfig) => RonaLocaleConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        if (window.rona?.encoding?.saveConfig) {
          void window.rona.encoding.saveConfig(next).catch(() => undefined);
        }
        return next;
      });
    },
    []
  );

  const handleToggleProfileFlag = (
    id: string,
    key: 'spoofNavigator' | 'spoofTimezone' | 'transcodeFiles'
  ) => {
    updateConfig((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === id ? { ...p, [key]: !p[key] } : p)),
    }));
  };

  const handleCreateCustomProfile = () => {
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setNotice({ kind: 'error', text: '새 프로필 이름을 입력해 주세요.' });
      return;
    }
    const created: RonaLocaleProfile = {
      id: `custom-${Date.now()}`,
      name: trimmedName,
      description: `${newLocale} · ${newCharset} · ${newTimezone}`,
      locale: newLocale.trim() || 'ja-JP',
      timezone: newTimezone.trim() || 'Asia/Tokyo',
      tzOffsetMinutes: Number(newTzOffset) || -540,
      charset: newCharset,
      fontFallback: newFont,
      spoofNavigator: true,
      spoofTimezone: true,
      transcodeFiles: newCharset !== 'UTF-8',
      builtin: false,
    };
    updateConfig((prev) => ({
      ...prev,
      profiles: [...prev.profiles, created],
      defaultProfileId: created.id,
    }));
    setNewName('');
    setAddingProfile(false);
    setNotice({
      kind: 'info',
      text: `"${created.name}" 로케일 프로필을 추가하고 기본값으로 설정했습니다.`,
    });
  };

  const handleDeleteProfile = (id: string) => {
    updateConfig((prev) => {
      const nextProfiles = prev.profiles.filter((p) => p.id !== id || p.builtin);
      const nextOverrides: Record<string, string> = {};
      for (const [gid, pid] of Object.entries(prev.gameOverrides)) {
        if (pid !== id) nextOverrides[gid] = pid;
      }
      return {
        ...prev,
        profiles: nextProfiles,
        defaultProfileId: prev.defaultProfileId === id ? 'jp-cp932' : prev.defaultProfileId,
        gameOverrides: nextOverrides,
      };
    });
  };

  const handlePickAndPreviewMojibake = async () => {
    if (!window.rona) return;
    setNotice(null);
    setRepairBusy(true);
    try {
      const res = await window.rona.fs.pickAndPreviewMojibake({
        sourceCharset: repairCharset,
      });
      setRepairPath(res.folderPath);
      setRepairPreview({
        folderPath: res.folderPath,
        scannedCount: res.scannedCount,
        repairedCount: res.repairedCount,
        samples: res.samples || [],
        applied: false,
        charset: repairCharset,
      });
      if (res.repairedCount === 0) {
        setNotice({
          kind: 'info',
          text: `${res.scannedCount}개 항목을 검사했으며 깨진 파일명이 발견되지 않았습니다.`,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('취소')) {
        setNotice({ kind: 'error', text: msg });
      }
    } finally {
      setRepairBusy(false);
    }
  };

  const handleApplyMojibakeRepair = async () => {
    if (!window.rona || !repairPath.trim()) return;
    setNotice(null);
    setRepairBusy(true);
    const activeCharset = repairPreview?.charset || repairCharset;
    try {
      const res = await window.rona.fs.repairMojibakeFolder({
        path: repairPath.trim(),
        sourceCharset: activeCharset,
        dryRun: false,
      });
      setRepairPreview({
        folderPath: res.folderPath,
        scannedCount: res.scannedCount,
        repairedCount: res.repairedCount,
        samples: res.samples || [],
        applied: true,
        charset: activeCharset,
      });
      setNotice({
        kind: 'info',
        text: `총 ${res.repairedCount}개의 깨진 파일·폴더명을 정상 복구했습니다.`,
      });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : '파일명 복구 실패',
      });
    } finally {
      setRepairBusy(false);
    }
  };

  return (
    <div className="min-h-full bg-slate-50 dark:bg-[#0B0C0F] text-slate-900 dark:text-slate-100 overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Header Card */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#131620] p-5 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Languages className="w-5 h-5 text-orange-500 shrink-0" />
                <h1 className="text-lg sm:text-xl font-bold tracking-tight">언어 복구</h1>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-orange-500/15 text-orange-600 dark:text-orange-300">
                  OTA 모듈 v1.0.0
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300/90">
                CP949 · Shift-JIS · GBK · Big5 깨진 게임 글자와 파일명을 원래 언어로 복구합니다
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => updateConfig((prev) => ({ ...prev, enabled: !prev.enabled }))}
                className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                  config.enabled
                    ? 'bg-orange-500 hover:bg-orange-600 text-white'
                    : 'bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Globe className="w-4 h-4 shrink-0" />
                <span>{config.enabled ? '에뮬레이터 활성' : '에뮬레이터 꺼짐'}</span>
              </button>

              <button
                type="button"
                onClick={() => void window.rona?.ui.navigate('rpgmaker')}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-100/80 dark:bg-white/[0.05] hover:bg-slate-200/70 dark:hover:bg-white/10 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Gamepad2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>플레이어 열기</span>
              </button>
            </div>
          </div>

          {notice && (
            <div
              className={`rounded-xl px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-3 border ${
                notice.kind === 'error'
                  ? 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-200'
                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="h-8 w-8 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>

        {/* Section 1: Locale Profiles */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#131620] p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">로케일 프로필</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                게임 플레이어 실행 시 자동 적용되는 기본 인코딩·시간대 프로필입니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddingProfile((v) => !v)}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-100/70 dark:bg-white/[0.05] text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4 text-orange-500" />
              <span>새 프로필</span>
            </button>
          </div>

          {addingProfile && (
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    프로필 이름
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="예: 일본어 커스텀 (JST)"
                    className="w-full h-10 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0F1219] px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    로케일 코드 (BCP 47)
                  </label>
                  <input
                    type="text"
                    value={newLocale}
                    onChange={(e) => setNewLocale(e.target.value)}
                    placeholder="ja-JP"
                    className="w-full h-10 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0F1219] px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    시간대 (IANA TimeZone)
                  </label>
                  <input
                    type="text"
                    value={newTimezone}
                    onChange={(e) => setNewTimezone(e.target.value)}
                    placeholder="Asia/Tokyo"
                    className="w-full h-10 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0F1219] px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    문자 인코딩
                  </label>
                  <select
                    value={newCharset}
                    onChange={(e) => setNewCharset(e.target.value as RonaLocaleCharset)}
                    className="w-full h-10 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0F1219] px-3 text-sm"
                  >
                    {CHARSET_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    UTC 오프셋 (분, 한국/일본 = -540)
                  </label>
                  <input
                    type="number"
                    value={newTzOffset}
                    onChange={(e) => setNewTzOffset(Number(e.target.value))}
                    className="w-full h-10 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0F1219] px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    CJK 폰트 폴백
                  </label>
                  <select
                    value={newFont}
                    onChange={(e) =>
                      setNewFont(e.target.value as RonaLocaleProfile['fontFallback'])
                    }
                    className="w-full h-10 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0F1219] px-3 text-sm"
                  >
                    <option value="jp">일본어 (Noto Sans CJK JP)</option>
                    <option value="kr">한국어 (Noto Sans CJK KR)</option>
                    <option value="sc">중국어 간체 (Noto Sans CJK SC)</option>
                    <option value="tc">중국어 번체 (Noto Sans CJK TC)</option>
                    <option value="en">영문 기본</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddingProfile(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/12 text-xs font-semibold"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleCreateCustomProfile}
                  className="h-10 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold"
                >
                  프로필 저장
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {config.profiles.map((prof) => {
              const isDefault = config.defaultProfileId === prof.id;
              return (
                <div
                  key={prof.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    isDefault
                      ? 'border-orange-500/50 bg-orange-500/[0.06]'
                      : 'border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold">{prof.name}</span>
                        {isDefault && (
                          <span className="text-xs font-semibold text-orange-600 dark:text-orange-300">
                            · 기본 프로필
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {prof.locale} · {prof.charset} · {prof.timezone}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({ ...prev, defaultProfileId: prof.id }))
                        }
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                          isDefault
                            ? 'bg-orange-500 text-white'
                            : 'border border-slate-200 dark:border-white/12 bg-white dark:bg-white/[0.04]'
                        }`}
                      >
                        {isDefault && <Check className="w-3.5 h-3.5" />}
                        <span>{isDefault ? '선택됨' : '기본으로 사용'}</span>
                      </button>
                      {!prof.builtin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteProfile(prof.id)}
                          className="h-9 w-9 rounded-xl border border-slate-200 dark:border-white/12 text-slate-500 hover:text-rose-500 flex items-center justify-center"
                          aria-label="삭제"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap gap-4 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prof.spoofNavigator}
                        onChange={() => handleToggleProfileFlag(prof.id, 'spoofNavigator')}
                        className="accent-orange-500"
                      />
                      <span>언어 환경 위장 (navigator / Intl)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prof.spoofTimezone}
                        onChange={() => handleToggleProfileFlag(prof.id, 'spoofTimezone')}
                        className="accent-orange-500"
                      />
                      <span>시간대(TZ) 위장</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prof.transcodeFiles}
                        onChange={() => handleToggleProfileFlag(prof.id, 'transcodeFiles')}
                        className="accent-orange-500"
                      />
                      <span>비-UTF8 게임 텍스트 자동 변환</span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: Per-Game Locale Binding */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#131620] p-5 space-y-4 shadow-sm">
          <div>
            <h2 className="text-base font-bold">게임별 로케일 오버라이드</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              등록된 게임마다 개별 인코딩·로케일 프로필을 지정할 수 있습니다.
            </p>
          </div>

          {games.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-1">
              게임 플레이어에 등록된 게임이 없습니다.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-white/10">
              {games.map((g) => {
                const cur = config.gameOverrides[g.id] || '';
                return (
                  <div
                    key={g.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{g.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {g.engine}
                        {g.locale ? ` · 원본 ${g.locale}` : ''}
                      </p>
                    </div>
                    <select
                      value={cur}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateConfig((prev) => {
                          const next = { ...prev.gameOverrides };
                          if (!val) delete next[g.id];
                          else next[g.id] = val;
                          return { ...prev, gameOverrides: next };
                        });
                      }}
                      className="h-10 sm:w-64 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0F1219] px-3 text-xs font-medium shrink-0"
                    >
                      <option value="">전역 기본 프로필 사용</option>
                      <option value="off">이 게임에서는 끄기</option>
                      {config.profiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 3: Native Storage Mojibake Filename Repair (`window.rona.fs`) */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#131620] p-5 space-y-4 shadow-sm">
          <div className="space-y-1">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Wrench className="w-4 h-4 text-orange-500" />
              <span>깨진 파일·폴더명 일괄 복구</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              압축 해제 시 깨진 Shift-JIS / CP949 / GBK / Big5 파일명을 원본 인코딩으로 복구합니다.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <select
              value={repairCharset}
              onChange={(e) => setRepairCharset(e.target.value as RonaLocaleCharset)}
              className="h-11 sm:w-72 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0F1219] px-3 text-sm"
            >
              {CHARSET_OPTIONS.filter((o) => o.value !== 'UTF-8').map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={platform !== 'android' || repairBusy}
              onClick={() => void handlePickAndPreviewMojibake()}
              className="h-11 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-45"
            >
              {repairBusy ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <FolderSearch className="w-4 h-4" />
              )}
              <span>폴더 선택 후 미리보기 검사</span>
            </button>
          </div>

          {platform !== 'android' && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              저장소 폴더 직접 복구 도구는 Android APK 환경에서 동작합니다. 아래 문자열 복구 도구는 웹/앱 모두에서 즉시 사용할 수 있습니다.
            </p>
          )}

          {repairPreview && (
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">
                    대상 폴더: {repairPreview.folderPath}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    전체 {repairPreview.scannedCount}개 검사 ·{' '}
                    {repairPreview.applied ? '복구 완료' : '복구 대상'} {repairPreview.repairedCount}개
                  </p>
                </div>
                {!repairPreview.applied && repairPreview.repairedCount > 0 && (
                  <button
                    type="button"
                    disabled={repairBusy}
                    onClick={() => void handleApplyMojibakeRepair()}
                    className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
                  >
                    실제 복구 실행 ({repairPreview.repairedCount}개)
                  </button>
                )}
              </div>

              {repairPreview.samples.length > 0 && (
                <div className="max-h-52 overflow-y-auto space-y-1.5 text-xs font-mono">
                  {repairPreview.samples.map((s, idx) => (
                    <div
                      key={`${idx}-${s.before}`}
                      className="rounded-xl bg-white dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 px-3 py-2 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2"
                    >
                      <span className="text-rose-600 dark:text-rose-300 truncate">{s.before}</span>
                      <span className="text-slate-400">→</span>
                      <span className="text-emerald-700 dark:text-emerald-300 font-semibold truncate">
                        {s.after}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Section 4: Interactive Mojibake Text Decoder (CP949 / Shift-JIS / GBK / Big5) */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#131620] p-5 space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-orange-500" />
                <span>깨진 텍스트 즉시 복구 변환기</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                깨진 파일명이나 텍스트를 붙여넣으면 선택한 인코딩으로 즉시 복원합니다.
              </p>
            </div>
            <select
              value={sampleCharset}
              onChange={(e) => setSampleCharset(e.target.value as RonaLocaleCharset)}
              className="h-9 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0F1219] px-2.5 text-xs"
            >
              {CHARSET_OPTIONS.filter((o) => o.value !== 'UTF-8').map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={2}
            value={sampleInput}
            onChange={(e) => setSampleInput(e.target.value)}
            placeholder="깨진 글자(예: ƒQ?[ƒ€ / °ÔÀÓ)를 입력해 보세요..."
            className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0F1219] p-3 text-xs font-mono"
          />

          {sampleOutput && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-emerald-800 dark:text-emerald-200 break-all">
                {sampleOutput}
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(sampleOutput);
                  void window.rona?.ui.toast('복구된 텍스트를 복사했습니다.', { tone: 'success' });
                }}
                className="h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0"
              >
                <Copy className="w-3 h-3" />
                <span>복사</span>
              </button>
            </div>
          )}

          <div className="rounded-xl bg-slate-100/80 dark:bg-white/[0.03] px-3.5 py-2.5 flex items-start gap-2 text-[11.5px] text-slate-600 dark:text-slate-300/90 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
            <span>
              독립 OTA 모듈(<code className="font-mono">Yun9409/rona-mod-encoding</code>)로 실행 중입니다. 문제가 발생할 경우 상단 <strong>[내장 기본 화면]</strong> 또는 <strong>앱 관리 → OTA 모듈</strong>에서 원클릭 롤백이 가능합니다.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
