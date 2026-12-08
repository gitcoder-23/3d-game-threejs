import React, { useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { UserProfile } from '../types/game';
import { loginUser, registerUser } from '../services/authStorage';

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile) => void;
}

interface FieldErrors {
  firstName?: string;
  lastName?: string;
  password?: string;
  general?: string;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const shakeX = useRef(new Animated.Value(0)).current;

  const triggerShake = (): void => {
    Animated.sequence([
      Animated.timing(shakeX, { toValue: -10, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 10, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: -7, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 0, duration: 55, useNativeDriver: true }),
    ]).start();
  };

  const validate = (): boolean => {
    const nextErrors: FieldErrors = {};
    if (!firstName.trim()) nextErrors.firstName = 'First Name is required';
    if (!lastName.trim()) nextErrors.lastName = 'Last Name is required';
    if (!password) {
      nextErrors.password = 'Password is required';
    } else if (mode === 'register' && password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (): Promise<void> => {
    if (!validate()) {
      triggerShake();
      return;
    }

    setSubmitting(true);
    const res =
      mode === 'register'
        ? await registerUser(firstName, lastName, password)
        : await loginUser(firstName, lastName, password);
    setSubmitting(false);

    if (!res.ok || !res.user) {
      setErrors({ general: res.error ?? 'Authentication failed' });
      triggerShake();
      return;
    }
    onAuthenticated(res.user);
  };

  return (
    <LinearGradient colors={['#050914', '#0f172a', '#1e1b4b']} style={styles.gradient}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Animated.View style={[styles.card, { transform: [{ translateX: shakeX }] }]}>
            <View style={styles.header}>
              <View style={styles.iconRing}>
                <Ionicons name="car-sport" size={32} color="#38bdf8" />
              </View>
              <Text style={styles.title}>
                APEX <Text style={styles.titleAccent}>VELOCITY</Text>
              </Text>
              <Text style={styles.subtitle}>
                {mode === 'register'
                  ? 'Create your driver license to enter the 30-stage Grand Prix'
                  : 'Welcome back, Driver. Sign in to resume your career'}
              </Text>
            </View>

            {/* Mode Switcher */}
            <View style={styles.tabRow}>
              <Pressable
                style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
                onPress={() => {
                  setMode('login');
                  setErrors({});
                }}
              >
                <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>
                  LOGIN
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tabBtn, mode === 'register' && styles.tabBtnActive]}
                onPress={() => {
                  setMode('register');
                  setErrors({});
                }}
              >
                <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>
                  REGISTER
                </Text>
              </Pressable>
            </View>

            {errors.general ? (
              <View style={styles.generalErr}>
                <Ionicons name="alert-circle" size={16} color="#fda4af" />
                <Text style={styles.generalErrText}>{errors.general}</Text>
              </View>
            ) : null}

            {/* First Name */}
            <View style={styles.field}>
              <Text style={styles.label}>FIRST NAME *</Text>
              <View style={[styles.inputBox, errors.firstName && styles.inputBoxErr]}>
                <Ionicons name="person-outline" size={18} color="#94a3b8" />
                <TextInput
                  style={styles.input}
                  placeholder="Enter first name"
                  placeholderTextColor="#64748b"
                  value={firstName}
                  onChangeText={(t) => {
                    setFirstName(t);
                    if (errors.firstName) setErrors((e) => ({ ...e, firstName: undefined }));
                  }}
                  autoCapitalize="words"
                />
              </View>
              {errors.firstName ? <Text style={styles.errText}>{errors.firstName}</Text> : null}
            </View>

            {/* Last Name */}
            <View style={styles.field}>
              <Text style={styles.label}>LAST NAME *</Text>
              <View style={[styles.inputBox, errors.lastName && styles.inputBoxErr]}>
                <Ionicons name="person-circle-outline" size={18} color="#94a3b8" />
                <TextInput
                  style={styles.input}
                  placeholder="Enter last name"
                  placeholderTextColor="#64748b"
                  value={lastName}
                  onChangeText={(t) => {
                    setLastName(t);
                    if (errors.lastName) setErrors((e) => ({ ...e, lastName: undefined }));
                  }}
                  autoCapitalize="words"
                />
              </View>
              {errors.lastName ? <Text style={styles.errText}>{errors.lastName}</Text> : null}
            </View>

            {/* Password with Eye Toggle */}
            <View style={styles.field}>
              <Text style={styles.label}>PASSWORD *</Text>
              <View style={[styles.inputBox, errors.password && styles.inputBoxErr]}>
                <Ionicons name="lock-closed-outline" size={18} color="#94a3b8" />
                <TextInput
                  style={styles.input}
                  placeholder={mode === 'register' ? 'Min 6 characters' : 'Enter password'}
                  placeholderTextColor="#64748b"
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    if (errors.password) setErrors((e) => ({ ...e, password: undefined }));
                  }}
                  secureTextEntry={!showPassword}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                  accessibilityLabel="Toggle password visibility"
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color="#38bdf8"
                  />
                </Pressable>
              </View>
              {errors.password ? <Text style={styles.errText}>{errors.password}</Text> : null}
            </View>

            <Pressable
              style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              <LinearGradient
                colors={['#0ea5e9', '#2563eb']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.submitGrad}
              >
                <Text style={styles.submitText}>
                  {mode === 'register' ? 'CREATE LICENSE & RACE' : 'SIGN IN & RACE'}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#fff" />
              </LinearGradient>
            </Pressable>

            <Text style={styles.credit}>
              Developed by -{' '}
              <Text style={styles.creditName}>
                {[
                  { ch: 'P', col: '#facc15' },
                  { ch: 'r', col: '#fb923c' },
                  { ch: 'i', col: '#f472b6' },
                  { ch: 'n', col: '#c084fc' },
                  { ch: 'c', col: '#60a5fa' },
                  { ch: 'e', col: '#38bdf8' },
                ].map((item, i) => (
                  <Text key={i} style={{ color: item.col }}>
                    {item.ch}
                  </Text>
                ))}
              </Text>
            </Text>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: 'rgba(10, 15, 28, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 22,
    padding: 24,
  },
  header: { alignItems: 'center', marginBottom: 18 },
  iconRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1.5,
    borderColor: '#38bdf8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  title: { fontSize: 26, fontWeight: '900', color: '#f8fafc' },
  titleAccent: { color: '#38bdf8' },
  subtitle: {
    fontSize: 12.5,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    padding: 4,
    borderRadius: 12,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.22)',
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  tabText: { fontSize: 12, fontWeight: '800', color: '#94a3b8', letterSpacing: 0.8 },
  tabTextActive: { color: '#ffffff' },
  generalErr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(244, 63, 94, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.5)',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  generalErrText: { color: '#fda4af', fontSize: 12, fontWeight: '700', flex: 1 },
  field: { marginBottom: 14 },
  label: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 1,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  inputBoxErr: { borderColor: '#f43f5e' },
  input: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '600',
  },
  errText: { color: '#fb7185', fontSize: 11, fontWeight: '700', marginTop: 4 },
  submitBtn: { marginTop: 6, borderRadius: 12, overflow: 'hidden' },
  submitGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  submitText: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 0.8 },
  credit: {
    marginTop: 16,
    textAlign: 'center',
    fontSize: 12,
    color: '#94a3b8',
  },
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
});
