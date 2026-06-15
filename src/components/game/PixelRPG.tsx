'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';

// ==================== TYPES ====================
type LocationId = 'intro' | 'village' | 'forest' | 'town' | 'mountain' | 'cave' | 'castle' | 'celebration';

interface Quest {
  id: string;
  name: string;
  location: LocationId;
  completed: boolean;
  xp: number;
}

interface GameState {
  currentLocation: LocationId;
  quests: Quest[];
  xp: number;
  coins: number;
  stars: number;
  visitedLocations: LocationId[];
  unlockedPhotos: number[];
  openedGifts: number[];
  dialogueActive: boolean;
  currentDialogue: DialogueData | null;
  castleUnlocked: boolean;
  celebrationComplete: boolean;
  muted: boolean;
}

interface DialogueData {
  speaker: string;
  lines: string[];
  currentLine: number;
  portrait?: string;
}

interface MemoryTree {
  id: number;
  x: number;
  y: number;
  revealed: boolean;
  photo: number;
  message: string;
}

interface FriendHouse {
  id: number;
  x: number;
  y: number;
  name: string;
  message: string;
  visited: boolean;
}

interface Gift {
  id: number;
  name: string;
  message: string;
  opened: boolean;
  emoji: string;
}

// ==================== AUDIO ENGINE ====================
class RetroAudio {
  private ctx: AudioContext | null = null;
  private _muted = true;

  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as unknown as Record<string, unknown>).webkitAudioContext) as AudioContext;
    }
    return this.ctx;
  }

  setMuted(m: boolean) {
    this._muted = m;
  }

  get muted() { return this._muted; }

  playNote(freq: number, duration: number, type: OscillatorType = 'square', volume = 0.1) {
    if (this._muted) return;
    try {
      const ctx = this.getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = volume;
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + duration);
    } catch (e) { /* audio not available */ }
  }

  coinSound() {
    this.playNote(987, 0.1);
    setTimeout(() => this.playNote(1318, 0.15), 80);
  }

  chestSound() {
    this.playNote(523, 0.15);
    setTimeout(() => this.playNote(659, 0.15), 120);
    setTimeout(() => this.playNote(784, 0.15), 240);
    setTimeout(() => this.playNote(1046, 0.3), 360);
  }

  questComplete() {
    [523, 587, 659, 784, 880, 1046].forEach((f, i) => {
      setTimeout(() => this.playNote(f, 0.15), i * 80);
    });
  }

  stepSound() {
    this.playNote(200 + Math.random() * 100, 0.05, 'square', 0.03);
  }

  dialogueSound() {
    this.playNote(440 + Math.random() * 200, 0.05, 'square', 0.05);
  }

  celebrationMusic() {
    const melody = [523, 523, 587, 659, 659, 587, 523, 493, 440, 440, 493, 523, 523, 493, 493];
    melody.forEach((f, i) => {
      setTimeout(() => this.playNote(f, 0.2, 'square', 0.06), i * 200);
    });
  }
}

const audio = new RetroAudio();

// ==================== GAME DATA ====================
const INITIAL_QUESTS: Quest[] = [
  { id: 'explore_village', name: 'Visit Birthday Village', location: 'village', completed: false, xp: 50 },
  { id: 'explore_forest', name: 'Explore Memory Forest', location: 'forest', completed: false, xp: 100 },
  { id: 'visit_town', name: 'Visit Friendship Town', location: 'town', completed: false, xp: 100 },
  { id: 'climb_mountain', name: 'Climb Achievement Mountain', location: 'mountain', completed: false, xp: 150 },
  { id: 'open_gifts', name: 'Open Gift Chests', location: 'cave', completed: false, xp: 150 },
  { id: 'reach_castle', name: 'Reach Celebration Castle', location: 'castle', completed: false, xp: 200 },
];

const MEMORY_TREES: MemoryTree[] = [
  { id: 1, x: 15, y: 30, revealed: false, photo: 1, message: 'Remember this iconic moment? Pure Rasheed energy!' },
  { id: 2, x: 40, y: 25, revealed: false, photo: 2, message: 'The man, the myth, the legend!' },
  { id: 3, x: 65, y: 35, revealed: false, photo: 3, message: 'Those athletic skills though!' },
  { id: 4, x: 25, y: 55, revealed: false, photo: 4, message: 'Big brain Rasheed moments!' },
  { id: 5, x: 55, y: 50, revealed: false, photo: 5, message: 'When Rasheed is being Rasheed' },
  { id: 6, x: 80, y: 40, revealed: false, photo: 6, message: 'The vibes are immaculate!' },
  { id: 7, x: 35, y: 70, revealed: false, photo: 7, message: 'Yapping level: Maximum!' },
  { id: 8, x: 70, y: 65, revealed: false, photo: 8, message: 'Birthday boi looking fresh!' },
];

const FRIEND_HOUSES: FriendHouse[] = [
  { id: 1, x: 10, y: 35, name: "Bestie's House", message: "Happy Birthday Rasheed! You're the most energetic person I know. Keep being amazing!", visited: false },
  { id: 2, x: 35, y: 25, name: "Cricket Buddy's Pad", message: "Bro, you're the GOAT on the field AND off it. Happy birthday champion!", visited: false },
  { id: 3, x: 60, y: 40, name: 'Yap Club HQ', message: "Nobody yaps like you do and we love you for it! Happy birthday to the chief yapper!", visited: false },
  { id: 4, x: 80, y: 30, name: 'Gamer Den', message: "May your birthday be as epic as your cricket sixes! Keep smashing it!", visited: false },
  { id: 5, x: 25, y: 60, name: 'The Orange House', message: "Orange you glad it's your birthday? Because we are! Have the best day ever!", visited: false },
  { id: 6, x: 55, y: 65, name: 'Chill Zone', message: "To the guy who never stops talking and never stops being awesome - Happy Birthday!", visited: false },
];

const GIFTS: Gift[] = [
  { id: 1, name: 'The Ultimate Gift', message: "I am a big gift myself to you so yeah! You're welcome!", opened: false, emoji: '🎁' },
  { id: 2, name: 'Something You Want', message: 'Something you want... more yapping sessions? Obviously!', opened: false, emoji: '⭐' },
  { id: 3, name: 'Avolo Dhan!', message: 'Avolo dhan! The mystery gift has been revealed!', opened: false, emoji: '🔮' },
];

const ACHIEVEMENTS = [
  { icon: '🏏', title: 'Cricket Legend', desc: 'Smashed it on the field and off it' },
  { icon: '🗣️', title: 'Master Yapper', desc: 'Can talk for 5 hours straight without repeating a topic' },
  { icon: '🏃', title: 'Extraordinary Athlete', desc: 'Runs faster than the rumors spread' },
  { icon: '💪', title: 'Iron Will', desc: 'Never backs down from a challenge' },
  { icon: '🎵', title: 'Malli Poo Fan #1', desc: 'Has Malli Poo on loop 24/7' },
  { icon: '🧡', title: 'Color Coordinated', desc: 'Rocked black, blue, orange, red & white like a boss' },
  { icon: '🎂', title: 'Birthday Boss', desc: 'Leveled up to a new age!' },
  { icon: '🌟', title: 'Living Legend', desc: 'Being Abdul Rasheed is the achievement' },
];

