import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useProducts } from '../../hooks/useProducts';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ImageUploader } from '../../components/ui/ImageUploader';
import { Product } from '../../services/productsService';
import { fetchExtras, createExtra, deleteExtra, ProductExtra } from '../../services/extrasService';
import { Spacing, FontSize, FontWeight, Radius, Shadow } from '../../constants/theme';

const C = {
  bg: '#FFFFFF',
  surface: '#F5F5F5',
  border: '#E8E8E8',
  text: '#1A1A1A',
  textSecondary: '#666666',
  textMuted: '#AAAAAA',
  primary: '#E8581A',
  success: '#22C55E',
  error: '#EF4444',
};

const CATEGORIES = [
  'Lanches',
  'Pizzas',
  'Pratos',
  'Bebidas',
  'Sobremesas',
  'Entradas',
  'Porcoes',
  'Combos',
  'Salgados',
  'Outros',
];

const EMPTY_FORM = { name: '', description: '', price: '', image_url: '', category: '', active: true };
type ExtraLocal = { id?: string; name: string; price: string; saved: boolean };

export default function ProductsScreen() {
  const insets = useSafeAreaInsets();
  const { restaurant } = useAuth();
  const { products, loading, refresh, addProduct, editProduct, removeProduct } = useProducts(restaurant?.id);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [extras, setExtras] = useState<ExtraLocal[]>([]);
  const [loadingExtras, setLoadingExtras] = useState(false);
  const [newExtra, setNewExtra] = useState({ name: '', price: '' });
  const [addingExtra, setAddingExtra] = useState(false);
  const [savingExtra, setSavingExtra] = useState(false);

  const openAdd = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setExtras([]);
    setNewExtra({ name: '', price: '' });
    setAddingExtra(false);
    setFormError(null);
    setModalVisible(true);
  };

  const openEdit = async (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      description: product.description || '',
      price: String(product.price),
      image_url: product.image_url || '',
      category: product.category || '',
      active: product.active,
    });
    setNewExtra({ name: '', price: '' });
    setAddingExtra(false);
    setModalVisible(true);

    setLoadingExtras(true);
    const { data } = await fetchExtras(product.id);
    setExtras((data || []).map((e) => ({ id: e.id, name: e.name, price: String(e.price), saved: true })));
    setLoadingExtras(false);
  };

  const handleSave = async () => {
    setFormError(null);
    if (!form.name.trim()) {
      setFormError('O nome do produto é obrigatório.');
      return;
    }
    if (!form.price.trim() || isNaN(parseFloat(form.price))) {
      setFormError('Informe um preço válido.');
      return;
    }
    if (!restaurant) return;
    setSaving(true);

    const payload = {
      restaurant_id: restaurant.id,
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      price: parseFloat(form.price),
      image_url: form.image_url || undefined,
      category: form.category || undefined,
      active: form.active,
    };

    console.log('[Products] Salvando produto:', JSON.stringify(payload));

    if (editingProduct) {
      const { error } = await editProduct(editingProduct.id, payload);
      if (error) {
        console.error('[Products] Erro ao editar:', error);
        setSaving(false);
        setFormError(error.message || 'Erro ao salvar. Tente novamente.');
        return;
      }
    } else {
      const result = await addProduct(payload as Omit<Product, 'id' | 'created_at'>);
      if (result?.error) {
        console.error('[Products] Erro ao criar:', result.error);
        setSaving(false);
        setFormError(result.error.message || 'Erro ao salvar. Tente novamente.');
        return;
      }
    }

    setSaving(false);
    setModalVisible(false);
    refresh();
  };

  const handleAddExtra = async () => {
    if (!newExtra.name.trim() || !newExtra.price.trim()) {
      Alert.alert('Atenção', 'Nome e preço do adicional são obrigatórios');
      return;
    }
    if (!editingProduct) {
      Alert.alert('Atenção', 'Salve o produto primeiro antes de adicionar extras');
      return;
    }
    setSavingExtra(true);
    const { data, error } = await createExtra({
      product_id: editingProduct.id,
      name: newExtra.name.trim(),
      price: parseFloat(newExtra.price) || 0,
    });
    setSavingExtra(false);
    if (error || !data) return;
    setExtras((prev) => [...prev, { id: (data as ProductExtra).id, name: (data as ProductExtra).name, price: String((data as ProductExtra).price), saved: true }]);
    setNewExtra({ name: '', price: '' });
    setAddingExtra(false);
  };

  const handleDeleteExtra = async (extra: ExtraLocal, index: number) => {
    if (extra.id) {
      await deleteExtra(extra.id);
    }
    setExtras((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDeleteProduct = (product: Product) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`Excluir "${product.name}"?`)) removeProduct(product.id);
    } else {
      Alert.alert('Excluir Produto', `Deseja excluir "${product.name}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => removeProduct(product.id) },
      ]);
    }
  };

  const extrasCount = (productId: string) => {
    return 0;
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Cardápio</Text>
          <Text style={styles.subtitle}>{products.length} {products.length === 1 ? 'item' : 'itens'} cadastrados</Text>
        </View>
        <Pressable onPress={openAdd} style={styles.addBtn}>
          <MaterialIcons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Adicionar</Text>
        </Pressable>
      </View>

      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, products.length === 0 && styles.listEmpty]}
        showsVerticalScrollIndicator={false}
        onRefresh={refresh}
        refreshing={loading}
        renderItem={({ item }) => (
          <Pressable onPress={() => openEdit(item)} style={[styles.productCard, !item.active && styles.unavailableCard]}>
            {item.image_url ? (
              <Image source={{ uri: item.image_url }} style={styles.productImage} contentFit="cover" />
            ) : (
              <View style={styles.productImagePlaceholder}>
                <MaterialIcons name="restaurant" size={28} color={C.textMuted} />
              </View>
            )}

            <View style={styles.productInfo}>
              <View style={styles.productNameRow}>
                <Text style={styles.productName} numberOfLines={1}>{item.name}</Text>
                {!item.active && (
                  <View style={styles.unavailableBadge}>
                    <Text style={styles.unavailableBadgeText}>Inativo</Text>
                  </View>
                )}
              </View>
              {item.description ? (
                <Text style={styles.productDesc} numberOfLines={2}>{item.description}</Text>
              ) : null}

              {item.product_extras && item.product_extras.length > 0 && (
                <View style={styles.extrasPreview}>
                  <Text style={styles.extrasPreviewTitle}>
                    <MaterialIcons name="add-circle-outline" size={11} color={C.primary} />{' '}
                    Adicionais ({item.product_extras.length})
                  </Text>
                  {item.product_extras.slice(0, 3).map((ex) => (
                    <View key={ex.id} style={styles.extrasPreviewRow}>
                      <Text style={styles.extrasPreviewName} numberOfLines={1}>{ex.name}</Text>
                      <Text style={styles.extrasPreviewPrice}>+R$ {Number(ex.price).toFixed(2)}</Text>
                    </View>
                  ))}
                  {item.product_extras.length > 3 && (
                    <Text style={styles.extrasPreviewMore}>+{item.product_extras.length - 3} mais</Text>
                  )}
                </View>
              )}

              <View style={styles.productPriceRow}>
                <Text style={styles.productPrice}>R$ {Number(item.price).toFixed(2)}</Text>
                {item.category ? (
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryBadgeText}>{item.category}</Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={styles.productActions}>
              <Switch
                value={item.active}
                onValueChange={() => editProduct(item.id, { active: !item.active })}
                trackColor={{ false: C.border, true: C.primary + '60' }}
                thumbColor={item.active ? C.primary : C.textMuted}
              />
              <Pressable
                onPress={() => handleDeleteProduct(item)}
                style={styles.iconBtn}
                hitSlop={8}
              >
                <MaterialIcons name="delete-outline" size={18} color={C.error} />
              </Pressable>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <MaterialIcons name="restaurant-menu" size={56} color={C.textMuted} />
              <Text style={styles.emptyTitle}>Nenhum produto cadastrado</Text>
              <Text style={styles.emptyText}>Adicione seus pratos e bebidas ao cardápio</Text>
              <Button label="Adicionar produto" onPress={openAdd} style={styles.emptyBtn} />
            </View>
          ) : null
        }
      />

      {/* Modal Add/Edit */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editingProduct ? 'Editar Produto' : 'Novo Produto'}</Text>
            <Pressable onPress={() => { setModalVisible(false); refresh(); }} hitSlop={8}>
              <MaterialIcons name="close" size={24} color={C.text} />
            </Pressable>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Foto */}
            <ImageUploader
              label="Foto do produto"
              value={form.image_url}
              folder="products"
              onUpload={(url) => setForm({ ...form, image_url: url })}
              height={180}
              placeholder="Toque para adicionar foto"
            />

            {/* Campos */}
            <Input
              label="Nome do produto *"
              value={form.name}
              onChangeText={(v) => setForm({ ...form, name: v })}
              placeholder="Ex: Hambúrguer Artesanal"
              leftIcon="restaurant"
            />
            <Input
              label="Descrição"
              value={form.description}
              onChangeText={(v) => setForm({ ...form, description: v })}
              placeholder="Ingredientes, tamanho, detalhes..."
              multiline
              numberOfLines={3}
            />
            <Input
              label="Preço (R$) *"
              value={form.price}
              onChangeText={(v) => setForm({ ...form, price: v })}
              keyboardType="decimal-pad"
              placeholder="0.00"
              leftIcon="attach-money"
            />

            {/* Categoria */}
            <View style={styles.categorySection}>
              <Text style={styles.categoryLabel}>
                Categoria <Text style={styles.required}>*</Text>
              </Text>
              <View style={styles.categoryGrid}>
                {CATEGORIES.map((cat) => {
                  const selected = form.category === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setForm({ ...form, category: cat })}
                      style={[styles.categoryChip, selected && styles.categoryChipSelected]}
                    >
                      <Text style={[styles.categoryChipText, selected && styles.categoryChipTextSelected]}>
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Disponibilidade */}
            <View style={styles.switchRow}>
              <View>
                <Text style={styles.switchLabel}>Disponível no cardápio</Text>
                <Text style={styles.switchHint}>Produto visível para clientes</Text>
              </View>
              <Switch
                value={form.active}
                onValueChange={(v) => setForm({ ...form, active: v })}
                trackColor={{ false: C.border, true: C.primary + '60' }}
                thumbColor={form.active ? C.primary : C.textMuted}
              />
            </View>

            {formError ? (
              <View style={styles.formErrorBox}>
                <MaterialIcons name="error-outline" size={16} color="#991B1B" />
                <Text style={styles.formErrorText}>{formError}</Text>
              </View>
            ) : null}

            <Button
              label={saving ? 'Salvando...' : editingProduct ? 'Salvar alterações' : 'Adicionar produto'}
              onPress={handleSave}
              loading={saving}
              style={styles.saveBtn}
            />

            {/* Adicionais — só para produtos já existentes */}
            {editingProduct && (
              <View style={styles.extrasSection}>
                <View style={styles.extrasSectionHeader}>
                  <View>
                    <Text style={styles.extrasSectionTitle}>Adicionais</Text>
                    <Text style={styles.extrasSectionSub}>Opções extras que o cliente pode escolher</Text>
                  </View>
                  {!addingExtra && (
                    <Pressable onPress={() => setAddingExtra(true)} style={styles.addExtraBtn}>
                      <MaterialIcons name="add" size={18} color={C.primary} />
                      <Text style={styles.addExtraBtnText}>Adicionar</Text>
                    </Pressable>
                  )}
                </View>

                {loadingExtras ? (
                  <ActivityIndicator color={C.primary} style={{ marginVertical: 12 }} />
                ) : (
                  <>
                    {extras.length === 0 && !addingExtra && (
                      <Text style={styles.extrasEmpty}>Nenhum adicional cadastrado</Text>
                    )}

                    {extras.map((extra, index) => (
                      <View key={extra.id || index} style={styles.extraItem}>
                        <MaterialIcons name="add-circle-outline" size={18} color={C.primary} />
                        <Text style={styles.extraName} numberOfLines={1}>{extra.name}</Text>
                        <Text style={styles.extraPrice}>
                          {Number(extra.price) > 0 ? `+ R$ ${Number(extra.price).toFixed(2)}` : 'Grátis'}
                        </Text>
                        <Pressable onPress={() => handleDeleteExtra(extra, index)} hitSlop={8}>
                          <MaterialIcons name="delete-outline" size={18} color={C.error} />
                        </Pressable>
                      </View>
                    ))}

                    {addingExtra && (
                      <View style={styles.addExtraForm}>
                        <Input
                          label="Nome do adicional"
                          value={newExtra.name}
                          onChangeText={(v) => setNewExtra({ ...newExtra, name: v })}
                          placeholder="Ex: Queijo extra, Bacon"
                          leftIcon="add-circle-outline"
                        />
                        <Input
                          label="Preço (R$) — 0 para grátis"
                          value={newExtra.price}
                          onChangeText={(v) => setNewExtra({ ...newExtra, price: v })}
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          leftIcon="attach-money"
                        />
                        <View style={styles.addExtraActions}>
                          <Pressable
                            onPress={() => { setAddingExtra(false); setNewExtra({ name: '', price: '' }); }}
                            style={styles.cancelExtraBtn}
                          >
                            <Text style={styles.cancelExtraBtnText}>Cancelar</Text>
                          </Pressable>
                          <Button
                            label={savingExtra ? 'Salvando...' : 'Confirmar'}
                            onPress={handleAddExtra}
                            loading={savingExtra}
                            style={styles.confirmExtraBtn}
                            size="sm"
                          />
                        </View>
                      </View>
                    )}
                  </>
                )}
              </View>
            )}

            {!editingProduct && (
              <View style={styles.extrasNote}>
                <MaterialIcons name="info-outline" size={16} color={C.textMuted} />
                <Text style={styles.extrasNoteText}>Salve o produto para adicionar adicionais</Text>
              </View>
            )}

            <View style={{ height: 40 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  title: { color: C.text, fontSize: FontSize.xxl, fontWeight: FontWeight.bold },
  subtitle: { color: C.textSecondary, fontSize: FontSize.sm, marginTop: 2 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.primary,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Shadow.lg,
  },
  addBtnText: { color: '#FFFFFF', fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  list: { padding: Spacing.md, paddingBottom: Spacing.xl },
  listEmpty: { flexGrow: 1 },
  productCard: {
    flexDirection: 'row',
    backgroundColor: C.bg,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    ...Shadow.sm,
  },
  unavailableCard: { opacity: 0.5 },
  productImage: { width: 72, height: 72, borderRadius: Radius.md },
  productImagePlaceholder: {
    width: 72,
    height: 72,
    borderRadius: Radius.md,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productInfo: { flex: 1, marginHorizontal: Spacing.md },
  productNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  productName: { color: C.text, fontSize: FontSize.md, fontWeight: FontWeight.semibold, flexShrink: 1 },
  unavailableBadge: {
    backgroundColor: '#FEE2E2',
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  unavailableBadgeText: { color: C.error, fontSize: 10, fontWeight: FontWeight.semibold },
  productDesc: { color: C.textMuted, fontSize: FontSize.xs, marginTop: 2, lineHeight: 18 },
  extrasPreview: {
    marginTop: 6,
    backgroundColor: C.primary + '0D',
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 2,
  },
  extrasPreviewTitle: {
    color: C.primary,
    fontSize: 10,
    fontWeight: FontWeight.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  extrasPreviewRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
  },
  extrasPreviewName: {
    flex: 1,
    color: C.textSecondary,
    fontSize: 11,
  },
  extrasPreviewPrice: {
    color: C.primary,
    fontSize: 11,
    fontWeight: FontWeight.semibold,
  },
  extrasPreviewMore: {
    color: C.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
  productPrice: { color: C.primary, fontSize: FontSize.md, fontWeight: FontWeight.bold },
  productActions: { alignItems: 'center', gap: 10 },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.xl, paddingVertical: 60 },
  emptyTitle: { color: C.textSecondary, fontSize: FontSize.lg, fontWeight: FontWeight.semibold, marginTop: Spacing.md, textAlign: 'center' },
  emptyText: { color: C.textMuted, fontSize: FontSize.sm, marginTop: 4, textAlign: 'center' },
  emptyBtn: { marginTop: Spacing.xl, minWidth: 200 },
  modalContainer: { flex: 1, backgroundColor: C.bg },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  modalTitle: { color: C.text, fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  modalContent: { padding: Spacing.lg },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  switchLabel: { color: C.text, fontSize: FontSize.md, fontWeight: FontWeight.medium },
  switchHint: { color: C.textMuted, fontSize: FontSize.xs, marginTop: 2 },
  saveBtn: { marginBottom: Spacing.xl },
  formErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  formErrorText: { flex: 1, color: '#991B1B', fontSize: FontSize.sm },
  extrasSection: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: Spacing.lg,
    marginTop: Spacing.sm,
  },
  extrasSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  extrasSectionTitle: { color: C.text, fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  extrasSectionSub: { color: C.textMuted, fontSize: FontSize.xs, marginTop: 2 },
  addExtraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: C.primary,
  },
  addExtraBtnText: { color: C.primary, fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  extrasEmpty: { color: C.textMuted, fontSize: FontSize.sm, textAlign: 'center', paddingVertical: Spacing.md },
  extraItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  extraName: { flex: 1, color: C.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium },
  extraPrice: { color: C.primary, fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  addExtraForm: {
    backgroundColor: C.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: C.border,
    borderStyle: 'dashed',
  },
  addExtraActions: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center', justifyContent: 'flex-end', marginTop: 4 },
  cancelExtraBtn: { paddingHorizontal: Spacing.md, paddingVertical: 8 },
  cancelExtraBtnText: { color: C.textSecondary, fontSize: FontSize.sm },
  confirmExtraBtn: { minWidth: 100 },
  categorySection: { marginBottom: Spacing.md },
  categoryLabel: { fontSize: 14, color: C.text, fontWeight: FontWeight.medium, marginBottom: 8 },
  required: { color: C.error },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  categoryChipSelected: {
    borderColor: C.primary,
    backgroundColor: C.primary + '15',
  },
  categoryChipText: { fontSize: FontSize.sm, color: C.textSecondary, fontWeight: FontWeight.medium },
  categoryChipTextSelected: { color: C.primary, fontWeight: FontWeight.bold },
  productPriceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  categoryBadge: {
    backgroundColor: C.surface,
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: C.border,
  },
  categoryBadgeText: { fontSize: 10, color: C.textSecondary },
  extrasNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.lg,
    backgroundColor: C.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  extrasNoteText: { color: C.textMuted, fontSize: FontSize.sm },
});
