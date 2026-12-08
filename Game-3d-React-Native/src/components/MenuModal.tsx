import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { CarLivery, ControlMode, Difficulty, StageConfig, UserProfile } from '../types/game';
import { BIOMES, CAR_LIVERIES, DIFFICULTY_CONFIG, STAGES } from '../config/stages';
import { BOMB_CATALOG, GUN_CATALOG } from '../config/weapons';
import { getTranslations } from '../config/i18n';

interface MenuModalProps {
  user: UserProfile;
  language: string;
  difficulty: Difficulty;
  controlMode: ControlMode;
  livery: CarLivery;
  selectedStage: StageConfig;
  credits: number;
  ownedGuns: Set<string>;
  equippedGunId: string;
  bombAmmo: Record<string, number>;
  equippedBombId: string;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectControlMode: (m: ControlMode) => void;
  onSelectLivery: (l: CarLivery) => void;
  onSelectStage: (s: StageConfig) => void;
  onSelectOrBuyGun: (id: string) => void;
  onSelectOrBuyBomb: (id: string) => void;
  onStartRace: () => void;
  onLogout: () => void;
}

export const MenuModal: React.FC<MenuModalProps> = ({
  user,
  language,
  difficulty,
  controlMode,
  livery,
  selectedStage,
  credits,
  ownedGuns,
  equippedGunId,
  bombAmmo,
  equippedBombId,
  muted,
  onToggleMute,
  onOpenSettings,
  onSelectDifficulty,
  onSelectControlMode,
  onSelectLivery,
  onSelectStage,
  onSelectOrBuyGun,
  onSelectOrBuyBomb,
  onStartRace,
  onLogout,
}) => {
  const [shopTab, setShopTab] = useState<'guns' | 'bombs'>('guns');
  const t = getTranslations(language);

  return (
    <View style={styles.backdrop}>
      <ScrollView
        style={styles.card}
        contentContainerStyle={styles.cardContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header & Driver Bar */}
        <View style={styles.topRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>NO LIMITS • PURE ADRENALINE • 30 STAGES</Text>
          </View>
          <View style={styles.topActions}>
            <Pressable style={styles.settingsBtn} onPress={onToggleMute} accessibilityLabel="Toggle Sound">
              <Ionicons
                name={muted ? 'volume-mute' : 'volume-high'}
                size={14}
                color={muted ? '#fda4af' : '#86efac'}
              />
            </Pressable>
            <Pressable style={styles.settingsBtn} onPress={onOpenSettings} accessibilityLabel="Settings">
              <Ionicons name="settings-sharp" size={14} color="#38bdf8" />
            </Pressable>
            <Pressable style={styles.logoutBtn} onPress={onLogout}>
              <Ionicons name="log-out-outline" size={14} color="#fda4af" />
              <Text style={styles.logoutText}>{user.firstName}</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.title}>
          APEX <Text style={styles.titleAccent}>VELOCITY</Text>
        </Text>
        <Text style={styles.subtitle}>
          Own the asphalt, outgun the Dracula Bosses, and conquer 30 relentless circuits across 7 extreme worlds.
        </Text>

        {/* Difficulty & Control Mode */}
        <Text style={styles.sectionLabel}>{t.difficulty}</Text>
        <View style={styles.diffRow}>
          {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
            <Pressable
              key={d}
              style={[styles.diffBtn, difficulty === d && styles.diffBtnActive]}
              onPress={() => onSelectDifficulty(d)}
            >
              <Text style={[styles.diffText, difficulty === d && styles.diffTextActive]}>
                {DIFFICULTY_CONFIG[d].label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>{t.steering}</Text>
        <View style={styles.diffRow}>
          <Pressable
            style={[styles.diffBtn, controlMode === 'sensor' && styles.diffBtnActive]}
            onPress={() => onSelectControlMode('sensor')}
          >
            <Text style={[styles.diffText, controlMode === 'sensor' && styles.diffTextActive]}>
              📱 SENSOR (TILT)
            </Text>
          </Pressable>
          <Pressable
            style={[styles.diffBtn, controlMode === 'manual' && styles.diffBtnActive]}
            onPress={() => onSelectControlMode('manual')}
          >
            <Text style={[styles.diffText, controlMode === 'manual' && styles.diffTextActive]}>
              🎮 MANUAL (KEYS)
            </Text>
          </Pressable>
        </View>

        {/* Livery */}
        <Text style={styles.sectionLabel}>{t.livery}</Text>
        <View style={styles.liveryRow}>
          {CAR_LIVERIES.map((liv) => (
            <Pressable
              key={liv.id}
              style={[
                styles.swatch,
                { backgroundColor: liv.hex },
                livery.id === liv.id && styles.swatchActive,
              ]}
              onPress={() => onSelectLivery(liv)}
            />
          ))}
        </View>

        {/* Weapon Shop & Armory */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>
            {t.weaponShop} <Text style={styles.bossHint}>• For Boss level</Text>
          </Text>
          <View style={styles.creditsPill}>
            <Text style={styles.creditsText}>🪙 {credits} CR</Text>
          </View>
        </View>

        <View style={styles.tabRow}>
          <Pressable
            style={[styles.tabBtn, shopTab === 'guns' && styles.tabBtnActive]}
            onPress={() => setShopTab('guns')}
          >
            <Text style={[styles.tabText, shopTab === 'guns' && styles.tabTextActive]}>
              GUNS (UNLIMITED)
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tabBtn, shopTab === 'bombs' && styles.tabBtnActive]}
            onPress={() => setShopTab('bombs')}
          >
            <Text style={[styles.tabText, shopTab === 'bombs' && styles.tabTextActive]}>
              BOMBS (LIMITED)
            </Text>
          </Pressable>
        </View>

        <View style={styles.shopList}>
          {shopTab === 'guns'
            ? GUN_CATALOG.map((gun) => {
                const owned = ownedGuns.has(gun.id);
                const equipped = equippedGunId === gun.id;
                const canAfford = credits >= gun.price;
                return (
                  <Pressable
                    key={gun.id}
                    disabled={!owned && !canAfford}
                    style={[
                      styles.weaponRow,
                      equipped && styles.weaponRowEquipped,
                      !owned && !canAfford && styles.weaponRowDisabled,
                    ]}
                    onPress={() => onSelectOrBuyGun(gun.id)}
                  >
                    <View style={styles.weaponAvatar}>
                      <Ionicons name={gun.iconName as never} size={20} color={gun.accentHex} />
                    </View>
                    <View style={styles.weaponMeta}>
                      <Text style={styles.weaponName}>{gun.name}</Text>
                      <Text style={styles.weaponSub}>
                        {gun.category} • DMG {gun.damage}
                      </Text>
                    </View>
                    <View style={[styles.tagPill, equipped && styles.tagPillEquipped]}>
                      <Text style={[styles.tagText, equipped && styles.tagTextEquipped]}>
                        {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `${gun.price} CR`}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            : BOMB_CATALOG.map((bomb) => {
                const count = bombAmmo[bomb.id] ?? 0;
                const equipped = equippedBombId === bomb.id;
                const canAfford = credits >= bomb.price;
                return (
                  <Pressable
                    key={bomb.id}
                    disabled={count === 0 && !canAfford}
                    style={[
                      styles.weaponRow,
                      equipped && styles.weaponRowEquipped,
                      count === 0 && !canAfford && styles.weaponRowDisabled,
                    ]}
                    onPress={() => onSelectOrBuyBomb(bomb.id)}
                  >
                    <View style={styles.weaponAvatar}>
                      <Ionicons name={bomb.iconName as never} size={20} color={bomb.accentHex} />
                    </View>
                    <View style={styles.weaponMeta}>
                      <Text style={styles.weaponName}>
                        {bomb.name} (x{count})
                      </Text>
                      <Text style={styles.weaponSub}>
                        {bomb.category} • DMG {bomb.damage}
                      </Text>
                    </View>
                    <View style={[styles.tagPill, equipped && styles.tagPillEquipped]}>
                      <Text style={[styles.tagText, equipped && styles.tagTextEquipped]}>
                        {equipped || count === 0 ? `+${bomb.packSize} (${bomb.price} CR)` : `EQUIP (x${count})`}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
        </View>

        {/* 30-Stage Grid */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>{t.stageSelect}</Text>
          <Text style={styles.stageInfo}>
            S{selectedStage.id} • {BIOMES[selectedStage.biome].name}
          </Text>
        </View>

        <View style={styles.stageGrid}>
          {STAGES.map((st) => {
            const active = st.id === selectedStage.id;
            return (
              <Pressable
                key={st.id}
                style={[
                  styles.stageBtn,
                  st.isBoss && styles.stageBtnBoss,
                  active && (st.isBoss ? styles.stageBtnBossActive : styles.stageBtnActive),
                ]}
                onPress={() => onSelectStage(st)}
              >
                <Text style={styles.stageNum}>{st.id}</Text>
                {st.isBoss ? <Text style={styles.bossMini}>BOSS</Text> : null}
              </Pressable>
            );
          })}
        </View>

        <Pressable style={styles.startBtn} onPress={onStartRace}>
          <LinearGradient
            colors={selectedStage.isBoss ? ['#e11d48', '#991b1b'] : ['#0ea5e9', '#2563eb']}
            style={styles.startGrad}
          >
            <Text style={styles.startText}>
              {selectedStage.isBoss
                ? `CHALLENGE DRACULA ${selectedStage.bossName} (S${selectedStage.id})`
                : `${t.startStage} ${selectedStage.id}`}
            </Text>
          </LinearGradient>
        </Pressable>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(7, 13, 31, 0.72)',
    padding: 16,
    justifyContent: 'center',
  },
  card: {
    maxWidth: 460,
    width: '100%',
    maxHeight: '94%',
    backgroundColor: 'rgba(10, 15, 28, 0.92)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  cardContent: { padding: 18 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  badge: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  badgeText: { color: '#38bdf8', fontSize: 9.5, fontWeight: '800', letterSpacing: 0.8 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  settingsBtn: {
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    padding: 6,
    borderRadius: 8,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(244, 63, 94, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  logoutText: { color: '#fda4af', fontSize: 11, fontWeight: '700' },
  title: { fontSize: 28, fontWeight: '900', color: '#f8fafc' },
  titleAccent: { color: '#38bdf8' },
  credit: { fontSize: 12, color: '#94a3b8', marginTop: 2, marginBottom: 6 },
  creditName: {
    fontFamily: Platform.select({
      ios: 'Snell Roundhand',
      android: 'serif',
      web: "'Apple Chancery', 'Brush Script MT', 'Segoe Script', Georgia, serif",
    }),
    color: '#facc15',
    fontSize: 22,
    fontWeight: '800',
    fontStyle: 'italic',
    letterSpacing: 0.8,
    textShadowColor: 'rgba(250, 204, 21, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  subtitle: { fontSize: 12, color: '#94a3b8', lineHeight: 17, marginBottom: 12 },
  sectionLabel: { fontSize: 10, fontWeight: '800', color: '#94a3b8', letterSpacing: 0.9, marginBottom: 6 },
  bossHint: { color: '#fb7185', fontWeight: '800' },
  diffRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  diffBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
  },
  diffBtnActive: { backgroundColor: 'rgba(56, 189, 248, 0.22)', borderColor: '#38bdf8' },
  diffText: { color: '#94a3b8', fontSize: 11, fontWeight: '800' },
  diffTextActive: { color: '#fff' },
  liveryRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  swatch: { width: 32, height: 32, borderRadius: 9, borderWidth: 2, borderColor: 'rgba(255,255,255,0.2)' },
  swatchActive: { borderColor: '#fff', transform: [{ scale: 1.1 }] },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  creditsPill: {
    backgroundColor: 'rgba(250, 204, 21, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.4)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  creditsText: { color: '#facc15', fontSize: 11, fontWeight: '800' },
  tabRow: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  tabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: 'rgba(56, 189, 248, 0.2)', borderColor: '#38bdf8' },
  tabText: { color: '#94a3b8', fontSize: 10.5, fontWeight: '800' },
  tabTextActive: { color: '#fff' },
  shopList: { gap: 6, marginBottom: 14 },
  weaponRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  weaponRowEquipped: { borderColor: '#22c55e', backgroundColor: 'rgba(34, 197, 94, 0.14)' },
  weaponRowDisabled: { opacity: 0.48 },
  weaponAvatar: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weaponMeta: { flex: 1 },
  weaponName: { color: '#f8fafc', fontSize: 12.5, fontWeight: '800' },
  weaponSub: { color: '#94a3b8', fontSize: 10, fontWeight: '700' },
  tagPill: {
    backgroundColor: 'rgba(250, 204, 21, 0.18)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  tagPillEquipped: { backgroundColor: 'rgba(34, 197, 94, 0.25)' },
  tagText: { color: '#facc15', fontSize: 10, fontWeight: '800' },
  tagTextEquipped: { color: '#86efac' },
  stageInfo: { color: '#38bdf8', fontSize: 10.5, fontWeight: '700' },
  stageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  stageBtn: {
    width: '15%',
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
  },
  stageBtnBoss: { borderColor: 'rgba(244, 63, 94, 0.45)', backgroundColor: 'rgba(244, 63, 94, 0.12)' },
  stageBtnActive: { borderColor: '#38bdf8', backgroundColor: 'rgba(56, 189, 248, 0.25)' },
  stageBtnBossActive: { borderColor: '#f43f5e', backgroundColor: 'rgba(244, 63, 94, 0.35)' },
  stageNum: { color: '#f8fafc', fontSize: 12, fontWeight: '800' },
  bossMini: { color: '#fb7185', fontSize: 7.5, fontWeight: '900' },
  startBtn: { borderRadius: 12, overflow: 'hidden' },
  startGrad: { paddingVertical: 14, alignItems: 'center' },
  startText: { color: '#fff', fontSize: 13.5, fontWeight: '900', letterSpacing: 0.8 },
});