// ==================== PARTICLES ====================
function Particles({ type, count = 20 }: { type: 'stars' | 'confetti' | 'hearts' | 'sparkles' | 'snow'; count?: number }) {
  const [particles] = useState(() =>
    Array.from({ length: count }, (_, i) => {
      const left = Math.random() * 100;
      const delay = Math.random() * 5;
      const duration = 3 + Math.random() * 4;
      const size = 4 + Math.random() * 8;
      const emojis = type === 'confetti' ? ['🎊', '🎉', '✨', '⭐', '💙', '🧡'] :
        type === 'hearts' ? ['❤️', '💙', '🧡', '💜'] :
        type === 'sparkles' ? ['✨', '⭐', '💫', '🌟'] :
        type === 'snow' ? ['❄', '❅', '❆'] :
        ['⭐', '✨', '💫'];
      const emoji = emojis[Math.floor(Math.random() * emojis.length)];
      return { left, delay, duration, size, emoji, id: i };
    })
  );

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
      {particles.map(p => (
        <div
          key={p.id}
          className="absolute animate-fall"
          style={{
            left: `${p.left}%`,
            top: '-5%',
            fontSize: `${p.size}px`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        >
          {p.emoji}
        </div>
      ))}
    </div>
  );
}

// ==================== FLOATING ELEMENTS ====================
function FloatingElements() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
      <div className="absolute animate-cloud text-4xl" style={{ top: '5%', left: '-10%' }}>☁️</div>
      <div className="absolute animate-cloud text-3xl" style={{ top: '12%', left: '-20%', animationDelay: '8s' }}>☁️</div>
      <div className="absolute animate-cloud text-5xl" style={{ top: '3%', left: '-30%', animationDelay: '15s' }}>☁️</div>
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          className="absolute animate-float text-sm"
          style={{
            left: `${10 + i * 14}%`,
            top: `${5 + (i % 3) * 10}%`,
            animationDelay: `${i * 0.5}s`,
            animationDuration: `${2 + (i % 3)}s`,
          }}
        >
          ✨
        </div>
      ))}
    </div>
  );
}

