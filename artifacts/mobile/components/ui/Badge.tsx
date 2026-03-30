import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Radius, FontSize, FontWeight, Spacing } from '../../constants/theme';

type BadgeVariant = 'pending' | 'accepted' | 'preparing' | 'ready' | 'delivering' | 'cancelled' | 'approved' | 'open' | 'closed';

const variantConfig: Record<BadgeVariant, { bg: string; color: string; label: string }> = {
  pending: { bg: '#FEF3C7', color: '#92400E', label: 'Pendente' },
  accepted: { bg: '#DBEAFE', color: '#1E40AF', label: 'Aceito' },
  preparing: { bg: '#EDE9FE', color: '#6D28D9', label: 'Preparando' },
  ready: { bg: '#DCFCE7', color: '#166534', label: 'Pronto' },
  delivering: { bg: '#FFF7ED', color: '#C2410C', label: 'Em Entrega' },
  cancelled: { bg: '#FEE2E2', color: '#991B1B', label: 'Cancelado' },
  approved: { bg: '#DCFCE7', color: '#166534', label: 'Aprovado' },
  open: { bg: '#DCFCE7', color: '#166534', label: 'Aberto' },
  closed: { bg: '#FEE2E2', color: '#991B1B', label: 'Fechado' },
};

interface BadgeProps {
  variant: BadgeVariant;
  customLabel?: string;
}

export function Badge({ variant, customLabel }: BadgeProps) {
  const config = variantConfig[variant] || variantConfig.pending;
  return (
    <View style={[styles.badge, { backgroundColor: config.bg }]}>
      <View style={[styles.dot, { backgroundColor: config.color }]} />
      <Text style={[styles.label, { color: config.color }]}>
        {customLabel || config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
    gap: 4,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: { fontSize: FontSize.xs, fontWeight: FontWeight.semibold },
});
