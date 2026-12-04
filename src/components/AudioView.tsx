import React, { useEffect, useRef, useState } from 'react';
import {
  FolderPlus,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  Radio,
  Sliders,
} from 'lucide-react';

interface LocalTrack {
  id: string;
  name: string;
  url: string;
  sizeLabel: string;
}

type EqPresetId = 'els_flat' | 'cabin_bass' | 'vocal_clarity' | 'highway_cut' | 'custom';

const EQ_BANDS = [
  { freq: 60, label: '60 Hz', role: 'Sub' },
  { freq: 230, label: '230 Hz', role: 'Bass' },
  { freq: 910, label: '910 Hz', role: 'Mid' },
  { freq: 3600, label: '3.6 kHz', role: 'Presence' },
  { freq: 14000, label: '14 kHz', role: 'Treble' },
];

const EQ_PRESETS: Record<Exclude<EqPresetId, 'custom'>, { label: string; gains: number[] }> = {
  els_flat: { label: 'ELS Flat', gains: [0, 0, 0, 0, 0] },
  cabin_bass: { label: 'Cabin Bass', gains: [5, 3, -1, 1, 2] },
  vocal_clarity: { label: 'Vocal Clarity', gains: [-1, 0, 3, 4, 1] },
  highway_cut: { label: 'Highway Noise Cut', gains: [4, -2, 2, 3, 2] },
};

