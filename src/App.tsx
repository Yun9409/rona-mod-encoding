import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import moduleManifest from '../manifest.json';

const CHARSET_OPTIONS: Array<{ value: RonaLocaleCharset; label: string; decoder: string }> = [
  { value: 'MS932', label: 'Shift-JIS · 일본어', decoder: 'shift_jis' },
  { value: 'EUC-KR', label: 'CP949 · 한국어', decoder: 'euc-kr' },
  { value: 'GBK', label: 'GBK · 중국어 간체', decoder: 'gbk' },
  { value: 'Big5', label: 'Big5 · 중국어 번체', decoder: 'big5' },
  { value: 'UTF-8', label: 'UTF-8', decoder: 'utf-8' },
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

  const backStateRef = useRef({ addingProfile, hasPreview: Boolean(repairPreview) });
  backStateRef.current = { addingProfile, hasPreview: Boolean(repairPreview) };

  useEffect(() => {
    const reg = window.rona?.navigation?.registerBackHandler;
    if (!reg) return;
    return reg(() => {
      const s = backStateRef.current;
      if (s.addingProfile) {
        setAddingProfile(false);
        return true;
      }
      if (s.hasPreview) {
        setRepairPreview(null);
        return true;
      }
      return false;
    });
  }, []);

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
    <div className="min-h-full bg-[var(--kora-bg)] text-[var(--kora-text)] overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Header Card */}
        <section className="kora-surface rounded-[22px] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'color-mix(in srgb, #D93025 13%, transparent)',
                  border: '1px solid color-mix(in srgb, #D93025 24%, transparent)',
                  color: '#D93025',
                }}
              >
                <Languages className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base sm:text-lg font-semibold tracking-tight text-[var(--kora-text)]">
                    언어 복구
                  </h1>
                  <span className="px-2 py-0.5 rounded-lg text-[11px] font-mono font-medium tabular-nums bg-[var(--kora-accent-soft)] text-[var(--kora-accent-text)]">
                    v{moduleManifest.version}
                  </span>
                </div>
                <p className="text-xs text-[var(--kora-text-secondary)]">
                  CP949 · Shift-JIS · GBK · Big5 깨진 게임 글자와 파일명을 원래 언어로 복구합니다
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={() => updateConfig((prev) => ({ ...prev, enabled: !prev.enabled }))}
                className={`h-10 w-full px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap min-w-0 transition-colors ${
                  config.enabled
                    ? 'kora-btn-primary'
                    : 'kora-btn-glass text-[var(--kora-text-secondary)]'
                }`}
              >
                <Globe className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span className="truncate">{config.enabled ? '에뮬레이터 활성' : '에뮬레이터 꺼짐'}</span>
              </button>

              <button
                type="button"
                onClick={() => void window.rona?.ui.navigate('rpgmaker')}
                className="kora-btn-glass h-10 w-full px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap min-w-0"
              >
                <Gamepad2 className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={1.75} />
                <span className="truncate">플레이어 열기</span>
              </button>
            </div>
          </div>

          {notice && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs flex items-center justify-between gap-3 border ${
                notice.kind === 'error'
                  ? 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-200'
                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              <span className="min-w-0 flex-1 break-words">{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="h-8 w-8 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          )}
        </section>

        {/* Section 1: Locale Profiles */}
        <section className="kora-surface rounded-[22px] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-[var(--kora-text)]">로케일 프로필</h2>
              <p className="text-xs text-[var(--kora-text-muted)] mt-0.5">
                게임 플레이어 실행 시 자동 적용되는 기본 인코딩·시간대 프로필입니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddingProfile((v) => !v)}
              className="kora-btn-glass h-9 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4 text-[var(--kora-accent-text)]" strokeWidth={1.75} />
              <span>새 프로필</span>
            </button>
          </div>

          {addingProfile && (
            <div className="kora-glass-tile rounded-[14px] p-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--kora-text-secondary)]">
                    프로필 이름
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="예: 일본어 커스텀 JST"
                    className="kora-input w-full h-10 rounded-xl px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--kora-text-secondary)]">
                    로케일 코드
                  </label>
                  <input
                    type="text"
                    value={newLocale}
                    onChange={(e) => setNewLocale(e.target.value)}
                    placeholder="ja-JP"
                    className="kora-input w-full h-10 rounded-xl px-3 text-sm font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--kora-text-secondary)]">
                    시간대
                  </label>
                  <input
                    type="text"
                    value={newTimezone}
                    onChange={(e) => setNewTimezone(e.target.value)}
                    placeholder="Asia/Tokyo"
                    className="kora-input w-full h-10 rounded-xl px-3 text-sm font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--kora-text-secondary)]">
                    문자 인코딩
                  </label>
                  <select
                    value={newCharset}
                    onChange={(e) => setNewCharset(e.target.value as RonaLocaleCharset)}
                    className="kora-input w-full h-10 rounded-xl px-3 text-sm"
                  >
                    {CHARSET_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--kora-text-secondary)]">
                    UTC 오프셋
                  </label>
                  <input
                    type="number"
                    value={newTzOffset}
                    onChange={(e) => setNewTzOffset(Number(e.target.value))}
                    placeholder="분 단위 -540"
                    className="kora-input w-full h-10 rounded-xl px-3 text-sm font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--kora-text-secondary)]">
                    CJK 글꼴
                  </label>
                  <select
                    value={newFont}
                    onChange={(e) =>
                      setNewFont(e.target.value as RonaLocaleProfile['fontFallback'])
                    }
                    className="kora-input w-full h-10 rounded-xl px-3 text-sm"
                  >
                    <option value="jp">일본어</option>
                    <option value="kr">한국어</option>
                    <option value="sc">중국어 간체</option>
                    <option value="tc">중국어 번체</option>
                    <option value="en">영문 기본</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddingProfile(false)}
                  className="kora-btn-glass h-9 px-4 rounded-xl text-xs font-medium"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleCreateCustomProfile}
                  className="kora-btn-primary h-9 px-4 rounded-xl text-xs font-semibold"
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
                  className={`rounded-[14px] border p-4 transition-colors ${
                    isDefault
                      ? 'border-[var(--kora-accent)] bg-[var(--kora-accent-soft)]'
                      : 'border-[var(--kora-border)] bg-[var(--kora-surface-2)]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[var(--kora-text)]">{prof.name}</span>
                        {isDefault && (
                          <span className="text-xs font-medium text-[var(--kora-accent-text)]">
                            · 기본 프로필
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--kora-text-muted)] font-mono tabular-nums">
                        {prof.locale} · {prof.charset} · {prof.timezone}
                      </p>
                    </div>

                    <div
                      className={`grid ${
                        !prof.builtin ? 'grid-cols-[1fr_auto]' : 'grid-cols-1'
                      } sm:flex items-center gap-2 w-full sm:w-auto shrink-0`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({ ...prev, defaultProfileId: prof.id }))
                        }
                        className={`h-9 w-full sm:w-auto px-3.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                          isDefault
                            ? 'kora-btn-primary'
                            : 'kora-btn-glass'
                        }`}
                      >
                        {isDefault && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />}
                        <span>{isDefault ? '선택됨' : '기본으로 사용'}</span>
                      </button>
                      {!prof.builtin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteProfile(prof.id)}
                          className="kora-btn-glass h-9 w-9 rounded-xl text-[var(--kora-text-muted)] hover:text-rose-500 flex items-center justify-center shrink-0"
                          aria-label="삭제"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[var(--kora-border)] flex flex-wrap gap-4 text-xs text-[var(--kora-text-secondary)]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prof.spoofNavigator}
                        onChange={() => handleToggleProfileFlag(prof.id, 'spoofNavigator')}
                        className="accent-[var(--kora-accent)]"
                      />
                      <span>언어 환경 위장</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prof.spoofTimezone}
                        onChange={() => handleToggleProfileFlag(prof.id, 'spoofTimezone')}
                        className="accent-[var(--kora-accent)]"
                      />
                      <span>시간대 위장</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prof.transcodeFiles}
                        onChange={() => handleToggleProfileFlag(prof.id, 'transcodeFiles')}
                        className="accent-[var(--kora-accent)]"
                      />
                      <span>게임 텍스트 인코딩 변환</span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: Per-Game Locale Binding */}
        <section className="kora-surface rounded-[22px] p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-[var(--kora-text)]">게임별 로케일 오버라이드</h2>
            <p className="text-xs text-[var(--kora-text-muted)] mt-0.5">
              등록된 게임마다 개별 인코딩·로케일 프로필을 지정할 수 있습니다.
            </p>
          </div>

          {games.length === 0 ? (
            <p className="text-xs text-[var(--kora-text-muted)] py-1">
              게임 플레이어에 등록된 게임이 없습니다.
            </p>
          ) : (
            <div className="divide-y divide-[var(--kora-border)]">
              {games.map((g) => {
                const cur = config.gameOverrides[g.id] || '';
                return (
                  <div
                    key={g.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--kora-text)] truncate">{g.title}</p>
                      <p className="text-xs text-[var(--kora-text-muted)]">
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
                      className="kora-input h-10 sm:w-64 rounded-xl px-3 text-xs font-medium shrink-0"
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
        <section className="kora-surface rounded-[22px] p-4 sm:p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-semibold text-[var(--kora-text)] flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[var(--kora-accent-text)]" strokeWidth={1.75} />
              <span>깨진 파일·폴더명 일괄 복구</span>
            </h2>
            <p className="text-xs text-[var(--kora-text-muted)]">
              압축 해제 시 깨진 Shift-JIS / CP949 / GBK / Big5 파일명을 원본 인코딩으로 복구합니다.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <select
              value={repairCharset}
              onChange={(e) => setRepairCharset(e.target.value as RonaLocaleCharset)}
              className="kora-input h-10 w-full min-w-0 sm:w-64 rounded-xl px-3 text-xs font-medium"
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
              className="kora-btn-primary h-10 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-45"
            >
              {repairBusy ? (
                <RefreshCw className="w-4 h-4 animate-spin" strokeWidth={1.75} />
              ) : (
                <FolderSearch className="w-4 h-4" strokeWidth={1.75} />
              )}
              <span>폴더 선택 후 미리보기 검사</span>
            </button>
          </div>

          {platform !== 'android' && (
            <p className="text-xs text-[var(--kora-text-muted)]">
              저장소 폴더 직접 복구 도구는 Android APK 환경에서 동작합니다. 아래 문자열 복구 도구는 웹/앱 모두에서 즉시 사용할 수 있습니다.
            </p>
          )}

          {repairPreview && (
            <div className="kora-glass-tile rounded-[14px] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--kora-text)] break-all">
                    대상 폴더: {repairPreview.folderPath}
                  </p>
                  <p className="text-xs text-[var(--kora-text-muted)] tabular-nums">
                    전체 {repairPreview.scannedCount}개 검사 ·{' '}
                    {repairPreview.applied ? '복구 완료' : '복구 대상'} {repairPreview.repairedCount}개
                  </p>
                </div>
                {!repairPreview.applied && repairPreview.repairedCount > 0 && (
                  <button
                    type="button"
                    disabled={repairBusy}
                    onClick={() => void handleApplyMojibakeRepair()}
                    className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold tabular-nums shrink-0"
                  >
                    복구 실행 · {repairPreview.repairedCount}개
                  </button>
                )}
              </div>

              {repairPreview.samples.length > 0 && (
                <div className="max-h-52 overflow-y-auto space-y-1.5 text-xs font-mono">
                  {repairPreview.samples.map((s, idx) => (
                    <div
                      key={`${idx}-${s.before}`}
                      className="rounded-xl bg-[var(--kora-surface-modal)] border border-[var(--kora-border)] px-3 py-2 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0"
                    >
                      <span className="min-w-0 text-rose-600 dark:text-rose-300 truncate">{s.before}</span>
                      <span className="shrink-0 text-[var(--kora-text-muted)]">→</span>
                      <span className="min-w-0 text-emerald-700 dark:text-emerald-300 font-semibold truncate">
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
        <section className="kora-surface rounded-[22px] p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-[var(--kora-text)] flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0 text-[var(--kora-accent-text)]" strokeWidth={1.75} />
                <span>깨진 텍스트 변환기</span>
              </h2>
              <p className="text-xs text-[var(--kora-text-muted)] mt-0.5">
                깨진 파일명이나 텍스트를 붙여넣으면 선택한 인코딩으로 복원합니다.
              </p>
            </div>
            <select
              value={sampleCharset}
              onChange={(e) => setSampleCharset(e.target.value as RonaLocaleCharset)}
              className="kora-input h-9 shrink-0 rounded-xl px-2.5 text-xs"
            >
              {CHARSET_OPTIONS.filter((o) => o.value !== 'UTF-8').map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={2}
            value={sampleInput}
            onChange={(e) => setSampleInput(e.target.value)}
            placeholder="깨진 글자를 입력하거나 붙여넣으세요"
            className="kora-input w-full rounded-xl p-3 text-xs font-mono"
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
                <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>복사</span>
              </button>
            </div>
          )}

          <div className="kora-glass-tile rounded-xl px-3.5 py-2.5 flex items-start gap-2 text-xs text-[var(--kora-text-secondary)] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[var(--kora-accent-text)] shrink-0 mt-0.5" strokeWidth={1.75} />
            <span>
              언어 복구 모듈이 실행 중입니다. 업데이트나 제거는 <strong>앱 관리</strong>에서 진행할 수 있습니다.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
