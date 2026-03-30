import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { signOut } from '../services/authService';
import { Button } from '../components/ui/Button';
import { Spacing, FontSize, FontWeight, Radius } from '../constants/theme';
import { useAuth, isRestaurantApproved } from '../contexts/AuthContext';

type CheckResult = 'approved' | 'still_pending' | 'error' | null;

export default function PendingScreen() {
  const insets = useSafeAreaInsets();
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const { refreshRestaurant } = useAuth();
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<CheckResult>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.05, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshRestaurant();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleCheck = async () => {
    if (checking) return;
    setChecking(true);
    setCheckResult(null);
    try {
      const result = await refreshRestaurant();
      if (!mountedRef.current) return;
      if (result.error && result.error !== 'sem_sessao') {
        setCheckResult('error');
      } else if (result.data && isRestaurantApproved(result.data)) {
        setCheckResult('approved');
      } else {
        setCheckResult('still_pending');
      }
    } catch {
      if (mountedRef.current) setCheckResult('error');
    } finally {
      if (mountedRef.current) setChecking(false);
    }
  };

  const feedbackMsg =
    checkResult === 'still_pending' ? 'Seu cadastro ainda está em análise.'
    : checkResult === 'error' ? 'Não foi possível verificar. Tente novamente.'
    : checkResult === 'approved' ? 'Acesso liberado! Redirecionando...'
    : null;

  return (
    <View style={[styles.container, { paddingTop: insets.top + Spacing.xl, paddingBottom: insets.bottom + Spacing.xl }]}>
      <Animated.View style={[styles.iconWrapper, { transform: [{ scale: pulseAnim }] }]}>
        <Image source={require('../assets/images/icon.png')} style={styles.logo} resizeMode="contain" />
      </Animated.View>

      <Text style={styles.title}>Cadastro em Análise</Text>
      <Text style={styles.subtitle}>
        Seu restaurante foi cadastrado e está aguardando aprovação da nossa equipe.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>O que acontece agora?</Text>
        {[
          'Nossa equipe analisa seus dados',
          'Você recebe uma notificação de aprovação',
          'Acesso liberado ao painel completo!',
        ].map((step, i) => (
          <View key={i} style={styles.step}>
            <View style={styles.stepBadge}>
              <Text style={styles.stepNum}>{i + 1}</Text>
            </View>
            <Text style={styles.stepText}>{step}</Text>
          </View>
        ))}
      </View>

      {feedbackMsg ? (
        <View style={[styles.feedback, checkResult === 'approved' ? styles.feedbackSuccess : styles.feedbackPending]}>
          <Text style={[styles.feedbackText, checkResult === 'approved' && styles.feedbackTextSuccess]}>
            {feedbackMsg}
          </Text>
        </View>
      ) : null}

      <Button label={checking ? 'Verificando...' : 'Verificar status'} onPress={handleCheck} loading={checking} style={styles.checkBtn} />
      <Button label="Sair da conta" onPress={async () => await signOut()} variant="outline" style={styles.logoutBtn} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', paddingHorizontal: Spacing.lg,
  },
  iconWrapper: {
    width: 120, height: 120, borderRadius: 30, backgroundColor: '#F8F8F8',
    alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xl,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07,
    shadowRadius: 12, elevation: 4, overflow: 'hidden',
  },
  logo: { width: 100, height: 100 },
  title: { color: '#1A1A1A', fontSize: FontSize.xxl, fontWeight: FontWeight.bold, marginBottom: Spacing.md, textAlign: 'center' },
  subtitle: { color: '#666666', fontSize: FontSize.md, textAlign: 'center', lineHeight: 24, marginBottom: Spacing.xl },
  card: {
    backgroundColor: '#F5F5F5', borderRadius: Radius.lg, padding: Spacing.lg,
    width: '100%', borderWidth: 1, borderColor: '#E8E8E8', marginBottom: Spacing.lg, gap: Spacing.md,
  },
  cardTitle: { color: '#1A1A1A', fontSize: FontSize.md, fontWeight: FontWeight.semibold, marginBottom: Spacing.xs },
  step: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  stepBadge: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: '#E8581A',
    alignItems: 'center', justifyContent: 'center',
  },
  stepNum: { color: '#FFFFFF', fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  stepText: { color: '#666666', fontSize: FontSize.sm, flex: 1, lineHeight: 20 },
  feedback: { width: '100%', borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.md, borderWidth: 1 },
  feedbackPending: { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' },
  feedbackSuccess: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  feedbackText: { color: '#92400E', fontSize: FontSize.sm, textAlign: 'center', fontWeight: FontWeight.medium },
  feedbackTextSuccess: { color: '#166534' },
  checkBtn: { width: '100%', marginBottom: Spacing.sm },
  logoutBtn: { width: '100%' },
});