interface AudioViewProps {
  btConnected: boolean;
  btDeviceName: string | null;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const AudioView: React.FC<AudioViewProps> = ({ btConnected, btDeviceName }) => {
  const [tracks, setTracks] = useState<LocalTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [balance, setBalance] = useState(0); // -1 left .. +1 right
  const [eqPreset, setEqPreset] = useState<EqPresetId>('els_flat');
  const [eqGains, setEqGains] = useState<number[]>([0, 0, 0, 0, 0]);
  const [bridgeFeedback, setBridgeFeedback] = useState<string | null>(null);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const filtersRef = useRef<BiquadFilterNode[]>([]);
  const gainNodeRef = useRef<GainNode | null>(null);
  const pannerRef = useRef<StereoPannerNode | null>(null);
  const graphConnectedRef = useRef(false);

  const currentTrack = currentIndex >= 0 ? tracks[currentIndex] ?? null : null;

  // Initialize Web Audio 5-band EQ + Gain + Balance graph on first play
  const ensureAudioGraph = () => {
    const audioEl = audioElRef.current;
    if (!audioEl || graphConnectedRef.current) return;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(audioEl);
    const filters = EQ_BANDS.map((band, idx) => {
      const node = ctx.createBiquadFilter();
      node.type = idx === 0 ? 'lowshelf' : idx === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
      node.frequency.value = band.freq;
      node.Q.value = 1.1;
      node.gain.value = eqGains[idx] ?? 0;
      return node;
    });

    const panner = ctx.createStereoPanner();
    panner.pan.value = balance;

    const gain = ctx.createGain();
    gain.gain.value = muted ? 0 : volume;

    source.connect(filters[0]);
    for (let i = 0; i < filters.length - 1; i++) {
      filters[i].connect(filters[i + 1]);
    }
    filters[filters.length - 1].connect(panner);
    panner.connect(gain);
    gain.connect(ctx.destination);

    audioCtxRef.current = ctx;
    filtersRef.current = filters;
    pannerRef.current = panner;
    gainNodeRef.current = gain;
    graphConnectedRef.current = true;
  };

  // Sync EQ gains to live Web Audio filter nodes
  useEffect(() => {
    filtersRef.current.forEach((filter, idx) => {
      filter.gain.value = eqGains[idx] ?? 0;
    });
  }, [eqGains]);

  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = muted ? 0 : volume;
    } else if (audioElRef.current) {
      audioElRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  useEffect(() => {
    if (pannerRef.current) {
      pannerRef.current.pan.value = balance;
    }
  }, [balance]);

  // Register Media Session API for HandsFreeLink steering-wheel AVRCP buttons
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.name,
      artist: '2014 RDX Companion Audio',
      album: btDeviceName || 'Local Media',
    });
    navigator.mediaSession.setActionHandler('play', () => void handlePlayPause(true));
    navigator.mediaSession.setActionHandler('pause', () => void handlePlayPause(false));
    navigator.mediaSession.setActionHandler('previoustrack', () => handleStepTrack(-1));
    navigator.mediaSession.setActionHandler('nexttrack', () => handleStepTrack(1));
  });

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      tracks.forEach((t) => URL.revokeObjectURL(t.url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const added: LocalTrack[] = Array.from(fileList).map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name.replace(/\.[^/.]+$/, ''),
      url: URL.createObjectURL(file),
      sizeLabel: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
    }));

    setTracks((prev) => {
      const next = [...prev, ...added];
      if (currentIndex === -1 && next.length > 0) {
        setCurrentIndex(0);
      }
      return next;
    });
    e.target.value = '';
  };

  const handlePlayPause = async (forcePlay?: boolean) => {
    const el = audioElRef.current;
    if (!el || !currentTrack) return;
    ensureAudioGraph();
    if (audioCtxRef.current?.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
    const shouldPlay = typeof forcePlay === 'boolean' ? forcePlay : el.paused;
    if (shouldPlay) {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleStepTrack = (delta: number) => {
    if (tracks.length === 0) return;
    const nextIdx = (currentIndex + delta + tracks.length) % tracks.length;
    setCurrentIndex(nextIdx);
    setCurrentTime(0);
    setIsPlaying(false);
  };

  const handleRemoveTrack = (id: string) => {
    const idx = tracks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    URL.revokeObjectURL(tracks[idx].url);
    const nextTracks = tracks.filter((t) => t.id !== id);
    setTracks(nextTracks);
    if (nextTracks.length === 0) {
      setCurrentIndex(-1);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
    } else if (idx <= currentIndex) {
      setCurrentIndex(Math.max(0, currentIndex - 1));
    }
  };

  const handleApplyPreset = (presetId: Exclude<EqPresetId, 'custom'>) => {
    setEqPreset(presetId);
    setEqGains([...EQ_PRESETS[presetId].gains]);
  };

  const handleSendAndroidMediaKey = (action: 'PREV' | 'PLAY_PAUSE' | 'NEXT') => {
    const bridge = window.AndroidRDX as
      | { triggerPairDialog: () => void; sendMediaKey?: (key: string) => void }
      | undefined;

    if (bridge?.sendMediaKey) {
      bridge.sendMediaKey(action);
      setBridgeFeedback(`Dispatched native Android media key: ${action}`);
    } else {
      setBridgeFeedback(
        `Native Android media bridge (${action}) runs inside the compiled Android APK over HandsFreeLink.`
      );
    }
    window.setTimeout(() => setBridgeFeedback(null), 3200);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Hidden real HTMLAudioElement */}
      <audio
        ref={audioElRef}
        src={currentTrack?.url}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => handleStepTrack(1)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      {/* Left: Local Media Deck & HandsFreeLink Remote */}
      <section className="lg:col-span-7 space-y-6">
        <div className="bg-[#0F141C] border border-[#1E2736] rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-xl font-semibold text-slate-100">
                Cabin Audio &amp; HandsFreeLink Media
              </h1>
              <p className="text-sm text-slate-400 mt-0.5">
                {btConnected && btDeviceName
                  ? `Bluetooth Audio Output · ${btDeviceName}`
                  : 'Local Web Audio Engine · Load tracks from your phone or computer'}
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#161E2B] hover:bg-[#1E2839] text-slate-100 border border-[#283448] transition-colors whitespace-nowrap cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" aria-hidden="true" />
                Add Audio Files
              </button>
            </div>
          </div>

          {/* Now Playing Deck */}
          <div className="bg-[#0A0D12] border border-[#1C2433] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-slate-500">Now Playing</div>
                <div className="font-display text-lg font-semibold text-white truncate mt-0.5">
                  {currentTrack ? currentTrack.name : 'No audio loaded'}
                </div>
              </div>
              <div className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                {formatTime(currentTime)} / {formatTime(duration)}
              </div>
            </div>

            {/* Scrubber */}
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={currentTime}
              disabled={!currentTrack}
              aria-label="Seek track position"
              onChange={(e) => {
                const next = Number(e.target.value);
                if (audioElRef.current) audioElRef.current.currentTime = next;
                setCurrentTime(next);
              }}
              className="w-full accent-[#C8102E] cursor-pointer disabled:opacity-40"
            />

            {/* Transport + Volume Row */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleStepTrack(-1)}
                  disabled={tracks.length === 0}
                  aria-label="Previous track"
                  className="p-2.5 rounded-lg bg-[#141B26] hover:bg-[#1C2535] text-slate-200 border border-[#232D3F] disabled:opacity-40 cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handlePlayPause()}
                  disabled={!currentTrack}
                  aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
                  className="px-5 py-2.5 rounded-lg bg-[#C8102E] hover:bg-[#A60D26] text-white font-semibold inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span className="text-sm">{isPlaying ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStepTrack(1)}
                  disabled={tracks.length === 0}
                  aria-label="Next track"
                  className="p-2.5 rounded-lg bg-[#141B26] hover:bg-[#1C2535] text-slate-200 border border-[#232D3F] disabled:opacity-40 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className="p-2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={muted ? 0 : volume}
                  aria-label="Master volume"
                  onChange={(e) => {
                    setMuted(false);
                    setVolume(Number(e.target.value));
                  }}
                  className="w-28 accent-[#C8102E] cursor-pointer"
                />
                <span className="font-mono text-xs text-slate-400 w-9 text-right tabular-nums">
                  {Math.round((muted ? 0 : volume) * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* Queue List */}
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Playback Queue ({tracks.length})</span>
              <span>MP3 · FLAC · WAV · M4A</span>
            </div>

            {tracks.length === 0 ? (
              <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg p-5 text-sm text-slate-400">
                Your playback queue is empty. Click <strong className="text-slate-200">Add Audio Files</strong> to load music from your device with real 5-band ELS Surround EQ processing.
              </div>
            ) : (
              <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg divide-y divide-[#18202E] max-h-56 overflow-y-auto">
                {tracks.map((track, idx) => (
                  <div
                    key={track.id}
                    className={`px-4 py-2.5 flex items-center justify-between gap-3 ${
                      idx === currentIndex ? 'bg-[#151D2B]' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <div className="text-sm font-medium text-slate-100 truncate">{track.name}</div>
                      <div className="text-xs font-mono text-slate-500">{track.sizeLabel}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveTrack(track.id)}
                      aria-label={`Remove ${track.name}`}
                      className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Native Android System Media Remote (Spotify / YouTube Music / Poweramp) */}
        <div className="bg-[#0F141C] border border-[#1E2736] rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100 flex items-center gap-2">
                <Radio className="w-4 h-4 text-slate-400" aria-hidden="true" />
                <span>Android System Media Bridge</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Sends hardware AVRCP media key events via <code className="text-slate-200">AudioManager</code> to control Spotify, YouTube Music, or podcasts in the Android APK.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSendAndroidMediaKey('PREV')}
                className="px-3 py-2 text-xs font-medium rounded-lg bg-[#161E2B] hover:bg-[#1E2839] border border-[#283448] text-slate-100 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                onClick={() => handleSendAndroidMediaKey('PLAY_PAUSE')}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#161E2B] hover:bg-[#1E2839] border border-[#283448] text-slate-100 cursor-pointer"
              >
                Play / Pause
              </button>
              <button
                type="button"
                onClick={() => handleSendAndroidMediaKey('NEXT')}
                className="px-3 py-2 text-xs font-medium rounded-lg bg-[#161E2B] hover:bg-[#1E2839] border border-[#283448] text-slate-100 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
          {bridgeFeedback && (
            <div role="status" className="text-xs text-slate-300 font-mono bg-[#0A0D12] border border-[#1C2433] rounded-lg px-3 py-2">
              {bridgeFeedback}
            </div>
          )}
        </div>
      </section>

      {/* Right: 2014 RDX ELS Surround 5-Band Parametric Equalizer */}
      <aside className="lg:col-span-5 bg-[#0F141C] border border-[#1E2736] rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#E11D48]" aria-hidden="true" />
              <span>5-Band Cabin Equalizer</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Live Web Audio BiquadFilter tuning for 2014 RDX cabin acoustics.
            </p>
          </div>
        </div>

        {/* Presets */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0A0D12] border border-[#1C2433] rounded-lg">
          {(Object.keys(EQ_PRESETS) as Array<Exclude<EqPresetId, 'custom'>>).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleApplyPreset(key)}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                eqPreset === key
                  ? 'bg-[#1D2738] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {EQ_PRESETS[key].label}
            </button>
          ))}
        </div>

        {/* 5-Band Sliders */}
        <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg p-4 space-y-3.5">
          {EQ_BANDS.map((band, idx) => (
            <div key={band.freq} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor={`eq-${band.freq}`} className="text-slate-300 font-medium">
                  {band.label} <span className="text-slate-500">· {band.role}</span>
                </label>
                <span className="font-mono text-slate-200 tabular-nums">
                  {eqGains[idx] > 0 ? `+${eqGains[idx]}` : eqGains[idx]} dB
                </span>
              </div>
              <input
                id={`eq-${band.freq}`}
                type="range"
                min={-10}
                max={10}
                step={1}
                value={eqGains[idx]}
                onChange={(e) => {
                  const next = [...eqGains];
                  next[idx] = Number(e.target.value);
                  setEqGains(next);
                  setEqPreset('custom');
                }}
                className="w-full accent-[#C8102E] cursor-pointer"
              />
            </div>
          ))}
        </div>

        {/* Left/Right Balance */}
        <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="cabin-balance" className="text-slate-300 font-medium">
              Cabin L / R Balance
            </label>
            <span className="font-mono text-slate-200 tabular-nums">
              {balance === 0 ? 'Center' : balance < 0 ? `L ${Math.round(Math.abs(balance) * 100)}%` : `R ${Math.round(balance * 100)}%`}
            </span>
          </div>
          <input
            id="cabin-balance"
            type="range"
            min={-1}
            max={1}
            step={0.1}
            value={balance}
            onChange={(e) => setBalance(Number(e.target.value))}
            className="w-full accent-[#C8102E] cursor-pointer"
          />
        </div>
      </aside>
    </div>
  );
};
