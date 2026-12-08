import React, { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ControlMode } from '../types/game';
import { WORLD_LANGUAGES, getTranslations } from '../config/i18n';

interface SettingsModalProps {
  language: string;
  controlMode: ControlMode;
  muted: boolean;
  onToggleMute: () => void;
  onSelectControlMode: (mode: ControlMode) => void;
  onSelectLanguage: (code: string) => void;
  onClose: () => void;
}

const CAREER_HISTORY = [
  { role: 'Assistant Manager', company: 'PwC', period: 'Present', current: true },
  { role: 'Specialist - Software Engineer', company: 'LTM (LTIMindtree)', period: 'Previous', current: false },
  { role: 'Software Engineer', company: 'Capital Numbers', period: 'Previous', current: false },
  { role: 'Software Engineer', company: 'Clixlogic', period: 'Previous', current: false },
];

const QUALIFICATIONS = [
  'B.Tech in Electronics & Communication Engineering from IEM Kolkata',
  '7+ Years in Full-Stack Web, Mobile App & 3D Game Development',
  'AI & Agentic Systems Engineering (LLMs, Autonomous AI Agents, Prompt Engineering)',
  'Database Architecture & Optimization (MySQL, PostgreSQL, MongoDB, SQLite)',
  'Enterprise Architecture & Cloud Advisory (React, Node.js, TypeScript)',
  'Cross-Platform Mobile Engineering (React Native, Expo, Sensors)',
  'Real-Time 3D Graphics & Physics (Three.js, WebGL, Expo GL)',
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  language,
  controlMode,
  muted,
  onToggleMute,
  onSelectControlMode,
  onSelectLanguage,
  onClose,
}) => {
  const [tab, setTab] = useState<'language' | 'developer'>('language');
  const t = getTranslations(language);

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Ionicons name="settings-sharp" size={20} color="#38bdf8" />
            <Text style={styles.title}>{t.settings}</Text>
          </View>
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={20} color="#f8fafc" />
          </Pressable>
        </View>

        <View style={styles.tabRow}>
          <Pressable
            style={[styles.tabBtn, tab === 'language' && styles.tabBtnActive]}
            onPress={() => setTab('language')}
          >
            <Ionicons name="globe-outline" size={16} color={tab === 'language' ? '#fff' : '#94a3b8'} />
            <Text style={[styles.tabText, tab === 'language' && styles.tabTextActive]}>
              {t.languageTitle} ({WORLD_LANGUAGES.length})
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tabBtn, tab === 'developer' && styles.tabBtnActive]}
            onPress={() => setTab('developer')}
          >
            <Ionicons name="person-outline" size={16} color={tab === 'developer' ? '#fff' : '#94a3b8'} />
            <Text style={[styles.tabText, tab === 'developer' && styles.tabTextActive]}>
              {t.developerInfo}
            </Text>
          </Pressable>
        </View>

        <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
          {/* Driving Mode & Sound Switcher */}
          <View style={styles.modeSection}>
            <Text style={styles.subHeading}>{t.steering} &amp; {t.gameAudio}</Text>
            <View style={styles.tabRow}>
              <Pressable
                style={[styles.tabBtn, controlMode === 'sensor' && styles.tabBtnActive]}
                onPress={() => onSelectControlMode('sensor')}
              >
                <Ionicons name="phone-landscape-outline" size={15} color={controlMode === 'sensor' ? '#fff' : '#94a3b8'} />
                <Text style={[styles.tabText, controlMode === 'sensor' && styles.tabTextActive]}>
                  {t.sensorTilt}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tabBtn, controlMode === 'manual' && styles.tabBtnActive]}
                onPress={() => onSelectControlMode('manual')}
              >
                <Ionicons name="game-controller-outline" size={15} color={controlMode === 'manual' ? '#fff' : '#94a3b8'} />
                <Text style={[styles.tabText, controlMode === 'manual' && styles.tabTextActive]}>
                  {t.manualKeys}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tabBtn, !muted && styles.tabBtnSoundOn]}
                onPress={onToggleMute}
              >
                <Ionicons
                  name={muted ? 'volume-mute' : 'volume-high'}
                  size={15}
                  color={muted ? '#fda4af' : '#86efac'}
                />
                <Text style={[styles.tabText, !muted && { color: '#86efac' }]}>
                  {muted ? t.soundOff : t.soundOn}
                </Text>
              </Pressable>
            </View>
          </View>

          {tab === 'language' ? (
            <View style={styles.langGrid}>
              {WORLD_LANGUAGES.map((lang) => {
                const active = lang.code === language;
                return (
                  <Pressable
                    key={lang.code}
                    style={[styles.langCard, active && styles.langCardActive]}
                    onPress={() => onSelectLanguage(lang.code)}
                  >
                    <Text style={styles.langFlag}>{lang.flag}</Text>
                    <View style={styles.langMeta}>
                      <Text style={styles.langNative}>{lang.nativeName}</Text>
                      <Text style={styles.langName}>{lang.name}</Text>
                    </View>
                    {active ? <Ionicons name="checkmark-circle" size={18} color="#22c55e" /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View style={styles.devWrap}>
              <View style={styles.devHero}>
                <View style={styles.devAvatar}>
                  <Ionicons name="code-slash" size={28} color="#38bdf8" />
                </View>
                <View style={styles.devHeroMeta}>
                  <Text style={styles.devLabel}>LEAD ARCHITECT &amp; DEVELOPER</Text>
                  <Text style={styles.devName}>
                    {[
                      { ch: 'P', col: '#facc15' },
                      { ch: 'r', col: '#fbbf24' },
                      { ch: 'a', col: '#fb923c' },
                      { ch: 'b', col: '#f472b6' },
                      { ch: 'h', col: '#c084fc' },
                      { ch: 'a', col: '#60a5fa' },
                      { ch: 't', col: '#38bdf8' },
                    ].map((item, i) => (
                      <Text key={i} style={{ color: item.col }}>
                        {item.ch}
                      </Text>
                    ))}
                  </Text>
                  <Text style={styles.devExp}>
                    7+ Years Experience • Full-Stack Web, Mobile &amp; 3D Game Development
                  </Text>
                </View>
              </View>

              <Text style={styles.subHeading}>CAREER TIMELINE</Text>
              <View style={styles.timeline}>
                {CAREER_HISTORY.map((item, idx) => (
                  <View key={item.company} style={styles.timelineItem}>
                    <View style={[styles.dot, item.current && styles.dotCurrent]} />
                    <View style={styles.timelineContent}>
                      <View style={styles.timelineTop}>
                        <Text style={styles.companyName}>
                          {idx + 1}. {item.company}
                        </Text>
                        {item.current ? (
                          <View style={styles.presentBadge}>
                            <Text style={styles.presentText}>PRESENT</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.roleText}>{item.role}</Text>
                    </View>
                  </View>
                ))}
              </View>

              <Text style={styles.subHeading}>FEATURED AI PROJECT</Text>
              <Pressable
                style={styles.aiProjectCard}
                onPress={() => {
                  void Linking.openURL('https://obsidian-ai-1.vercel.app/');
                }}
              >
                <View style={styles.aiIconBox}>
                  <Ionicons name="sparkles" size={20} color="#c084fc" />
                </View>
                <View style={styles.aiMeta}>
                  <Text style={styles.aiTitle}>Obsidian AI — Autonomous AI Agent</Text>
                  <Text style={styles.aiUrl}>https://obsidian-ai-1.vercel.app/</Text>
                </View>
                <Ionicons name="open-outline" size={18} color="#38bdf8" />
              </Pressable>

              <Text style={styles.subHeading}>QUALIFICATIONS &amp; EXPERTISE</Text>
              <View style={styles.qualList}>
                {QUALIFICATIONS.map((q) => (
                  <View key={q} style={styles.qualRow}>
                    <Ionicons name="ribbon" size={15} color="#facc15" />
                    <Text style={styles.qualText}>{q}</Text>
                  </View>
                ))}
              </View>

              <Text style={styles.subHeading}>CERTIFICATIONS</Text>
              <View style={styles.certGrid}>
                <View style={styles.certCard}>
                  <View style={styles.certIconWrap}>
                    <Ionicons name="school" size={18} color="#38bdf8" />
                  </View>
                  <View style={styles.certMeta}>
                    <Text style={styles.certTitle}>Artificial Intelligence Certificate</Text>
                    <Text style={styles.certIssuer}>Great Learning</Text>
                  </View>
                  <View style={styles.certBadge}>
                    <Text style={styles.certBadgeText}>VERIFIED</Text>
                  </View>
                </View>

                <View style={[styles.certCard, styles.certCardClaude]}>
                  <View style={[styles.certIconWrap, { borderColor: '#f59e0b' }]}>
                    <Ionicons name="sparkles" size={18} color="#f59e0b" />
                  </View>
                  <View style={styles.certMeta}>
                    <Text style={styles.certTitle}>Claude AI Certification</Text>
                    <Text style={[styles.certIssuer, { color: '#fde68a' }]}>Anthropic Claude</Text>
                  </View>
                  <View style={[styles.certBadge, styles.certBadgeClaude]}>
                    <Text style={[styles.certBadgeText, { color: '#fde68a' }]}>AI CERT</Text>
                  </View>
                </View>
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 9, 20, 0.84)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    zIndex: 40,
  },
  card: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '92%',
    backgroundColor: 'rgba(10, 15, 28, 0.96)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    padding: 18,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: '#f8fafc', fontSize: 18, fontWeight: '900', letterSpacing: 0.8 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  tabBtnActive: { backgroundColor: 'rgba(56, 189, 248, 0.22)', borderColor: '#38bdf8' },
  tabBtnSoundOn: { backgroundColor: 'rgba(34, 197, 94, 0.16)', borderColor: '#22c55e' },
  tabText: { color: '#94a3b8', fontSize: 11.5, fontWeight: '800' },
  tabTextActive: { color: '#fff' },
  body: { flexGrow: 0 },
  modeSection: { marginBottom: 6 },
  langGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  langCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  langCardActive: { borderColor: '#22c55e', backgroundColor: 'rgba(34, 197, 94, 0.14)' },
  langFlag: { fontSize: 20 },
  langMeta: { flex: 1 },
  langNative: { color: '#f8fafc', fontSize: 13, fontWeight: '800' },
  langName: { color: '#94a3b8', fontSize: 10, fontWeight: '600' },
  devWrap: { gap: 12 },
  devHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 14,
    padding: 12,
  },
  devAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1.5,
    borderColor: '#38bdf8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  devHeroMeta: { flex: 1 },
  devLabel: { color: '#38bdf8', fontSize: 9.5, fontWeight: '800', letterSpacing: 1 },
  devName: {
    fontFamily: Platform.select({
      ios: 'Snell Roundhand',
      android: 'serif',
      web: "'Apple Chancery', 'Brush Script MT', 'Segoe Script', Georgia, serif",
    }),
    color: '#facc15',
    fontSize: 26,
    fontWeight: '800',
    fontStyle: 'italic',
  },
  devExp: { color: '#e2e8f0', fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  subHeading: { color: '#94a3b8', fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  timeline: { gap: 8 },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    padding: 10,
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#38bdf8', marginTop: 4 },
  dotCurrent: { backgroundColor: '#22c55e' },
  timelineContent: { flex: 1 },
  timelineTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  companyName: { color: '#f8fafc', fontSize: 13, fontWeight: '800' },
  presentBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.22)',
    borderWidth: 1,
    borderColor: '#22c55e',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  presentText: { color: '#86efac', fontSize: 9, fontWeight: '800' },
  roleText: { color: '#94a3b8', fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  qualList: { gap: 7, marginBottom: 8 },
  qualRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qualText: { color: '#e2e8f0', fontSize: 12, fontWeight: '600', flex: 1 },
  aiProjectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(168, 85, 247, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.45)',
    borderRadius: 12,
    padding: 10,
  },
  aiIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiMeta: { flex: 1 },
  aiTitle: { color: '#f8fafc', fontSize: 13, fontWeight: '800' },
  aiUrl: { color: '#38bdf8', fontSize: 11, fontWeight: '600', marginTop: 2 },
  certGrid: { gap: 8, marginBottom: 10 },
  certCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 12,
    padding: 10,
  },
  certCardClaude: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  certIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: '#38bdf8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  certMeta: { flex: 1 },
  certTitle: { color: '#f8fafc', fontSize: 12.5, fontWeight: '800' },
  certIssuer: { color: '#7dd3fc', fontSize: 11, fontWeight: '700', marginTop: 1 },
  certBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    borderWidth: 1,
    borderColor: '#22c55e',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 99,
  },
  certBadgeClaude: {
    backgroundColor: 'rgba(245, 158, 11, 0.22)',
    borderColor: '#f59e0b',
  },
  certBadgeText: { color: '#86efac', fontSize: 9, fontWeight: '800' },
});
