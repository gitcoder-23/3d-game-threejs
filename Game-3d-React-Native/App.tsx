import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Accelerometer } from 'expo-sensors';
import type {
  ControlInputs,
  ControlMode,
  Difficulty,
  RaceResult,
  RaceTelemetry,
  ScreenRoute,
  StageConfig,
  UserProfile,
} from './src/types/game';
import { CAR_LIVERIES, STAGES } from './src/config/stages';
import { BOMB_CATALOG, GUN_CATALOG } from './src/config/weapons';
import {
  getActiveSession,
  loadPlayerProgress,
  logoutUser,
  savePlayerProgress,
} from './src/services/authStorage';
import { speakVictoryCheer } from './src/services/speechService';
import { SplashScreen } from './src/screens/SplashScreen';
import { AuthScreen } from './src/screens/AuthScreen';
import { RaceCanvas3D } from './src/components/RaceCanvas3D';
import { MenuModal } from './src/components/MenuModal';
import { RaceHUD } from './src/components/RaceHUD';
import { SettingsModal } from './src/components/SettingsModal';

const INITIAL_TELEMETRY: RaceTelemetry = {
  phase: 'COUNTDOWN',
  countdownText: '3',
  positionRank: 1,
  totalCars: 4,
  lap: 1,
  totalLaps: 2,
  raceTime: 0,
  bestLap: Infinity,
  speedKmh: 0,
  gear: 'N',
  nitroPct: 100,
  driftScore: 0,
  isDrifting: false,
  wrongWay: false,
  weather: 'clear',
  isBossStage: false,
  playerHp: 100,
  playerMaxHp: 100,
  bossHp: 180,
  bossMaxHp: 180,
  damageFlash: false,
  bombCooldownRatio: 0,
  minimapPoints: [],
  minimapCars: [],
};

