import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ControlInputs, ControlMode, RaceResult, RaceTelemetry, StageConfig } from '../types/game';
import { BIOMES } from '../config/stages';
import { VICTORY_AVATARS } from '../config/avatars';
import { getLanguageOption, getTranslations } from '../config/i18n';

interface RaceHUDProps {
  stage: StageConfig;
  telemetry: RaceTelemetry;
  language: string;
  controlMode: ControlMode;
  credits: number;
  bombAmmo: number;
  muted: boolean;
  paused: boolean;
  result: RaceResult | null;
  victoryAvatarIdx: number;
  controlsRef: React.MutableRefObject<ControlInputs>;
  onOpenSettings: () => void;
  onToggleControlMode: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRetry: () => void;
  onNextStage: () => void;
  onExitMenu: () => void;
}

const WEATHER_LABELS = {
  clear: '☀ CLEAR SKY',
  rain: '🌧 RAINSTORM',
  snow: '❄ SNOWFALL',
  breeze: '🍂 AUTUMN BREEZE',
};

function formatTime(sec: number): string {
  if (!sec || sec < 0 || !Number.isFinite(sec)) return '--:--.--';
  const m = Math.floor(sec / 60);
  const rem = sec % 60;
  const w = Math.floor(rem);
  const c = Math.floor((rem - w) * 100);
  return `${String(m).padStart(2, '0')}:${String(w).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

export const RaceHUD: React.FC<RaceHUDProps> = ({
  stage,
  telemetry,
  language,
  controlMode,
  credits,
  bombAmmo,
  muted,
  paused,
  result,
  victoryAvatarIdx,
  controlsRef,
  onOpenSettings,
  onToggleControlMode,
  onToggleCamera,
  onToggleMute,
  onTogglePause,
  onRetry,
  onNextStage,
  onExitMenu,
}) => {
  const t = getTranslations(language);
  const setCtrl = (patch: Partial<ControlInputs>): void => {
    Object.assign(controlsRef.current, patch);
  };

  return (
    <View style={styles.root} pointerEvents="box-none">
      {telemetry.damageFlash ? <View style={styles.damageFlash} pointerEvents="none" /> : null}

      {/* Top Row */}
      <View style={styles.topRow} pointerEvents="box-none">
        <View style={styles.leftStack}>
          <View style={styles.bannerRow}>
            <View style={[styles.pill, stage.isBoss && styles.pillBoss]}>
              <Text style={styles.pillText}>
                {stage.isBoss ? `DRACULA S${stage.id}/30` : `STAGE ${stage.id}/30`} • {BIOMES[stage.biome].name}
              </Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{WEATHER_LABELS[telemetry.weather]}</Text>
            </View>
            <View style={[styles.pill, styles.coinPill]}>
              <Text style={styles.coinText}>🪙 {credits} CR</Text>
            </View>
          </View>

          <View style={styles.telemetryCard}>
            <Text style={styles.posNum}>
              {telemetry.positionRank}
              <Text style={styles.posSub}>/{telemetry.totalCars}</Text>
            </Text>
            <View style={styles.vDivider} />
            <View>
              <Text style={styles.microLabel}>{t.lap}</Text>
              <Text style={styles.valText}>
                {Math.min(telemetry.lap, telemetry.totalLaps)}/{telemetry.totalLaps}
              </Text>
            </View>
            <View style={styles.vDivider} />
            <View>
              <Text style={styles.microLabel}>{t.time}</Text>
              <Text style={styles.valText}>{formatTime(telemetry.raceTime)}</Text>
            </View>
          </View>
        </View>

        {/* Top Right: Actions + Minimap + Speedometer below Minimap */}
        <View style={styles.rightStack}>
          <View style={styles.actionBtns}>
            <Pressable style={styles.iconBtn} onPress={onToggleControlMode}>
              <Text style={styles.iconBtnText}>{controlMode === 'sensor' ? 'TILT' : 'KEYS'}</Text>
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={onToggleCamera}>
              <Text style={styles.iconBtnText}>CAM</Text>
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={onToggleMute}>
              <Text style={styles.iconBtnText}>{muted ? 'OFF' : 'SFX'}</Text>
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={onOpenSettings} accessibilityLabel="Race Settings">
              <Ionicons name="settings-sharp" size={13} color="#38bdf8" />
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={onTogglePause}>
              <Text style={styles.iconBtnText}>II</Text>
            </Pressable>
          </View>

          {/* Minimap */}
          <View style={styles.minimapBox}>
            {telemetry.minimapPoints.map((pt, i) => (
              <View key={i} style={[styles.mapDot, { left: pt.x, top: pt.y }]} />
            ))}
            {telemetry.minimapCars.map((c, i) => (
              <View
                key={i}
                style={[
                  styles.carDot,
                  {
                    left: c.x - 3,
                    top: c.y - 3,
                    backgroundColor: c.isPlayer ? '#38bdf8' : '#f43f5e',
                  },
                ]}
              />
            ))}
          </View>

          {/* Speedometer & Nitro directly below Route Minimap */}
          <View style={styles.speedCard}>
            <View style={styles.speedTop}>
              <Text style={styles.speedNum}>{telemetry.speedKmh}</Text>
              <View style={styles.gearBox}>
                <Text style={styles.gearText}>{telemetry.gear}</Text>
              </View>
            </View>
            <Text style={styles.speedUnit}>KM/H • NITRO {telemetry.nitroPct}%</Text>
            <View style={styles.nitroTrack}>
              <View style={[styles.nitroFill, { width: `${telemetry.nitroPct}%` }]} />
            </View>
          </View>
        </View>
      </View>

      {/* Boss Combat HP Bars */}
      {telemetry.isBossStage ? (
        <View style={styles.bossHud} pointerEvents="none">
          <View style={styles.hpCol}>
            <Text style={styles.hpLabel}>PLAYER HULL</Text>
            <View style={styles.hpTrack}>
              <View
                style={[
                  styles.hpFillPlayer,
                  { width: `${Math.max(0, (telemetry.playerHp / telemetry.playerMaxHp) * 100)}%` },
                ]}
              />
            </View>
          </View>
          <Text style={styles.vsText}>VS</Text>
          <View style={styles.hpCol}>
            <Text style={[styles.hpLabel, { color: '#fb7185', textAlign: 'right' }]}>
              DRACULA {telemetry.bossName}
            </Text>
            <View style={styles.hpTrack}>
              <View
                style={[
                  styles.hpFillBoss,
                  { width: `${Math.max(0, (telemetry.bossHp / telemetry.bossMaxHp) * 100)}%` },
                ]}
              />
            </View>
          </View>
        </View>
      ) : null}

      {/* Countdown */}
      {telemetry.countdownText ? (
        <View style={styles.centerOverlay} pointerEvents="none">
          <Text style={styles.countdownText}>{telemetry.countdownText}</Text>
        </View>
      ) : null}

      {/* Bottom Controls: Left = Action Icons, Right = Circular D-Pad */}
      <View style={styles.bottomControls} pointerEvents="box-none">
        <View style={styles.leftActionsGrid}>
          <Pressable
            style={[styles.actionPad, { borderColor: '#22c55e' }]}
            onPressIn={() => setCtrl({ throttle: 1 })}
            onPressOut={() => setCtrl({ throttle: 0 })}
          >
            <Ionicons name="arrow-up-circle" size={18} color="#86efac" />
            <Text style={styles.padLabel}>GAS</Text>
          </Pressable>
          <Pressable
            style={[styles.actionPad, { borderColor: '#38bdf8' }]}
            onPressIn={() => setCtrl({ nitro: true })}
            onPressOut={() => setCtrl({ nitro: false })}
          >
            <Ionicons name="flame" size={18} color="#7dd3fc" />
            <Text style={styles.padLabel}>NITRO</Text>
          </Pressable>
          <Pressable
            style={[styles.actionPad, { borderColor: '#f59e0b' }]}
            onPressIn={() => setCtrl({ drift: true })}
            onPressOut={() => setCtrl({ drift: false })}
          >
            <Ionicons name="trending-up" size={18} color="#fcd34d" />
            <Text style={styles.padLabel}>DRIFT</Text>
          </Pressable>
          <Pressable
            style={[styles.actionPad, { borderColor: '#a855f7' }]}
            onPressIn={() => setCtrl({ throttle: 1, nitro: true })}
            onPressOut={() => setCtrl({ throttle: 0, nitro: false })}
          >
            <Ionicons name="flash" size={18} color="#d8b4fe" />
            <Text style={styles.padLabel}>FAST</Text>
          </Pressable>
          <Pressable
            style={[styles.actionPad, { borderColor: '#f43f5e' }]}
            onPressIn={() => setCtrl({ gun: true })}
            onPressOut={() => setCtrl({ gun: false })}
          >
            <Ionicons name="radio-button-on" size={18} color="#fda4af" />
            <Text style={styles.padLabel}>GUN</Text>
          </Pressable>
          <Pressable
            style={[
              styles.actionPad,
              { borderColor: '#f97316' },
              (bombAmmo <= 0 || telemetry.bombCooldownRatio > 0) && { opacity: 0.45 },
            ]}
            onPressIn={() => setCtrl({ bomb: true })}
            onPressOut={() => setCtrl({ bomb: false })}
          >
            <Ionicons name="nuclear" size={18} color="#fdba74" />
            <Text style={styles.padLabel}>BOMB x{bombAmmo}</Text>
          </Pressable>
        </View>

        {/* Right Side: Circular D-Pad in Manual Mode, or Tilt Indicator + Brake in Sensor Mode */}
        {controlMode === 'manual' ? (
          <View style={styles.dpadCircle}>
            <Pressable
              style={[styles.dpadBtn, styles.dpadUp]}
              onPressIn={() => setCtrl({ throttle: 1 })}
              onPressOut={() => setCtrl({ throttle: 0 })}
            >
              <Text style={styles.dpadArrow}>▲</Text>
            </Pressable>
            <Pressable
              style={[styles.dpadBtn, styles.dpadLeft]}
              onPressIn={() => setCtrl({ steer: 1 })}
              onPressOut={() => setCtrl({ steer: 0 })}
            >
              <Text style={styles.dpadArrow}>◀</Text>
            </Pressable>
            <Pressable
              style={[styles.dpadBtn, styles.dpadRight]}
              onPressIn={() => setCtrl({ steer: -1 })}
              onPressOut={() => setCtrl({ steer: 0 })}
            >
              <Text style={styles.dpadArrow}>▶</Text>
            </Pressable>
            <Pressable
              style={[styles.dpadBtn, styles.dpadDown]}
              onPressIn={() => setCtrl({ brake: 1 })}
              onPressOut={() => setCtrl({ brake: 0 })}
            >
              <Text style={styles.dpadArrow}>▼</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.sensorRightWrap}>
            <View style={styles.sensorBadge}>
              <Ionicons name="phone-landscape-outline" size={16} color="#38bdf8" />
              <Text style={styles.sensorText}>TILT ◀ ▶</Text>
            </View>
            <Pressable
              style={[styles.actionPad, { borderColor: '#f43f5e', width: 68, height: 68, borderRadius: 34 }]}
              onPressIn={() => setCtrl({ brake: 1 })}
              onPressOut={() => setCtrl({ brake: 0 })}
            >
              <Ionicons name="caret-down-circle" size={22} color="#fda4af" />
              <Text style={styles.padLabel}>BRAKE</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Pause Modal */}
      {paused ? (
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t.paused}</Text>
            <Pressable style={styles.modalPrimaryBtn} onPress={onTogglePause}>
              <Text style={styles.modalBtnText}>{t.resume}</Text>
            </Pressable>
            <Pressable style={styles.modalSecondaryBtn} onPress={onRetry}>
              <Text style={styles.modalBtnText}>{t.restart}</Text>
            </Pressable>
            <Pressable style={styles.modalSecondaryBtn} onPress={onExitMenu}>
              <Text style={styles.modalBtnText}>{t.mainMenu}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Results & Victory Lady Modal */}
      {result ? (
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {result.passed ? (
              <View style={styles.hostessCard}>
                <Image
                  source={VICTORY_AVATARS[victoryAvatarIdx % VICTORY_AVATARS.length]}
                  style={styles.hostessImg}
                />
                <View style={styles.hostessTextCol}>
                  <Text style={styles.hostessTag}>RACE HOSTESS</Text>
                  <Text style={styles.hostessQuote}>"{getLanguageOption(language).victoryQuote}"</Text>
                </View>
              </View>
            ) : null}

            <Text style={styles.resultBadge}>
              {result.passed ? `STAGE ${stage.id} CLEAR` : 'TRY AGAIN'} • +{result.rewardCredits} CR
            </Text>
            <Text style={styles.modalTitle}>
              {result.reason === 'boss_destroyed'
                ? `DRACULA ${stage.bossName} DESTROYED!`
                : result.reason === 'player_wrecked'
                  ? 'WRECKED BY DRACULA!'
                  : result.passed
                    ? `${result.rank === 1 ? '1ST' : '2ND'} PLACE VICTORY!`
                    : `FINISHED #${result.rank}`}
            </Text>

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.microLabel}>TIME</Text>
                <Text style={styles.valText}>{formatTime(result.totalTime)}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.microLabel}>TOP SPEED</Text>
                <Text style={styles.valText}>{Math.round(result.topSpeedKmh)} KM/H</Text>
              </View>
            </View>

            {result.passed && stage.id < 30 ? (
              <Pressable style={styles.modalPrimaryBtn} onPress={onNextStage}>
                <Text style={styles.modalBtnText}>{t.nextStage} ▶</Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.modalSecondaryBtn} onPress={onRetry}>
              <Text style={styles.modalBtnText}>{t.retryStage}</Text>
            </Pressable>
            <Pressable style={styles.modalSecondaryBtn} onPress={onExitMenu}>
              <Text style={styles.modalBtnText}>{t.mainMenu}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, padding: 14, justifyContent: 'space-between' },
  damageFlash: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(220, 38, 38, 0.35)' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  leftStack: { gap: 6, maxWidth: '58%' },
  bannerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  pill: {
    backgroundColor: 'rgba(10,15,28,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  pillBoss: { borderColor: '#f43f5e', backgroundColor: 'rgba(69,10,26,0.84)' },
  pillText: { color: '#e2e8f0', fontSize: 10, fontWeight: '800' },
  coinPill: { borderColor: 'rgba(250,204,21,0.45)', backgroundColor: 'rgba(250,204,21,0.14)' },
  coinText: { color: '#facc15', fontSize: 10.5, fontWeight: '800' },
  telemetryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(10,15,28,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  posNum: { color: '#38bdf8', fontSize: 22, fontWeight: '900' },
  posSub: { color: '#94a3b8', fontSize: 12 },
  vDivider: { width: 1, height: 24, backgroundColor: 'rgba(255,255,255,0.14)' },
  microLabel: { color: '#94a3b8', fontSize: 9, fontWeight: '800' },
  valText: { color: '#f8fafc', fontSize: 13, fontWeight: '800' },
  rightStack: { alignItems: 'flex-end', gap: 6 },
  actionBtns: { flexDirection: 'row', gap: 5 },
  iconBtn: {
    backgroundColor: 'rgba(10,15,28,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  iconBtnText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  minimapBox: {
    width: 100,
    height: 100,
    backgroundColor: 'rgba(10,15,28,0.78)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    position: 'relative',
  },
  mapDot: { position: 'absolute', width: 3, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  carDot: { position: 'absolute', width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderColor: '#fff' },
  speedCard: {
    width: 120,
    backgroundColor: 'rgba(10,15,28,0.78)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    padding: 8,
  },
  speedTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  speedNum: { color: '#fff', fontSize: 22, fontWeight: '900' },
  gearBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: 'rgba(56,189,248,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearText: { color: '#38bdf8', fontSize: 11, fontWeight: '900' },
  speedUnit: { color: '#94a3b8', fontSize: 8.5, fontWeight: '800', marginBottom: 4 },
  nitroTrack: { height: 5, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 99, overflow: 'hidden' },
  nitroFill: { height: '100%', backgroundColor: '#38bdf8' },
  bossHud: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15,10,20,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.5)',
    padding: 8,
    borderRadius: 12,
    alignSelf: 'center',
    width: '92%',
    maxWidth: 420,
  },
  hpCol: { flex: 1, gap: 3 },
  hpLabel: { color: '#38bdf8', fontSize: 9.5, fontWeight: '800' },
  hpTrack: { height: 7, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 99, overflow: 'hidden' },
  hpFillPlayer: { height: '100%', backgroundColor: '#22c55e' },
  hpFillBoss: { height: '100%', backgroundColor: '#e11d48' },
  vsText: { color: '#facc15', fontSize: 11, fontWeight: '900' },
  centerOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  countdownText: { color: '#fff', fontSize: 72, fontWeight: '900' },
  bottomControls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  leftActionsGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 174, gap: 6 },
  actionPad: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(15,23,42,0.82)',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  padLabel: { color: '#fff', fontSize: 8.5, fontWeight: '800', marginTop: 1 },
  dpadCircle: {
    width: 142,
    height: 142,
    borderRadius: 71,
    backgroundColor: 'rgba(10,15,28,0.68)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.18)',
    position: 'relative',
  },
  dpadBtn: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(15,23,42,0.9)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpadUp: { top: 6, left: 49 },
  dpadDown: { bottom: 6, left: 49 },
  dpadLeft: { left: 6, top: 49 },
  dpadRight: { right: 6, top: 49 },
  dpadArrow: { color: '#fff', fontSize: 16, fontWeight: '900' },
  sensorRightWrap: { alignItems: 'flex-end', gap: 8 },
  sensorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(10,15,28,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  sensorText: { color: '#bae6fd', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(7,13,31,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: 'rgba(10,15,28,0.94)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    padding: 20,
    gap: 10,
  },
  hostessCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(56,189,248,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.45)',
    borderRadius: 14,
    padding: 10,
  },
  hostessImg: { width: 68, height: 68, borderRadius: 34, borderWidth: 2, borderColor: '#f43f5e' },
  hostessTextCol: { flex: 1 },
  hostessTag: { color: '#38bdf8', fontSize: 9.5, fontWeight: '800', letterSpacing: 1 },
  hostessQuote: { color: '#fff', fontSize: 15, fontWeight: '900', marginTop: 2 },
  resultBadge: { color: '#facc15', fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  modalTitle: { color: '#fff', fontSize: 22, fontWeight: '900' },
  statsRow: { flexDirection: 'row', gap: 10, marginVertical: 4 },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
    padding: 10,
  },
  modalPrimaryBtn: {
    backgroundColor: '#0ea5e9',
    paddingVertical: 13,
    borderRadius: 11,
    alignItems: 'center',
  },
  modalSecondaryBtn: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingVertical: 12,
    borderRadius: 11,
    alignItems: 'center',
  },
  modalBtnText: { color: '#fff', fontSize: 13, fontWeight: '800', letterSpacing: 0.6 },
});