// ==================== DIALOGUE BOX ====================
function DialogueBox({ dialogue, onAdvance, onClose }: {
  dialogue: DialogueData;
  onAdvance: () => void;
  onClose: () => void;
}) {
  const isLastLine = dialogue.currentLine >= dialogue.lines.length - 1;

  return (
    <div className="absolute bottom-4 left-4 right-4 z-50 animate-slideUp">
      <div className="pixel-border bg-gray-900/95 p-4 max-w-2xl mx-auto">
        <div className="flex items-start gap-3">
          <div className="pixel-border bg-gray-800 p-2 text-2xl shrink-0">
            {dialogue.portrait || '👤'}
          </div>
          <div className="flex-1">
            <div className="text-yellow-400 text-sm mb-1" style={{ fontFamily: "'Press Start 2P', monospace" }}>{dialogue.speaker}</div>
            <div className="text-white text-xs leading-relaxed" style={{ fontFamily: "'Press Start 2P', monospace" }}>
              {dialogue.lines[dialogue.currentLine]}
            </div>
          </div>
        </div>
        <div className="text-right mt-2">
          <button
            onClick={isLastLine ? onClose : onAdvance}
            className="text-xs text-yellow-400 hover:text-yellow-300 animate-pulse"
            style={{ fontFamily: "'Press Start 2P', monospace" }}
          >
            {isLastLine ? '[ CLOSE ]' : '[ NEXT >]'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== QUEST LOG ====================
function QuestLog({ quests, xp, coins, stars, onClose }: {
  quests: Quest[];
  xp: number;
  coins: number;
  stars: number;
  onClose: () => void;
}) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70" onClick={onClose}>
      <div className="pixel-border bg-gray-900/98 p-6 max-w-lg w-full mx-4 max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <h2 className="text-yellow-400 text-lg text-center mb-4" style={{ fontFamily: "'Press Start 2P', monospace" }}>QUEST LOG</h2>

        <div className="flex justify-around mb-4 pixel-border bg-gray-800 p-3">
          <div className="text-center">
            <div className="text-yellow-400 text-lg" style={{ fontFamily: "'Press Start 2P', monospace" }}>{xp}</div>
            <div className="text-gray-400 text-[8px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>XP</div>
          </div>
          <div className="text-center">
            <div className="text-yellow-400 text-lg" style={{ fontFamily: "'Press Start 2P', monospace" }}>{coins}</div>
            <div className="text-gray-400 text-[8px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>COINS</div>
          </div>
          <div className="text-center">
            <div className="text-yellow-400 text-lg" style={{ fontFamily: "'Press Start 2P', monospace" }}>{stars}</div>
            <div className="text-gray-400 text-[8px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>STARS</div>
          </div>
        </div>

        <div className="space-y-2">
          {quests.map((q) => (
            <div key={q.id} className={`pixel-border p-2 flex items-center gap-2 ${q.completed ? 'bg-green-900/50' : 'bg-gray-800/50'}`}>
              <span className="text-sm" style={{ fontFamily: "'Press Start 2P', monospace" }}>{q.completed ? '✅' : '⬜'}</span>
              <span className={`text-xs flex-1 ${q.completed ? 'text-green-400 line-through' : 'text-white'}`} style={{ fontFamily: "'Press Start 2P', monospace" }}>
                {q.name}
              </span>
              <span className="text-yellow-400 text-[8px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>+{q.xp}XP</span>
            </div>
          ))}
        </div>

        <div className="mt-4 text-center">
          <button onClick={onClose} className="pixel-border bg-gray-800 px-4 py-2 text-xs text-white hover:bg-gray-700" style={{ fontFamily: "'Press Start 2P', monospace" }}>
            [ CLOSE ]
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== PHOTO VIEWER ====================
function PhotoViewer({ photoIndex, message, onClose }: {
  photoIndex: number;
  message: string;
  onClose: () => void;
}) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80" onClick={onClose}>
      <div className="pixel-border bg-gray-900 p-4 max-w-sm w-full mx-4 animate-popIn" onClick={e => e.stopPropagation()}>
        <h3 className="text-yellow-400 text-sm text-center mb-3" style={{ fontFamily: "'Press Start 2P', monospace" }}>Memory Unlocked!</h3>
        <div className="pixel-border bg-black p-1 mb-3">
          <img
            src={`/images/photo${photoIndex}.png`}
            alt={`Memory ${photoIndex}`}
            className="w-full h-48 object-cover"
          />
        </div>
        <p className="text-white text-[10px] text-center mb-3 leading-relaxed" style={{ fontFamily: "'Press Start 2P', monospace" }}>{message}</p>
        <div className="text-center">
          <button onClick={onClose} className="pixel-border bg-gray-800 px-4 py-2 text-[10px] text-white hover:bg-gray-700" style={{ fontFamily: "'Press Start 2P', monospace" }}>
            [ COLLECT ]
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== GIFT CHEST VIEWER ====================
function GiftChestViewer({ gift, onOpen, onClose }: {
  gift: Gift;
  onOpen: () => void;
  onClose: () => void;
}) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80" onClick={onClose}>
      <div className="pixel-border bg-gray-900 p-6 max-w-sm w-full mx-4 animate-popIn" onClick={e => e.stopPropagation()}>
        {!gift.opened ? (
          <>
            <div className="text-center text-6xl mb-4 animate-bounce">🎁</div>
            <h3 className="text-yellow-400 text-sm text-center mb-3" style={{ fontFamily: "'Press Start 2P', monospace" }}>{gift.name}</h3>
            <div className="text-center">
              <button
                onClick={onOpen}
                className="pixel-border bg-yellow-600 px-6 py-3 text-sm text-white hover:bg-yellow-500 animate-pulse"
                style={{ fontFamily: "'Press Start 2P', monospace" }}
              >
                OPEN CHEST
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-center text-6xl mb-4 animate-popIn">{gift.emoji}</div>
            <h3 className="text-yellow-400 text-sm text-center mb-3" style={{ fontFamily: "'Press Start 2P', monospace" }}>{gift.name}</h3>
            <p className="text-white text-[10px] text-center mb-4 leading-relaxed" style={{ fontFamily: "'Press Start 2P', monospace" }}>{gift.message}</p>
            <div className="text-center">
              <button onClick={onClose} className="pixel-border bg-gray-800 px-4 py-2 text-[10px] text-white hover:bg-gray-700" style={{ fontFamily: "'Press Start 2P', monospace" }}>
                [ AWESOME! ]
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ==================== HUD ====================
function HUD({ state, onQuestLog, onMuteToggle, onMapOpen }: {
  state: GameState;
  onQuestLog: () => void;
  onMuteToggle: () => void;
  onMapOpen: () => void;
}) {
  const completedCount = state.quests.filter(q => q.completed).length;
  const totalCount = state.quests.length;

  return (
    <div className="absolute top-0 left-0 right-0 z-40 p-2 flex justify-between items-start pointer-events-none">
      <div className="pointer-events-auto flex flex-col gap-1">
        <button onClick={onMapOpen} className="pixel-border bg-gray-900/90 px-2 py-1 text-[10px] text-white hover:bg-gray-800" style={{ fontFamily: "'Press Start 2P', monospace" }}>
          MAP
        </button>
        <button onClick={onQuestLog} className="pixel-border bg-gray-900/90 px-2 py-1 text-[10px] text-white hover:bg-gray-800" style={{ fontFamily: "'Press Start 2P', monospace" }}>
          {completedCount}/{totalCount}
        </button>
      </div>

      <div className="pointer-events-auto flex flex-col gap-1 items-end">
        <div className="pixel-border bg-gray-900/90 px-2 py-1 text-[10px] text-yellow-400" style={{ fontFamily: "'Press Start 2P', monospace" }}>
          XP:{state.xp}
        </div>
        <div className="pixel-border bg-gray-900/90 px-2 py-1 text-[10px] text-yellow-400" style={{ fontFamily: "'Press Start 2P', monospace" }}>
          COINS:{state.coins}
        </div>
        <button onClick={onMuteToggle} className="pixel-border bg-gray-900/90 px-2 py-1 text-[10px] text-white hover:bg-gray-800">
          {state.muted ? '🔇' : '🔊'}
        </button>
      </div>
    </div>
  );
}

// ==================== VIRTUAL JOYSTICK ====================
function VirtualJoystick({ onDirection }: { onDirection: (dir: string) => void }) {
  return (
    <div className="absolute bottom-6 left-4 z-40 md:hidden">
      <div className="grid grid-cols-3 gap-1 w-24">
        <div />
        <button
          className="pixel-border bg-gray-900/80 p-2 text-center text-lg active:bg-gray-700"
          onTouchStart={(e) => { e.preventDefault(); onDirection('up'); }}
        >
          ▲
        </button>
        <div />
        <button
          className="pixel-border bg-gray-900/80 p-2 text-center text-lg active:bg-gray-700"
          onTouchStart={(e) => { e.preventDefault(); onDirection('left'); }}
        >
          ◀
        </button>
        <div className="pixel-border bg-gray-900/80 p-2 text-center text-[8px] flex items-center justify-center active:bg-gray-700" style={{ fontFamily: "'Press Start 2P', monospace" }}>
          A
        </div>
        <button
          className="pixel-border bg-gray-900/80 p-2 text-center text-lg active:bg-gray-700"
          onTouchStart={(e) => { e.preventDefault(); onDirection('right'); }}
        >
          ▶
        </button>
        <div />
        <button
          className="pixel-border bg-gray-900/80 p-2 text-center text-lg active:bg-gray-700"
          onTouchStart={(e) => { e.preventDefault(); onDirection('down'); }}
        >
          ▼
        </button>
        <div />
      </div>
    </div>
  );
}

// ==================== WORLD MAP ====================
function WorldMap({ currentLocation, castleUnlocked, onTravel, onClose }: {
  currentLocation: LocationId;
  castleUnlocked: boolean;
  onTravel: (loc: LocationId) => void;
  onClose: () => void;
}) {
  const locations = [
    { id: 'village' as LocationId, name: 'Birthday Village', x: 30, y: 70, emoji: '🏘️', unlocked: true },
    { id: 'forest' as LocationId, name: 'Memory Forest', x: 55, y: 55, emoji: '🌲', unlocked: true },
    { id: 'town' as LocationId, name: 'Friendship Town', x: 75, y: 70, emoji: '🏘️', unlocked: true },
    { id: 'mountain' as LocationId, name: 'Achievement Mt.', x: 50, y: 30, emoji: '⛰️', unlocked: true },
    { id: 'cave' as LocationId, name: 'Gift Cave', x: 20, y: 45, emoji: '🕳️', unlocked: true },
    { id: 'castle' as LocationId, name: 'Castle', x: 80, y: 20, emoji: '🏰', unlocked: castleUnlocked },
  ];

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80" onClick={onClose}>
      <div className="pixel-border bg-gradient-to-b from-blue-900 to-green-900 p-6 max-w-lg w-full mx-4 relative" style={{ minHeight: '420px' }} onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-yellow-400 text-sm" style={{ fontFamily: "'Press Start 2P', monospace" }}>WORLD MAP</h2>
          <button onClick={onClose} className="text-white text-[10px] hover:text-yellow-400" style={{ fontFamily: "'Press Start 2P', monospace" }}>[X]</button>
        </div>
        <p className="text-gray-300 text-[8px] mb-4" style={{ fontFamily: "'Press Start 2P', monospace" }}>Click a location to travel</p>

        {/* Paths */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 1 }}>
          <line x1="30%" y1="70%" x2="55%" y2="55%" stroke="#8B7355" strokeWidth="2" strokeDasharray="4" />
          <line x1="55%" y1="55%" x2="75%" y2="70%" stroke="#8B7355" strokeWidth="2" strokeDasharray="4" />
          <line x1="30%" y1="70%" x2="20%" y2="45%" stroke="#8B7355" strokeWidth="2" strokeDasharray="4" />
          <line x1="55%" y1="55%" x2="50%" y2="30%" stroke="#8B7355" strokeWidth="2" strokeDasharray="4" />
          {castleUnlocked && (
            <line x1="50%" y1="30%" x2="80%" y2="20%" stroke="#FFD700" strokeWidth="3" strokeDasharray="6" />
          )}
        </svg>

        {locations.map(loc => (
          <button
            key={loc.id}
            className={`absolute z-10 flex flex-col items-center transition-all ${loc.unlocked ? 'hover:scale-110 cursor-pointer' : 'cursor-not-allowed opacity-40'}`}
            style={{ left: `${loc.x}%`, top: `${loc.y}%`, transform: 'translate(-50%, -50%)' }}
            onClick={() => loc.unlocked && onTravel(loc.id)}
            disabled={!loc.unlocked}
          >
            <span className="text-3xl">{loc.unlocked ? loc.emoji : '🔒'}</span>
            <span className={`text-[7px] mt-1 ${currentLocation === loc.id ? 'text-yellow-400' : 'text-white'} text-center whitespace-nowrap`} style={{ fontFamily: "'Press Start 2P', monospace" }}>
              {loc.name}
            </span>
            {currentLocation === loc.id && (
              <span className="text-[7px] text-red-400 animate-pulse" style={{ fontFamily: "'Press Start 2P', monospace" }}>HERE</span>
            )}
          </button>
        ))}

        {/* Player position */}
        <div
          className="absolute z-20 animate-bounce text-lg"
          style={{
            left: `${locations.find(l => l.id === currentLocation)?.x || 30}%`,
            top: `${(locations.find(l => l.id === currentLocation)?.y || 70) - 8}%`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          🧙
        </div>
      </div>
    </div>
  );
}

// ==================== INTRO SCREEN ====================
function IntroScreen({ onStart }: { onStart: () => void }) {
  const [showText, setShowText] = useState(false);
  const [showButton, setShowButton] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setShowText(true), 1000);
    const t2 = setTimeout(() => setShowButton(true), 3000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  return (
    <div className="absolute inset-0 bg-black flex flex-col items-center justify-center z-50">
      <Particles type="stars" count={30} />

      <div className="text-center relative z-10 px-4">
        <div className="text-6xl mb-4 animate-float">⭐</div>
        {showText && (
          <div className="animate-fadeIn">
            <h1 className="text-yellow-400 text-lg sm:text-2xl mb-3" style={{ fontFamily: "'Press Start 2P', monospace" }}>Welcome, Adventurer.</h1>
            <p className="text-gray-400 text-[10px] sm:text-xs mb-2" style={{ fontFamily: "'Press Start 2P', monospace" }}>A mysterious pixel world has appeared...</p>
            <p className="text-white text-[8px] sm:text-[10px] mb-8" style={{ fontFamily: "'Press Start 2P', monospace" }}>An important celebration awaits.</p>
          </div>
        )}
        {showButton && (
          <button
            onClick={onStart}
            className="pixel-border bg-yellow-600 px-6 sm:px-8 py-3 text-xs sm:text-sm text-white hover:bg-yellow-500 animate-pulse"
            style={{ fontFamily: "'Press Start 2P', monospace" }}
          >
            START ADVENTURE
          </button>
        )}
      </div>

      <div className="absolute bottom-4 text-gray-600 text-[7px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>
        HAPPY BIRTHDAY ERUMA
      </div>
    </div>
  );
}

// ==================== BIRTHDAY VILLAGE ====================
function BirthdayVillage({ onStartDialogue, onExplore }: {
  onStartDialogue: (d: DialogueData) => void;
  onExplore: () => void;
}) {
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-sky-400 via-sky-300 to-green-600">
      <FloatingElements />
      <div className="absolute text-2xl animate-fly z-20" style={{ top: '18%' }}>🐦</div>

      {/* Ground */}
      <div className="absolute bottom-0 left-0 right-0 h-2/5 bg-green-600">
        <div className="absolute top-0 left-0 right-0 h-4 bg-green-700" />
      </div>

      {/* Path */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-20 h-2/5 bg-amber-700" />

      {/* Banner */}
      <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20">
        <div className="pixel-border bg-black/80 px-3 py-2">
          <span className="text-yellow-400 text-[10px] sm:text-xs" style={{ fontFamily: "'Press Start 2P', monospace" }}>HAPPY BIRTHDAY ERUMA</span>
        </div>
      </div>

      <div className="absolute top-24 left-1/2 -translate-x-1/2 z-20">
        <div className="pixel-border bg-gray-900/80 px-3 py-1">
          <span className="text-white text-[8px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>CELEBRATION DAY!</span>
        </div>
      </div>

      {/* Welcome Sign */}
      <button
        className="absolute z-20 hover:scale-105 transition-transform"
        style={{ left: '45%', top: '35%' }}
        onClick={() => onStartDialogue({
          speaker: 'Welcome Sign',
          lines: [
            'BIRTHDAY VILLAGE',
            'Today is not just another day...',
            'An important celebration awaits!',
            'Explore the world to unlock the castle!'
          ],
          currentLine: 0,
          portrait: '🪧'
        })}
      >
        <div className="pixel-border bg-amber-800 p-1 text-center">
          <div className="w-1 h-6 bg-amber-900 mx-auto" />
          <div className="pixel-border bg-amber-100 px-3 py-1">
            <span className="text-amber-900 text-[8px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>WELCOME</span>
          </div>
        </div>
      </button>

      {/* NPC Elder */}
      <button
        className="absolute z-20 hover:scale-105 transition-transform animate-idle"
        style={{ left: '25%', top: '45%' }}
        onClick={() => onStartDialogue({
          speaker: 'Village Elder',
          lines: [
            'Ah, welcome young adventurer!',
            'Today is a very special day for someone amazing...',
            'Abdul Rasheed is celebrating another level up!',
            'Explore every corner of this world to celebrate properly!',
            'The castle awaits the true birthday hero!'
          ],
          currentLine: 0,
          portrait: '👴'
        })}
      >
        <div className="text-4xl">👴</div>
        <div className="text-[7px] text-white text-center" style={{ fontFamily: "'Press Start 2P', monospace" }}>TALK</div>
      </button>

      {/* Cat NPC */}
      <button
        className="absolute z-20 hover:scale-105 transition-transform"
        style={{ left: '65%', top: '50%' }}
        onClick={() => onStartDialogue({
          speaker: 'Village Cat',
          lines: [
            'Meow!',
            'I saw a gift hidden in a cave nearby...',
            'You should definitely check it out!',
            'Purr... happy birthday to the special human!'
          ],
          currentLine: 0,
          portrait: '🐱'
        })}
      >
        <div className="text-3xl">🐱</div>
      </button>

      {/* Houses */}
      <div className="absolute text-4xl" style={{ left: '10%', top: '40%' }}>🏠</div>
      <div className="absolute text-3xl" style={{ left: '75%', top: '42%' }}>🏡</div>

      {/* Decorations */}
      <div className="absolute text-2xl" style={{ left: '50%', top: '30%' }}>🎈</div>
      <div className="absolute text-2xl" style={{ left: '40%', top: '28%' }}>🎈</div>
      <div className="absolute text-xl" style={{ left: '55%', top: '25%' }}>🎊</div>
      <div className="absolute text-xl" style={{ left: '35%', top: '32%' }}>🎉</div>

      {/* Trees */}
      <div className="absolute text-3xl" style={{ left: '5%', top: '48%' }}>🌲</div>
      <div className="absolute text-2xl" style={{ left: '88%', top: '55%' }}>🌳</div>

      {/* Flowers */}
      <div className="absolute text-lg" style={{ left: '30%', top: '58%' }}>🌸</div>
      <div className="absolute text-lg" style={{ left: '60%', top: '56%' }}>🌻</div>

      {/* Explore button */}
      <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-30">
        <button onClick={onExplore} className="pixel-border bg-yellow-600 px-4 py-2 text-[10px] text-white hover:bg-yellow-500 animate-pulse" style={{ fontFamily: "'Press Start 2P', monospace" }}>
          EXPLORE WORLD
        </button>
      </div>
    </div>
  );
}

// ==================== MEMORY FOREST ====================
function MemoryForest({ trees, onTreeClick, onStartDialogue }: {
  trees: MemoryTree[];
  onTreeClick: (tree: MemoryTree) => void;
  onStartDialogue: (d: DialogueData) => void;
}) {
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-green-900 via-green-800 to-green-950">
      <Particles type="sparkles" count={8} />

      <div className="absolute bottom-0 left-0 right-0 h-1/4 bg-green-950">
        <div className="absolute top-0 left-0 right-0 h-2 bg-green-900" />
      </div>

      {/* Title */}
      <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20">
        <div className="pixel-border bg-green-950/90 px-3 py-2">
          <span className="text-green-400 text-[10px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>MEMORY FOREST</span>
        </div>
      </div>

      {/* Trees */}
      {trees.map(tree => (
        <button
          key={tree.id}
          className={`absolute z-20 transition-all hover:scale-110 ${tree.revealed ? 'animate-glow' : ''}`}
          style={{ left: `${tree.x}%`, top: `${tree.y}%`, transform: 'translate(-50%, -50%)' }}
          onClick={() => onTreeClick(tree)}
        >
          <div className="text-4xl">{tree.revealed ? '🌳' : '🌲'}</div>
          <div className="text-[7px] text-center mt-1" style={{ fontFamily: "'Press Start 2P', monospace" }}>
            {tree.revealed ? 'VIEW' : 'TOUCH'}
          </div>
          {tree.revealed && (
            <div className="absolute -top-2 -right-2 text-sm animate-float">⭐</div>
          )}
        </button>
      ))}

      {/* Wizard */}
      <button
        className="absolute z-20 hover:scale-105 transition-transform animate-idle"
        style={{ left: '50%', top: '18%' }}
        onClick={() => onStartDialogue({
          speaker: 'Forest Wizard',
          lines: [
            'Welcome to the Memory Forest, traveler...',
            'Each tree holds a precious memory of the birthday hero.',
            'Touch each tree to unlock the memories within!',
            'Abdul Rasheed has lived quite the adventure so far!',
            'Complete your journey to unlock the castle!'
          ],
          currentLine: 0,
          portrait: '🧙'
        })}
      >
        <div className="text-4xl">🧙</div>
        <div className="text-[7px] text-green-300 text-center" style={{ fontFamily: "'Press Start 2P', monospace" }}>TALK</div>
      </button>

      {/* Decorations */}
      <div className="absolute text-xl" style={{ left: '5%', top: '60%' }}>🍄</div>
      <div className="absolute text-lg" style={{ left: '90%', top: '55%' }}>🍄</div>
      <div className="absolute text-sm" style={{ left: '12%', top: '40%' }}>🦋</div>
      <div className="absolute text-sm" style={{ left: '75%', top: '48%' }}>🦋</div>

      {/* Falling leaves */}
      {[...Array(4)].map((_, i) => (
        <div
          key={i}
          className="absolute animate-fall text-sm pointer-events-none"
          style={{
            left: `${15 + i * 20}%`,
            top: '-5%',
            animationDelay: `${i * 2}s`,
            animationDuration: `${4 + i}s`,
          }}
        >
          🍃
        </div>
      ))}
    </div>
  );
}

// ==================== FRIENDSHIP TOWN ====================
function FriendshipTown({ houses, onHouseClick, onStartDialogue }: {
  houses: FriendHouse[];
  onHouseClick: (house: FriendHouse) => void;
  onStartDialogue: (d: DialogueData) => void;
}) {
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-orange-400 via-amber-300 to-green-600">
      <FloatingElements />

      <div className="absolute bottom-0 left-0 right-0 h-2/5 bg-green-600">
        <div className="absolute top-0 left-0 right-0 h-4 bg-green-700" />
      </div>

      {/* Title */}
      <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20">
        <div className="pixel-border bg-gray-900/90 px-3 py-2">
          <span className="text-orange-400 text-[10px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>FRIENDSHIP TOWN</span>
        </div>
      </div>

      {/* Houses */}
      {houses.map(house => (
        <button
          key={house.id}
          className={`absolute z-20 transition-all hover:scale-105 ${house.visited ? 'animate-glow' : ''}`}
          style={{ left: `${house.x}%`, top: `${house.y}%`, transform: 'translate(-50%, -50%)' }}
          onClick={() => onHouseClick(house)}
        >
          <div className="text-4xl">{house.visited ? '🏠' : '🏠'}</div>
          <div className="text-[6px] text-white text-center mt-1 whitespace-nowrap" style={{ fontFamily: "'Press Start 2P', monospace" }}>
            {house.name}
          </div>
          {house.visited && (
            <div className="absolute -top-2 -right-2 text-sm animate-float">✅</div>
          )}
        </button>
      ))}

      {/* Grandpa */}
      <button
        className="absolute z-20 hover:scale-105 transition-transform animate-idle"
        style={{ left: '45%', top: '22%' }}
        onClick={() => onStartDialogue({
          speaker: 'Grandpa',
          lines: [
            "I've been waiting all year for this celebration!",
            'Abdul Rasheed is one special young man!',
            'Every house in this town has someone who cares about him.',
            'Visit each house to collect birthday wishes!',
            'The more love you collect, the closer the castle gets!'
          ],
          currentLine: 0,
          portrait: '👴'
        })}
      >
        <div className="text-4xl">👴</div>
        <div className="text-[7px] text-white text-center" style={{ fontFamily: "'Press Start 2P', monospace" }}>TALK</div>
      </button>

      {/* Decorations */}
      <div className="absolute text-xl" style={{ left: '20%', top: '50%' }}>🏮</div>
      <div className="absolute text-xl" style={{ left: '75%', top: '52%' }}>🏮</div>
      <div className="absolute text-lg" style={{ left: '5%', top: '65%' }}>🌷</div>
      <div className="absolute text-lg" style={{ left: '90%', top: '62%' }}>🌼</div>
    </div>
  );
}

// ==================== ACHIEVEMENT MOUNTAIN ====================
function AchievementMountain({ onStartDialogue }: { onStartDialogue: (d: DialogueData) => void }) {
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-blue-900 via-blue-800 to-gray-700">
      <Particles type="snow" count={12} />

      {/* Title */}
      <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20">
        <div className="pixel-border bg-gray-900/90 px-3 py-2">
          <span className="text-blue-400 text-[10px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>ACHIEVEMENT MT.</span>
        </div>
      </div>

      {/* Achievements */}
      <div className="absolute inset-0 z-20 overflow-y-auto p-4 pt-24 pb-20">
        <div className="max-w-sm mx-auto space-y-3">
          {ACHIEVEMENTS.map((ach, i) => (
            <div
              key={i}
              className="pixel-border bg-gray-900/90 p-3 flex items-center gap-3 animate-slideIn"
              style={{ animationDelay: `${i * 0.1}s` }}
            >
              <span className="text-2xl">{ach.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="text-yellow-400 text-[10px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>{ach.title}</div>
                <div className="text-gray-300 text-[8px] mt-1" style={{ fontFamily: "'Press Start 2P', monospace" }}>{ach.desc}</div>
              </div>
              <div className="text-sm shrink-0">⭐</div>
            </div>
          ))}
        </div>
      </div>

      {/* Eagle NPC */}
      <button
        className="absolute z-20 hover:scale-105 transition-transform"
        style={{ left: '80%', top: '18%' }}
        onClick={() => onStartDialogue({
          speaker: 'Mountain Eagle',
          lines: [
            'SCREEEE!',
            "From up here I can see all of Abdul Rasheed's achievements!",
            "He's climbed many mountains - both real and metaphorical!",
            'An extraordinary athlete with an iron will!',
            'His yapping power level is over 9000!'
          ],
          currentLine: 0,
          portrait: '🦅'
        })}
      >
        <div className="text-3xl">🦅</div>
        <div className="text-[7px] text-white text-center" style={{ fontFamily: "'Press Start 2P', monospace" }}>TALK</div>
      </button>

      {/* Flags */}
      <div className="absolute text-xl" style={{ left: '48%', top: '32%' }}>🚩</div>
    </div>
  );
}

// ==================== GIFT CAVE ====================
function GiftCaveScene({ gifts, onGiftClick, onStartDialogue }: {
  gifts: Gift[];
  onGiftClick: (gift: Gift) => void;
  onStartDialogue: (d: DialogueData) => void;
}) {
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-gray-900 via-gray-800 to-gray-950">
      <Particles type="sparkles" count={6} />

      {/* Title */}
      <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20">
        <div className="pixel-border bg-gray-950/90 px-3 py-2">
          <span className="text-purple-400 text-[10px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>GIFT CAVE</span>
        </div>
      </div>

      {/* Cave visual */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-3/4 h-1/2 bg-gray-950 rounded-t-full pixel-border">
        <div className="absolute top-0 left-1/4 text-2xl">🔻</div>
        <div className="absolute top-0 left-2/3 text-xl">🔻</div>
        <div className="absolute top-0 left-1/2 text-3xl">🔻</div>
      </div>

      {/* Gift Chests */}
      {gifts.map((gift, i) => (
        <button
          key={gift.id}
          className={`absolute z-20 transition-all hover:scale-110 ${gift.opened ? '' : 'animate-bounce'}`}
          style={{
            left: `${20 + i * 28}%`,
            top: '55%',
            transform: 'translate(-50%, -50%)'
          }}
          onClick={() => onGiftClick(gift)}
        >
          <div className="text-5xl">{gift.opened ? gift.emoji : '🎁'}</div>
          <div className="text-[8px] text-white text-center mt-1" style={{ fontFamily: "'Press Start 2P', monospace" }}>
            {gift.opened ? gift.name : '???'}
          </div>
        </button>
      ))}

      {/* Bat NPC */}
      <button
        className="absolute z-20 hover:scale-105 transition-transform animate-float"
        style={{ left: '50%', top: '20%' }}
        onClick={() => onStartDialogue({
          speaker: 'Cave Bat',
          lines: [
            'Squeak squeak!',
            'You found the secret gift cave!',
            'Three special gifts await the birthday hero!',
            'Open each chest carefully... surprises inside!',
            'Solradhuku onnum illa waste dhan... just kidding!'
          ],
          currentLine: 0,
          portrait: '🦇'
        })}
      >
        <div className="text-3xl">🦇</div>
        <div className="text-[7px] text-gray-300 text-center" style={{ fontFamily: "'Press Start 2P', monospace" }}>TALK</div>
      </button>

      {/* Crystals */}
      <div className="absolute text-lg animate-pulse" style={{ left: '10%', top: '45%' }}>💎</div>
      <div className="absolute text-lg animate-pulse" style={{ left: '90%', top: '50%', animationDelay: '0.5s' }}>💎</div>
      <div className="absolute text-sm animate-pulse" style={{ left: '15%', top: '65%', animationDelay: '1s' }}>💎</div>

      {/* Torchlight glow */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(circle at 50% 50%, rgba(139,92,42,0.15), transparent 60%)' }} />
    </div>
  );
}

// ==================== CASTLE LOCKED ====================
function CastleLocked({ completedQuests, totalQuests, onEnter }: { completedQuests: number; totalQuests: number; onEnter: () => void }) {
  const canUnlock = completedQuests >= totalQuests - 1;

  return (
    <div className="absolute inset-0 bg-gradient-to-b from-purple-900 via-indigo-900 to-gray-900">
      <Particles type="sparkles" count={12} />

      {/* Title */}
      <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20">
        <div className="pixel-border bg-gray-950/90 px-3 py-2">
          <span className="text-purple-400 text-[10px]" style={{ fontFamily: "'Press Start 2P', monospace" }}>CELEBRATION CASTLE</span>
        </div>
      </div>

      {/* Castle */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-center z-20">
        <div className="text-8xl mb-2">{canUnlock ? '🏰' : '🏰'}</div>
        {!canUnlock && <div className="text-3xl -mt-16 ml-4">🔒</div>}
      </div>

      {/* Message */}
      <div className="absolute top-28 left-1/2 -translate-x-1/2 z-20 text-center max-w-xs px-4">
        {canUnlock ? (
          <div className="pixel-border bg-yellow-900/80 p-4 animate-glow">
            <p className="text-yellow-400 text-sm" style={{ fontFamily: "'Press Start 2P', monospace" }}>CASTLE UNLOCKED!</p>
            <p className="text-white text-[10px] mt-2" style={{ fontFamily: "'Press Start 2P', monospace" }}>All quests complete!</p>
            <button onClick={onEnter} className="mt-3 pixel-border bg-yellow-600 px-4 py-2 text-[10px] text-white hover:bg-yellow-500 animate-pulse" style={{ fontFamily: "'Press Start 2P', monospace" }}>
              ENTER CASTLE
            </button>
          </div>
        ) : (
          <div className="pixel-border bg-gray-900/80 p-4">
            <p className="text-red-400 text-sm" style={{ fontFamily: "'Press Start 2P', monospace" }}>CASTLE LOCKED</p>
            <p className="text-gray-300 text-[8px] mt-2" style={{ fontFamily: "'Press Start 2P', monospace" }}>
              Complete {totalQuests - 1 - completedQuests} more quest{(totalQuests - 1 - completedQuests) !== 1 ? 's' : ''} to unlock!
            </p>
            <p className="text-yellow-400 text-[8px] mt-1" style={{ fontFamily: "'Press Start 2P', monospace" }}>
              Progress: {completedQuests}/{totalQuests - 1}
            </p>
          </div>
        )}
      </div>

      {/* Guard */}
      <div className="absolute z-20" style={{ left: '30%', top: '50%' }}>
        <div className="text-4xl animate-idle">💂</div>
        <div className="text-[7px] text-gray-300 text-center" style={{ fontFamily: "'Press Start 2P', monospace" }}>
          {canUnlock ? 'ENTER!' : 'STOP!'}
        </div>
      </div>
    </div>
  );
}

// ==================== CELEBRATION SCENE ====================
function CelebrationScene({ onCreditsRoll }: { onCreditsRoll: () => void }) {
  const [phase, setPhase] = useState(0);
  const [fireworkPositions] = useState(() =>
    Array.from({ length: 8 }, (_, i) => ({
      left: `${10 + Math.random() * 80}%`,
      top: `${5 + Math.random() * 30}%`,
      delay: `${i * 0.8}s`,
    }))
  );

  useEffect(() => {
    audio.setMuted(false);
    audio.celebrationMusic();
    const timers = [
      setTimeout(() => setPhase(1), 1000),
      setTimeout(() => setPhase(2), 2500),
      setTimeout(() => setPhase(3), 4500),
      setTimeout(() => setPhase(4), 7000),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="absolute inset-0 bg-gradient-to-b from-indigo-950 via-purple-900 to-black overflow-hidden">
      <Particles type="confetti" count={40} />
      <Particles type="hearts" count={15} />

      {/* Fireworks */}
      {fireworkPositions.map((pos, i) => (
        <div
          key={i}
          className="absolute animate-firework text-2xl"
          style={{
            left: pos.left,
            top: pos.top,
            animationDelay: pos.delay,
          }}
        >
          🎆
        </div>
      ))}

      {phase >= 2 && (
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-center animate-riseUp z-20">
          <div className="text-8xl mb-2">🎂</div>
          <div className="text-4xl">🕯️🕯️🕯️</div>
        </div>
      )}

      {phase >= 3 && (
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center z-30 animate-popIn px-4">
          <h1 className="text-yellow-400 text-xl sm:text-3xl mb-2 animate-glow" style={{ fontFamily: "'Press Start 2P', monospace" }}>
            HAPPY BIRTHDAY
          </h1>
          <h2 className="text-orange-400 text-lg sm:text-2xl animate-glow" style={{ fontFamily: "'Press Start 2P', monospace" }}>
            ABDUL RASHEED!
          </h2>
          <p className="text-white text-[10px] sm:text-xs mt-4" style={{ fontFamily: "'Press Start 2P', monospace" }}>
            May your next level be your best one yet.
          </p>
        </div>
      )}

      {phase >= 4 && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 text-center z-30 animate-fadeIn max-w-xs px-4">
          <div className="pixel-border bg-black/80 p-4">
            <p className="text-yellow-400 text-[8px] mb-2" style={{ fontFamily: "'Press Start 2P', monospace" }}>
              Keep smashing those sixes!
            </p>
            <p className="text-blue-400 text-[8px] mb-2" style={{ fontFamily: "'Press Start 2P', monospace" }}>
              Never stop yapping - it is your superpower!
            </p>
            <p className="text-orange-400 text-[8px] mb-2" style={{ fontFamily: "'Press Start 2P', monospace" }}>
              Malli Poo hits different on your birthday!
            </p>
            <p className="text-red-400 text-[8px] mb-2" style={{ fontFamily: "'Press Start 2P', monospace" }}>
              Extraordinary athlete, extraordinary person!
            </p>
            <p className="text-white text-[10px] mt-3" style={{ fontFamily: "'Press Start 2P', monospace" }}>
              From your friend who is a genius!
            </p>
          </div>
          <button
            onClick={onCreditsRoll}
            className="mt-4 pixel-border bg-gray-800 px-4 py-2 text-[10px] text-white hover:bg-gray-700"
            style={{ fontFamily: "'Press Start 2P', monospace" }}
          >
            VIEW CREDITS
          </button>
        </div>
      )}
    </div>
  );
}

// ==================== CREDITS ====================
function CreditsScene() {
  const credits = [
    'HAPPY BIRTHDAY ERUMA',
    '',
    'Starring',
    'ABDUL RASHEED',
    'as The Birthday Hero',
    '',
    '----------------------------',
    '',
    'Village Elder ....... 👴',
    'Forest Wizard ....... 🧙',
    'Village Cat ......... 🐱',
    'Mountain Eagle ...... 🦅',
    'Cave Bat ............ 🦇',
    'Grandpa ............. 👴',
    '',
    '----------------------------',
    '',
    'Special Abilities',
    'Cricket Legend',
    'Professional Yapper',
    'Extraordinary Athlete',
    'Malli Poo Enthusiast',
    '',
    '----------------------------',
    '',
    'Favorite Colors',
    'Black / Blue / Orange',
    'Red / White',
    '',
    '----------------------------',
    '',
    'Gifts Delivered',
    'The Ultimate Gift (Me!)',
    'Something You Want',
    'Avolo Dhan!',
    '',
    '----------------------------',
    '',
    'Thank you for playing!',
    '',
    'Happy Birthday!',
    '',
    'THE END',
    '',
    '2026 HAPPY BIRTHDAY ERUMA',
  ];

  return (
    <div className="absolute inset-0 bg-black overflow-hidden">
      <div className="animate-creditsScroll">
        {credits.map((line, i) => (
          <div
            key={i}
            className={`text-center py-1 ${
              line.includes('ABDUL') ? 'text-yellow-400 text-lg' :
              line.includes('----') ? 'text-gray-700 text-[6px]' :
              line.includes('HAPPY BIRTHDAY ERUMA') ? 'text-orange-400 text-xl' :
              line.includes('THE END') ? 'text-yellow-400 text-lg' :
              line.includes('Starring') || line.includes('Special') || line.includes('Favorite') || line.includes('Gifts') ? 'text-yellow-400 text-sm' :
              'text-gray-300 text-xs'
            }`}
            style={{ fontFamily: "'Press Start 2P', monospace" }}
          >
            {line || '\u00A0'}
          </div>
        ))}
      </div>
    </div>
  );
}

// ==================== FRIEND MESSAGE VIEWER ====================
function FriendMessage({ house, onClose }: { house: FriendHouse; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80" onClick={onClose}>
      <div className="pixel-border bg-gray-900 p-5 max-w-sm w-full mx-4 animate-popIn" onClick={e => e.stopPropagation()}>
        <h3 className="text-orange-400 text-sm text-center mb-3" style={{ fontFamily: "'Press Start 2P', monospace" }}>{house.name}</h3>
        <div className="pixel-border bg-gray-800 p-3 mb-3">
          <p className="text-white text-[10px] leading-relaxed" style={{ fontFamily: "'Press Start 2P', monospace" }}>{house.message}</p>
        </div>
        <div className="text-center">
          <button onClick={onClose} className="pixel-border bg-gray-800 px-4 py-2 text-[10px] text-white hover:bg-gray-700" style={{ fontFamily: "'Press Start 2P', monospace" }}>
            [ THANKS! ]
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== MAIN GAME ====================
export default function PixelRPG() {
  // Initialize state (no localStorage in initial render to avoid hydration mismatch)
  const [gameState, setGameState] = useState<GameState>({
    currentLocation: 'intro',
    quests: INITIAL_QUESTS,
    xp: 0,
    coins: 0,
    stars: 0,
    visitedLocations: [],
    unlockedPhotos: [],
    openedGifts: [],
    dialogueActive: false,
    currentDialogue: null,
    castleUnlocked: false,
    celebrationComplete: false,
    muted: true,
  });
  const [mounted, setMounted] = useState(false);

  const [memoryTrees, setMemoryTrees] = useState<MemoryTree[]>(MEMORY_TREES);
  const [friendHouses, setFriendHouses] = useState<FriendHouse[]>(FRIEND_HOUSES);
  const [gifts, setGifts] = useState<Gift[]>(GIFTS);
  const [showQuestLog, setShowQuestLog] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState<number | null>(null);
  const [viewingPhotoMsg, setViewingPhotoMsg] = useState('');
  const [viewingGift, setViewingGift] = useState<Gift | null>(null);
  const [viewingFriend, setViewingFriend] = useState<FriendHouse | null>(null);
  const [showCredits, setShowCredits] = useState(false);
  const [playerPos, setPlayerPos] = useState({ x: 50, y: 80 });

  // Load saved state on mount (after hydration to avoid mismatch)
  useEffect(() => {
    try {
      const saved = localStorage.getItem('birthdayRPGState');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.currentLocation !== 'intro') {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setGameState(parsed);
        }
      }
    } catch (e) { /* no saved state */ }
  }, []);

  // Save state
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (gameState.currentLocation !== 'intro') {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        try {
          localStorage.setItem('birthdayRPGState', JSON.stringify(gameState));
        } catch (e) { /* save failed */ }
      }, 500);
    }
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
  }, [gameState]);

  // Keyboard controls
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (gameState.dialogueActive) return;
      const step = 3;
      switch (e.key) {
        case 'ArrowUp': case 'w': case 'W':
          setPlayerPos(p => ({ ...p, y: Math.max(20, p.y - step) }));
          audio.stepSound();
          break;
        case 'ArrowDown': case 's': case 'S':
          setPlayerPos(p => ({ ...p, y: Math.min(85, p.y + step) }));
          audio.stepSound();
          break;
        case 'ArrowLeft': case 'a': case 'A':
          setPlayerPos(p => ({ ...p, x: Math.max(5, p.x - step) }));
          audio.stepSound();
          break;
        case 'ArrowRight': case 'd': case 'D':
          setPlayerPos(p => ({ ...p, x: Math.min(95, p.x + step) }));
          audio.stepSound();
          break;
        case 'm': case 'M':
          setShowMap(prev => !prev);
          break;
        case 'q': case 'Q':
          setShowQuestLog(prev => !prev);
          break;
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [gameState.dialogueActive]);

  const completeQuest = useCallback((questId: string) => {
    setGameState(prev => {
      const newQuests = prev.quests.map(q =>
        q.id === questId && !q.completed ? { ...q, completed: true } : q
      );
      const quest = prev.quests.find(q => q.id === questId);
      const xpGain = quest && !quest.completed ? quest.xp : 0;
      const coinsGain = quest && !quest.completed ? 25 : 0;
      const starsGain = quest && !quest.completed ? 1 : 0;

      if (xpGain > 0) audio.questComplete();

      const allOtherComplete = newQuests.filter(q => q.id !== 'reach_castle').every(q => q.completed);
      const castleUnlocked = prev.castleUnlocked || allOtherComplete;

      return {
        ...prev,
        quests: newQuests,
        xp: prev.xp + xpGain,
        coins: prev.coins + coinsGain,
        stars: prev.stars + starsGain,
        castleUnlocked,
      };
    });
  }, []);

  const startDialogue = useCallback((dialogue: DialogueData) => {
    audio.dialogueSound();
    setGameState(prev => ({
      ...prev,
      dialogueActive: true,
      currentDialogue: dialogue,
    }));
  }, []);

  const advanceDialogue = useCallback(() => {
    audio.dialogueSound();
    setGameState(prev => {
      if (!prev.currentDialogue) return prev;
      return {
        ...prev,
        currentDialogue: {
          ...prev.currentDialogue,
          currentLine: prev.currentDialogue.currentLine + 1,
        },
      };
    });
  }, []);

  const closeDialogue = useCallback(() => {
    setGameState(prev => ({
      ...prev,
      dialogueActive: false,
      currentDialogue: null,
    }));
  }, []);

  const handleStart = useCallback(() => {
    audio.setMuted(false);
    audio.coinSound();
    setGameState(prev => ({ ...prev, currentLocation: 'village', muted: false }));
    completeQuest('explore_village');
  }, [completeQuest]);

  const handleTreeClick = useCallback((tree: MemoryTree) => {
    if (!tree.revealed) {
      audio.chestSound();
      setMemoryTrees(prev => {
        const newTrees = prev.map(t => t.id === tree.id ? { ...t, revealed: true } : t);
        // Check forest quest completion
        if (newTrees.filter(t => t.revealed).length >= 3) {
          completeQuest('explore_forest');
        }
        return newTrees;
      });
      setGameState(prev => ({
        ...prev,
        unlockedPhotos: [...prev.unlockedPhotos, tree.photo],
        coins: prev.coins + 10,
        stars: prev.stars + 1,
      }));
    }
    setViewingPhoto(tree.photo);
    setViewingPhotoMsg(tree.message);
  }, [completeQuest]);

  const handleHouseClick = useCallback((house: FriendHouse) => {
    if (!house.visited) {
      audio.coinSound();
      setFriendHouses(prev => {
        const newHouses = prev.map(h => h.id === house.id ? { ...h, visited: true } : h);
        // Check town quest completion
        if (newHouses.filter(h => h.visited).length >= 3) {
          completeQuest('visit_town');
        }
        return newHouses;
      });
      setGameState(prev => ({
        ...prev,
        coins: prev.coins + 5,
        stars: prev.stars + 1,
      }));
    }
    setViewingFriend(house);
  }, [completeQuest]);

  const handleGiftClick = useCallback((gift: Gift) => {
    setViewingGift(gift);
  }, []);

  const handleGiftOpen = useCallback(() => {
    if (viewingGift && !viewingGift.opened) {
      audio.chestSound();
      setGifts(prev => {
        const newGifts = prev.map(g => g.id === viewingGift.id ? { ...g, opened: true } : g);
        // Check cave quest completion
        if (newGifts.filter(g => g.opened).length >= 2) {
          completeQuest('open_gifts');
        }
        return newGifts;
      });
      setGameState(prev => ({
        ...prev,
        openedGifts: prev.openedGifts.includes(viewingGift.id) ? prev.openedGifts : [...prev.openedGifts, viewingGift.id],
        coins: prev.coins + 50,
        stars: prev.stars + 2,
      }));
      setViewingGift({ ...viewingGift, opened: true });
    }
  }, [viewingGift, completeQuest]);

  // Mark village and mountain as complete when visited (via travel handler)
  const handleTravelWithQuests = useCallback((location: LocationId) => {
    audio.stepSound();
    setGameState(prev => {
      const newVisited = prev.visitedLocations.includes(location)
        ? prev.visitedLocations
        : [...prev.visitedLocations, location];
      let newState = { ...prev, currentLocation: location, visitedLocations: newVisited };

      // Complete location-specific quests
      if (location === 'village' && !prev.quests.find(q => q.id === 'explore_village')?.completed) {
        const newQuests = newState.quests.map(q => q.id === 'explore_village' ? { ...q, completed: true } : q);
        const xpGain = 50;
        audio.questComplete();
        newState = { ...newState, quests: newQuests, xp: newState.xp + xpGain, coins: newState.coins + 25, stars: newState.stars + 1 };
      }
      if (location === 'mountain' && !prev.quests.find(q => q.id === 'climb_mountain')?.completed) {
        const newQuests = newState.quests.map(q => q.id === 'climb_mountain' ? { ...q, completed: true } : q);
        const xpGain = 150;
        audio.questComplete();
        newState = { ...newState, quests: newQuests, xp: newState.xp + xpGain, coins: newState.coins + 25, stars: newState.stars + 1 };
      }

      return newState;
    });
    setShowMap(false);
    setPlayerPos({ x: 50, y: 80 });
  }, []);

  const handleMuteToggle = useCallback(() => {
    setGameState(prev => {
      const newMuted = !prev.muted;
      audio.setMuted(newMuted);
      return { ...prev, muted: newMuted };
    });
  }, []);

  const handleJoystick = useCallback((dir: string) => {
    const step = 5;
    switch (dir) {
      case 'up': setPlayerPos(p => ({ ...p, y: Math.max(20, p.y - step) })); break;
      case 'down': setPlayerPos(p => ({ ...p, y: Math.min(85, p.y + step) })); break;
      case 'left': setPlayerPos(p => ({ ...p, x: Math.max(5, p.x - step) })); break;
      case 'right': setPlayerPos(p => ({ ...p, x: Math.min(95, p.x + step) })); break;
    }
    audio.stepSound();
  }, []);

  const handleEnterCastle = useCallback(() => {
    if (gameState.castleUnlocked) {
      completeQuest('reach_castle');
      setGameState(prev => ({
        ...prev,
        currentLocation: 'celebration',
        celebrationComplete: true,
      }));
    }
  }, [gameState.castleUnlocked, completeQuest]);

  const renderLocation = () => {
    switch (gameState.currentLocation) {
      case 'intro':
        return <IntroScreen onStart={handleStart} />;
      case 'village':
        return <BirthdayVillage onStartDialogue={startDialogue} onExplore={() => setShowMap(true)} />;
      case 'forest':
        return <MemoryForest trees={memoryTrees} onTreeClick={handleTreeClick} onStartDialogue={startDialogue} />;
      case 'town':
        return <FriendshipTown houses={friendHouses} onHouseClick={handleHouseClick} onStartDialogue={startDialogue} />;
      case 'mountain':
        return <AchievementMountain onStartDialogue={startDialogue} />;
      case 'cave':
        return <GiftCaveScene gifts={gifts} onGiftClick={handleGiftClick} onStartDialogue={startDialogue} />;
      case 'castle':
        return <CastleLocked
          completedQuests={gameState.quests.filter(q => q.id !== 'reach_castle' && q.completed).length}
          totalQuests={gameState.quests.length}
          onEnter={handleEnterCastle}
        />;
      case 'celebration':
        return <CelebrationScene onCreditsRoll={() => setShowCredits(true)} />;
      default:
        return <IntroScreen onStart={handleStart} />;
    }
  };

  const showPlayer = gameState.currentLocation !== 'intro' && gameState.currentLocation !== 'celebration' && !showCredits;

  return (
    <div className="relative w-full h-screen overflow-hidden select-none" style={{ fontFamily: "'Press Start 2P', monospace" }}>
      {/* Scanlines */}
      <div className="scanlines absolute inset-0 z-[60] pointer-events-none" />

      {renderLocation()}

      {/* Player */}
      {showPlayer && (
        <div
          className="absolute z-30 transition-all duration-150"
          style={{
            left: `${playerPos.x}%`,
            top: `${playerPos.y}%`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <div className="text-3xl animate-idle">🧙</div>
          <div className="text-[6px] text-white text-center whitespace-nowrap" style={{ fontFamily: "'Press Start 2P', monospace" }}>
            Abdul R.
          </div>
        </div>
      )}

      {/* HUD */}
      {gameState.currentLocation !== 'intro' && !showCredits && (
        <HUD
          state={gameState}
          onQuestLog={() => setShowQuestLog(true)}
          onMuteToggle={handleMuteToggle}
          onMapOpen={() => setShowMap(true)}
        />
      )}

      {/* Joystick */}
      {showPlayer && <VirtualJoystick onDirection={handleJoystick} />}

      {/* Mobile travel button */}
      {showPlayer && (
        <div className="absolute bottom-6 right-4 z-40 md:hidden">
          <button
            onClick={() => setShowMap(true)}
            className="pixel-border bg-gray-900/80 p-2 text-[10px] text-white"
          >
            MAP
          </button>
        </div>
      )}

      {/* Dialogues */}
      {gameState.dialogueActive && gameState.currentDialogue && (
        <DialogueBox dialogue={gameState.currentDialogue} onAdvance={advanceDialogue} onClose={closeDialogue} />
      )}

      {/* Quest Log */}
      {showQuestLog && (
        <QuestLog quests={gameState.quests} xp={gameState.xp} coins={gameState.coins} stars={gameState.stars} onClose={() => setShowQuestLog(false)} />
      )}

      {/* World Map */}
      {showMap && (
        <WorldMap currentLocation={gameState.currentLocation} castleUnlocked={gameState.castleUnlocked} onTravel={handleTravelWithQuests} onClose={() => setShowMap(false)} />
      )}

      {/* Photo Viewer */}
      {viewingPhoto !== null && (
        <PhotoViewer photoIndex={viewingPhoto} message={viewingPhotoMsg} onClose={() => { setViewingPhoto(null); setViewingPhotoMsg(''); }} />
      )}

      {/* Gift Viewer */}
      {viewingGift && (
        <GiftChestViewer gift={viewingGift} onOpen={handleGiftOpen} onClose={() => setViewingGift(null)} />
      )}

      {/* Friend Message */}
      {viewingFriend && (
        <FriendMessage house={viewingFriend} onClose={() => setViewingFriend(null)} />
      )}

      {/* Credits */}
      {showCredits && <CreditsScene />}
    </div>
  );
}