export default function App(): React.ReactElement {
  const [route, setRoute] = useState<ScreenRoute>('SPLASH');
  const [user, setUser] = useState<UserProfile | null>(null);

  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [language, setLanguage] = useState('en');
  const [showSettings, setShowSettings] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [controlMode, setControlMode] = useState<ControlMode>('sensor');
  const [livery, setLivery] = useState(CAR_LIVERIES[0]);
  const [stage, setStage] = useState<StageConfig>(STAGES[0]);
  const [credits, setCredits] = useState(250);
  const [ownedGuns, setOwnedGuns] = useState<Set<string>>(() => new Set(['rusty_blaster']));
  const [equippedGunId, setEquippedGunId] = useState('rusty_blaster');
  const [bombAmmo, setBombAmmo] = useState<Record<string, number>>({
    frag_bomb: 2,
    cluster_mine: 0,
    emp_shock: 0,
    dragon_napalm: 0,
    nova_nuke: 0,
  });
  const [equippedBombId, setEquippedBombId] = useState('frag_bomb');

  const [telemetry, setTelemetry] = useState<RaceTelemetry>(INITIAL_TELEMETRY);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [result, setResult] = useState<RaceResult | null>(null);
  const [victoryAvatarIdx, setVictoryAvatarIdx] = useState(0);
  const [camTick, setCamTick] = useState(0);
  const [resetTick, setResetTick] = useState(0);

  const controlsRef = useRef<ControlInputs>({
    throttle: 0,
    brake: 0,
    steer: 0,
    drift: false,
    nitro: false,
    gun: false,
    bomb: false,
  });

  // Always lock to Landscape mode
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
  }, []);

  // Accelerometer tilt-to-steer when in Sensor Mode during Race
  useEffect(() => {
    if (route !== 'RACE' || controlMode !== 'sensor') return;

    let sub: { remove: () => void } | null = null;
    Accelerometer.isAvailableAsync()
      .then((available) => {
        if (!available) return;
        Accelerometer.setUpdateInterval(33);
        sub = Accelerometer.addListener(({ y }) => {
          // In landscape mode, tilting phone left/right changes y axis
          const deadzone = 0.06;
          if (Math.abs(y) < deadzone) {
            controlsRef.current.steer = 0;
          } else {
            const clamped = Math.max(-1, Math.min(1, y * 2.4));
            controlsRef.current.steer = clamped;
          }
        });
      })
      .catch(() => {});

    return () => {
      if (sub) sub.remove();
      controlsRef.current.steer = 0;
    };
  }, [route, controlMode]);

  const applyLoadedProgress = useCallback(async (u: UserProfile) => {
    const prog = await loadPlayerProgress(u.id);
    setCredits(prog.credits);
    setOwnedGuns(new Set(prog.ownedGuns));
    setEquippedGunId(prog.equippedGunId);
    setBombAmmo(prog.bombAmmo);
    setEquippedBombId(prog.equippedBombId);
  }, []);

  const handleSplashFinish = useCallback(async () => {
    const existing = await getActiveSession();
    if (existing) {
      setUser(existing);
      await applyLoadedProgress(existing);
      setRoute('MENU');
    } else {
      setRoute('AUTH');
    }
  }, [applyLoadedProgress]);

  // Persist credits & weapon inventory to SQLite whenever they change
  useEffect(() => {
    if (!user?.id) return;
    void savePlayerProgress(user.id, {
      credits,
      ownedGuns: Array.from(ownedGuns),
      equippedGunId,
      bombAmmo,
      equippedBombId,
    });
  }, [user, credits, ownedGuns, equippedGunId, bombAmmo, equippedBombId]);

  const handleSelectOrBuyGun = (id: string): void => {
    const gun = GUN_CATALOG.find((g) => g.id === id);
    if (!gun) return;
    if (ownedGuns.has(id)) {
      setEquippedGunId(id);
      return;
    }
    if (credits < gun.price) return;
    setCredits((c) => c - gun.price);
    setOwnedGuns((prev) => new Set(prev).add(id));
    setEquippedGunId(id);
  };

  const handleSelectOrBuyBomb = (id: string): void => {
    const bomb = BOMB_CATALOG.find((b) => b.id === id);
    if (!bomb) return;
    if ((bombAmmo[id] ?? 0) > 0 && equippedBombId !== id) {
      setEquippedBombId(id);
      return;
    }
    if (credits < bomb.price) return;
    setCredits((c) => c - bomb.price);
    setBombAmmo((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + bomb.packSize }));
    setEquippedBombId(id);
  };

  const handleRaceFinish = useCallback(
    (res: RaceResult) => {
      setResult(res);
      setCredits((c) => c + res.rewardCredits);
      if (res.passed) {
        setVictoryAvatarIdx((i) => i + 1);
        speakVictoryCheer(muted, language);
      }
    },
    [muted, language]
  );

  const equippedGun = GUN_CATALOG.find((g) => g.id === equippedGunId) ?? GUN_CATALOG[0];
  const equippedBomb = BOMB_CATALOG.find((b) => b.id === equippedBombId) ?? BOMB_CATALOG[0];

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={styles.root}>
        {route === 'SPLASH' ? (
          <SplashScreen onFinish={handleSplashFinish} />
        ) : route === 'AUTH' ? (
          <AuthScreen
            onAuthenticated={async (u) => {
              setUser(u);
              await applyLoadedProgress(u);
              setRoute('MENU');
            }}
          />
        ) : (
          <>
            <RaceCanvas3D
              mode={route === 'MENU' ? 'SHOWCASE' : 'RACE'}
              stage={stage}
              difficulty={difficulty}
              livery={livery}
              equippedGun={equippedGun}
              equippedBomb={equippedBomb}
              bombAmmo={bombAmmo[equippedBombId] ?? 0}
              paused={paused || showSettings}
              cameraToggleTick={camTick}
              resetTick={resetTick}
              controlsRef={controlsRef}
              onTelemetry={setTelemetry}
              onCoinCollect={(amt) => setCredits((c) => c + amt)}
              onBombConsumed={() =>
                setBombAmmo((prev) => ({
                  ...prev,
                  [equippedBombId]: Math.max(0, (prev[equippedBombId] ?? 0) - 1),
                }))
              }
              onRaceFinish={handleRaceFinish}
            />

            {route === 'MENU' && user ? (
              <MenuModal
                user={user}
                language={language}
                difficulty={difficulty}
                controlMode={controlMode}
                livery={livery}
                selectedStage={stage}
                credits={credits}
                ownedGuns={ownedGuns}
                equippedGunId={equippedGunId}
                bombAmmo={bombAmmo}
                equippedBombId={equippedBombId}
                muted={muted}
                onToggleMute={() => setMuted((m) => !m)}
                onOpenSettings={() => setShowSettings(true)}
                onSelectDifficulty={setDifficulty}
                onSelectControlMode={setControlMode}
                onSelectLivery={setLivery}
                onSelectStage={setStage}
                onSelectOrBuyGun={handleSelectOrBuyGun}
                onSelectOrBuyBomb={handleSelectOrBuyBomb}
                onStartRace={() => {
                  setResult(null);
                  setPaused(false);
                  setRoute('RACE');
                }}
                onLogout={() => setShowLogoutConfirm(true)}
              />
            ) : null}

            {route === 'RACE' ? (
              <RaceHUD
                stage={stage}
                telemetry={telemetry}
                language={language}
                controlMode={controlMode}
                credits={credits}
                bombAmmo={bombAmmo[equippedBombId] ?? 0}
                muted={muted}
                paused={paused}
                result={result}
                victoryAvatarIdx={victoryAvatarIdx}
                controlsRef={controlsRef}
                onOpenSettings={() => setShowSettings(true)}
                onToggleControlMode={() =>
                  setControlMode((m) => (m === 'sensor' ? 'manual' : 'sensor'))
                }
                onToggleCamera={() => setCamTick((t) => t + 1)}
                onToggleMute={() => setMuted((m) => !m)}
                onTogglePause={() => setPaused((p) => !p)}
                onRetry={() => {
                  setResult(null);
                  setPaused(false);
                  setResetTick((t) => t + 1);
                  setStage((s) => ({ ...s }));
                }}
                onNextStage={() => {
                  const next = STAGES[Math.min(STAGES.length - 1, stage.id)];
                  setResult(null);
                  setPaused(false);
                  setStage(next);
                }}
                onExitMenu={() => {
                  setResult(null);
                  setPaused(false);
                  setRoute('MENU');
                }}
              />
            ) : null}

            {route === 'MENU' && showLogoutConfirm ? (
              <View style={styles.logoutBackdrop}>
                <View style={styles.logoutCard}>
                  <Text style={styles.logoutBadge}>DRIVER SESSION</Text>
                  <Text style={styles.logoutTitle}>Do you want to logout?</Text>
                  <Text style={styles.logoutSub}>You will return to the Driver License login screen.</Text>
                  <View style={styles.logoutActions}>
                    <Pressable style={styles.logoutCancelBtn} onPress={() => setShowLogoutConfirm(false)}>
                      <Text style={styles.logoutBtnText}>CANCEL</Text>
                    </Pressable>
                    <Pressable
                      style={styles.logoutConfirmBtn}
                      onPress={async () => {
                        setShowLogoutConfirm(false);
                        await logoutUser();
                        setUser(null);
                        setRoute('AUTH');
                      }}
                    >
                      <Text style={styles.logoutBtnText}>LOGOUT</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}

            {(route === 'MENU' || route === 'RACE') && showSettings ? (
              <SettingsModal
                language={language}
                controlMode={controlMode}
                muted={muted}
                onToggleMute={() => setMuted((m) => !m)}
                onSelectControlMode={setControlMode}
                onSelectLanguage={setLanguage}
                onClose={() => setShowSettings(false)}
              />
            ) : null}
          </>
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#050914' },
  logoutBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 9, 20, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    zIndex: 50,
  },
  logoutCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: 'rgba(10, 15, 28, 0.96)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    padding: 22,
    alignItems: 'center',
  },
  logoutBadge: { color: '#38bdf8', fontSize: 10, fontWeight: '800', letterSpacing: 1.2, marginBottom: 8 },
  logoutTitle: { color: '#f8fafc', fontSize: 20, fontWeight: '900', textAlign: 'center', marginBottom: 6 },
  logoutSub: { color: '#94a3b8', fontSize: 12, textAlign: 'center', marginBottom: 18 },
  logoutActions: { flexDirection: 'row', gap: 10, width: '100%' },
  logoutCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
  },
  logoutConfirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: '#e11d48',
    alignItems: 'center',
  },
  logoutBtnText: { color: '#fff', fontSize: 12.5, fontWeight: '800', letterSpacing: 0.6 },
});
