import React, { useState, useCallback } from 'react';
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
  Clipboard,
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
import {
  fetchExtras,
  createExtra,
  updateExtra,
  deleteExtra,
  toggleExtraStock,
  ProductExtra,
  ExtraType,
} from '../../services/extrasService';
import { Spacing, FontSize, FontWeight, Radius, Shadow } from '../../constants/theme';
import { drawerMenuRef } from '../../components/ui/drawerMenuRef';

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
  opcao: '#7C3AED',
  adicional: '#E8581A',
};

const CATEGORIES = [
  'Lanches', 'Pizzas', 'Pratos', 'Bebidas', 'Sobremesas',
  'Entradas', 'Porcoes', 'Combos', 'Salgados', 'Outros',
];

const EMPTY_FORM = { name: '', description: '', price: '', image_url: '', category: '', active: true };

type ExtraLocal = ProductExtra & { saved: boolean; priceStr: string };
type ExtraEditState = { id?: string; name: string; priceStr: string; type: ExtraType; image_url: string };

const EMPTY_EXTRA_FORM: ExtraEditState = { name: '', priceStr: '', type: 'adicional', image_url: '' };

const MIGRATION_SQL = `ALTER TABLE product_extras\n  ADD COLUMN IF NOT EXISTS type text DEFAULT 'adicional' NOT NULL,\n  ADD COLUMN IF NOT EXISTS image_url text,\n  ADD COLUMN IF NOT EXISTS in_stock boolean DEFAULT true NOT NULL;`;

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
  const [addingExtra, setAddingExtra] = useState(false);
  const [extraForm, setExtraForm] = useState<ExtraEditState>(EMPTY_EXTRA_FORM);
  const [savingExtra, setSavingExtra] = useState(false);

  const [editingExtra, setEditingExtra] = useState<ExtraLocal | null>(null);
  const [editExtraForm, setEditExtraForm] = useState<ExtraEditState>(EMPTY_EXTRA_FORM);

  const [migrationWarning, setMigrationWarning] = useState(false);
  const [typePickerVisible, setTypePickerVisible] = useState(false);
  const [productType, setProductType] = useState<'normal' | 'opcoes'>('normal');

  const openAdd = () => {
    setTypePickerVisible(true);
  };

  const openAddWithType = (type: 'normal' | 'opcoes') => {
    setTypePickerVisible(false);
    setProductType(type);
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setExtras([]);
    setAddingExtra(false);
    setExtraForm(EMPTY_EXTRA_FORM);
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
    setAddingExtra(false);
    setExtraForm(EMPTY_EXTRA_FORM);
    setEditingExtra(null);
    setFormError(null);
    setModalVisible(true);

    setLoadingExtras(true);
    const { data, error } = await fetchExtras(product.id);
    if (!error && data) {
      setExtras(data.map((e) => ({
        ...e,
        type: (e.type as ExtraType) || 'adicional',
        in_stock: e.in_stock !== false,
        priceStr: String(e.price),
        saved: true,
      })));
    }
    setLoadingExtras(false);
  };

  const handleSave = async () => {
    setFormError(null);
    if (!form.name.trim()) { setFormError('O nome do produto é obrigatório.'); return; }
    const isOpcoes = productType === 'opcoes' && !editingProduct;
    if (!isOpcoes && (!form.price.trim() || isNaN(parseFloat(form.price)))) {
      setFormError('Informe um preço válido.');
      return;
    }
    if (!restaurant) return;
    setSaving(true);

    const payload = {
      restaurant_id: restaurant.id,
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      price: parseFloat(form.price) || 0,
      image_url: form.image_url || undefined,
      category: form.category || undefined,
      active: form.active,
    };

    if (editingProduct) {
      const { error } = await editProduct(editingProduct.id, payload);
      if (error) { setSaving(false); setFormError(error.message || 'Erro ao salvar.'); return; }
      setSaving(false);
      setModalVisible(false);
      refresh();
    } else {
      const result = await addProduct(payload as Omit<Product, 'id' | 'created_at'>);
      if (result?.error) { setSaving(false); setFormError(result.error.message || 'Erro ao salvar.'); return; }
      // Reload to get the new product's ID
      await refresh();
      if (productType === 'opcoes') {
        // Stay open — find the newest product to switch to edit mode for adding opcoes
        setSaving(false);
        const newest = [...products].sort((a, b) =>
          new Date((b as any).created_at || 0).getTime() - new Date((a as any).created_at || 0).getTime()
        )[0];
        if (newest) {
          setEditingProduct(newest);
          setAddingExtra(true);
          setExtraForm({ ...EMPTY_EXTRA_FORM, type: 'opcao' });
        }
        return;
      }
      setSaving(false);
      setModalVisible(false);
      refresh();
    }
  };

  const handleAddExtra = async () => {
    if (!extraForm.name.trim()) {
      Alert.alert('Atenção', 'O nome do opcional é obrigatório.');
      return;
    }
    if (!editingProduct) {
      Alert.alert('Atenção', 'Salve o produto primeiro antes de adicionar opcionais.');
      return;
    }
    if (extras.length >= 10) {
      Alert.alert('Limite atingido', 'Você pode adicionar no máximo 10 opcionais por produto.');
      return;
    }
    setSavingExtra(true);

    const payload = {
      product_id: editingProduct.id,
      name: extraForm.name.trim(),
      price: parseFloat(extraForm.priceStr) || 0,
      type: extraForm.type,
      image_url: extraForm.image_url || undefined,
      in_stock: true,
    };

    const { data, error } = await createExtra(payload as any);

    if (error) {
      const errMsg = String(error.message || '');
      if (errMsg.includes('column') || errMsg.includes('does not exist')) {
        setMigrationWarning(true);
      } else {
        Alert.alert('Erro', errMsg || 'Não foi possível salvar o opcional.');
      }
      setSavingExtra(false);
      return;
    }

    if (data) {
      const created = data as ProductExtra;
      setExtras((prev) => [
        ...prev,
        { ...created, type: extraForm.type, in_stock: true, priceStr: String(created.price), saved: true },
      ]);
    }

    setExtraForm(EMPTY_EXTRA_FORM);
    setAddingExtra(false);
    setSavingExtra(false);
  };

  const handleSaveEditExtra = async () => {
    if (!editingExtra) return;
    setSavingExtra(true);

    const updates = {
      name: editExtraForm.name.trim(),
      price: parseFloat(editExtraForm.priceStr) || 0,
      type: editExtraForm.type,
      image_url: editExtraForm.image_url || null,
    };

    const { error } = await updateExtra(editingExtra.id, updates as any);
    if (error) {
      Alert.alert('Erro', 'Não foi possível salvar as alterações.');
    } else {
      setExtras((prev) =>
        prev.map((e) =>
          e.id === editingExtra.id
            ? { ...e, ...updates, priceStr: String(updates.price) }
            : e
        )
      );
    }
    setEditingExtra(null);
    setSavingExtra(false);
  };

  const handleToggleStock = async (extra: ExtraLocal) => {
    const newState = !extra.in_stock;
    setExtras((prev) => prev.map((e) => e.id === extra.id ? { ...e, in_stock: newState } : e));
    await toggleExtraStock(extra.id, newState);
  };

  const handleDeleteExtra = async (extra: ExtraLocal) => {
    Alert.alert('Remover opcional', `Deseja remover "${extra.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover', style: 'destructive', onPress: async () => {
          await deleteExtra(extra.id);
          setExtras((prev) => prev.filter((e) => e.id !== extra.id));
        }
      },
    ]);
  };

  const handleDeleteProduct = (product: Product) => {
    Alert.alert('Excluir Produto', `Deseja excluir "${product.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => removeProduct(product.id) },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>Cardápio</Text>
          <Text style={styles.subtitle}>{products.length} {products.length === 1 ? 'item' : 'itens'}</Text>
        </View>
        <Pressable onPress={openAdd} style={styles.addBtn}>
          <MaterialIcons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Adicionar</Text>
        </Pressable>
        <Pressable onPress={() => drawerMenuRef.current?.open()} style={styles.hamburgerBtn} hitSlop={8}>
          <MaterialIcons name="menu" size={26} color={C.text} />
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
                <Text style={styles.productDesc} numberOfLines={1}>{item.description}</Text>
              ) : null}
              {item.product_extras && item.product_extras.length > 0 && (
                <View style={styles.extrasPreview}>
                  <Text style={styles.extrasPreviewTitle}>
                    {item.product_extras.length} {item.product_extras.length === 1 ? 'opcional' : 'opcionais'}
                  </Text>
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
                onValueChange={(_val) => { editProduct(item.id, { active: !item.active }); }}
                trackColor={{ false: C.border, true: C.primary + '60' }}
                thumbColor={item.active ? C.primary : C.textMuted}
              />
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

      {/* Product Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView style={styles.modalContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>
                {editingProduct ? 'Editar Produto' : productType === 'opcoes' ? 'Produto com Opções' : 'Novo Produto'}
              </Text>
              {!editingProduct && productType === 'opcoes' && (
                <Text style={styles.modalSubtitleOpcoes}>
                  Salve e depois adicione as opções
                </Text>
              )}
            </View>
            <Pressable onPress={() => { setModalVisible(false); refresh(); }} hitSlop={8}>
              <MaterialIcons name="close" size={24} color={C.text} />
            </Pressable>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Aviso de migração do banco */}
            {migrationWarning && (
              <View style={styles.migrationWarning}>
                <MaterialIcons name="warning" size={20} color="#92400E" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.migrationWarningTitle}>Configuração do banco necessária</Text>
                  <Text style={styles.migrationWarningText}>
                    Para usar fotos e tipos nos opcionais, rode este SQL no Supabase Dashboard → SQL Editor:
                  </Text>
                  <Pressable
                    style={styles.migrationSql}
                    onPress={() => { Clipboard.setString(MIGRATION_SQL); Alert.alert('Copiado!', 'SQL copiado para área de transferência'); }}
                  >
                    <Text style={styles.migrationSqlText}>{MIGRATION_SQL}</Text>
                  </Pressable>
                  <Text style={styles.migrationHint}>Toque no SQL acima para copiar</Text>
                </View>
              </View>
            )}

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
              <Text style={styles.categoryLabel}>Categoria <Text style={styles.required}>*</Text></Text>
              <View style={styles.categoryGrid}>
                {CATEGORIES.map((cat) => {
                  const selected = form.category === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setForm({ ...form, category: cat })}
                      style={[styles.categoryChip, selected && styles.categoryChipSelected]}
                    >
                      <Text style={[styles.categoryChipText, selected && styles.categoryChipTextSelected]}>{cat}</Text>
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

            {/* ──── OPCIONAIS (Adicionais e Opções) ──── */}
            {editingProduct && (
              <View style={styles.extrasSection}>
                <View style={styles.extrasSectionHeader}>
                  <View>
                    <Text style={styles.extrasSectionTitle}>Opcionais</Text>
                    <Text style={styles.extrasSectionSub}>Adicionais e opções para o cliente escolher</Text>
                  </View>
                  {!addingExtra && !editingExtra && (
                    <View>
                      <Pressable
                        onPress={() => {
                          if (extras.length >= 10) {
                            Alert.alert('Limite atingido', 'Máximo de 10 opcionais por produto.');
                            return;
                          }
                          setAddingExtra(true);
                          setExtraForm(productType === 'opcoes' ? { ...EMPTY_EXTRA_FORM, type: 'opcao' } : EMPTY_EXTRA_FORM);
                        }}
                        style={[styles.addExtraBtn, extras.length >= 10 && { opacity: 0.4 }]}
                      >
                        <MaterialIcons name="add" size={18} color={C.primary} />
                        <Text style={styles.addExtraBtnText}>Novo {extras.length > 0 ? `(${extras.length}/10)` : ''}</Text>
                      </Pressable>
                    </View>
                  )}
                </View>

                {loadingExtras ? (
                  <ActivityIndicator color={C.primary} style={{ marginVertical: 12 }} />
                ) : (
                  <>
                    {extras.length === 0 && !addingExtra && (
                      <Text style={styles.extrasEmpty}>Nenhum opcional cadastrado</Text>
                    )}

                    {/* Lista de extras */}
                    {extras.map((extra) => (
                      editingExtra?.id === extra.id ? (
                        /* Edit form inline */
                        <View key={extra.id} style={styles.extraEditCard}>
                          <Text style={styles.extraEditTitle}>Editando opcional</Text>

                          {/* Tipo */}
                          <View style={styles.typeRow}>
                            <Pressable
                              onPress={() => setEditExtraForm((f) => ({ ...f, type: 'adicional' }))}
                              style={[styles.typeChip, editExtraForm.type === 'adicional' && styles.typeChipActiveAdic]}
                            >
                              <Text style={[styles.typeChipText, editExtraForm.type === 'adicional' && { color: '#FFFFFF' }]}>+ Adicional</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setEditExtraForm((f) => ({ ...f, type: 'opcao' }))}
                              style={[styles.typeChip, editExtraForm.type === 'opcao' && styles.typeChipActiveOpc]}
                            >
                              <Text style={[styles.typeChipText, editExtraForm.type === 'opcao' && { color: '#FFFFFF' }]}>☰ Opções</Text>
                            </Pressable>
                          </View>

                          {/* Foto do opcional */}
                          <ImageUploader
                            label="Foto do opcional"
                            value={editExtraForm.image_url}
                            folder="extras"
                            onUpload={(url) => setEditExtraForm((f) => ({ ...f, image_url: url }))}
                            height={120}
                            placeholder="Foto (opcional)"
                          />

                          <Input
                            label="Nome"
                            value={editExtraForm.name}
                            onChangeText={(v) => setEditExtraForm((f) => ({ ...f, name: v }))}
                            placeholder="Ex: Queijo extra, Ponto da carne..."
                          />
                          <Input
                            label={editExtraForm.type === 'opcao' ? 'Preço (R$) — 0 para grátis' : 'Preço adicional (R$)'}
                            value={editExtraForm.priceStr}
                            onChangeText={(v) => setEditExtraForm((f) => ({ ...f, priceStr: v }))}
                            keyboardType="decimal-pad"
                            placeholder="0.00"
                            leftIcon="attach-money"
                          />
                          <View style={styles.addExtraActions}>
                            <Pressable onPress={() => setEditingExtra(null)} style={styles.cancelExtraBtn}>
                              <Text style={styles.cancelExtraBtnText}>Cancelar</Text>
                            </Pressable>
                            <Button
                              label={savingExtra ? 'Salvando...' : 'Salvar'}
                              onPress={handleSaveEditExtra}
                              loading={savingExtra}
                              size="sm"
                              style={styles.confirmExtraBtn}
                            />
                          </View>
                        </View>
                      ) : (
                        /* Extra item card */
                        <View key={extra.id} style={[styles.extraItem, !extra.in_stock && styles.extraItemOutOfStock]}>
                          {/* Foto pequena */}
                          {extra.image_url ? (
                            <Image source={{ uri: extra.image_url }} style={styles.extraImage} contentFit="cover" />
                          ) : (
                            <View style={styles.extraImagePlaceholder}>
                              <MaterialIcons name="fastfood" size={16} color={C.textMuted} />
                            </View>
                          )}

                          <View style={styles.extraInfo}>
                            <View style={styles.extraNameRow}>
                              <Text style={[styles.extraName, !extra.in_stock && { color: C.textMuted }]} numberOfLines={1}>
                                {extra.name}
                              </Text>
                              <View style={[
                                styles.extraTypeBadge,
                                { backgroundColor: extra.type === 'opcao' ? '#EDE9FE' : '#FFF3EE' }
                              ]}>
                                <Text style={[
                                  styles.extraTypeBadgeText,
                                  { color: extra.type === 'opcao' ? C.opcao : C.adicional }
                                ]}>
                                  {extra.type === 'opcao' ? 'Opção' : 'Adicional'}
                                </Text>
                              </View>
                            </View>
                            <Text style={styles.extraPrice}>
                              {Number(extra.price) > 0 ? `+ R$ ${Number(extra.price).toFixed(2)}` : 'Grátis'}
                            </Text>
                          </View>

                          {/* Toggle estoque */}
                          <Pressable
                            onPress={() => handleToggleStock(extra)}
                            style={[styles.stockToggle, { backgroundColor: extra.in_stock ? '#DCFCE7' : '#FEF9C3' }]}
                            hitSlop={8}
                          >
                            <MaterialIcons
                              name={extra.in_stock ? 'check-circle' : 'pause-circle-filled'}
                              size={18}
                              color={extra.in_stock ? '#16A34A' : '#CA8A04'}
                            />
                          </Pressable>

                          {/* Editar */}
                          <Pressable
                            onPress={() => {
                              setEditingExtra(extra);
                              setEditExtraForm({
                                id: extra.id,
                                name: extra.name,
                                priceStr: String(extra.price),
                                type: extra.type || 'adicional',
                                image_url: extra.image_url || '',
                              });
                              setAddingExtra(false);
                            }}
                            hitSlop={8}
                            style={styles.iconBtn}
                          >
                            <MaterialIcons name="edit" size={16} color={C.textSecondary} />
                          </Pressable>

                          {/* Deletar */}
                          <Pressable onPress={() => handleDeleteExtra(extra)} hitSlop={8} style={styles.iconBtnDanger}>
                            <MaterialIcons name="delete-outline" size={16} color={C.error} />
                          </Pressable>
                        </View>
                      )
                    ))}

                    {/* Formulário novo opcional */}
                    {addingExtra && (
                      <View style={styles.addExtraForm}>
                        <Text style={styles.addExtraFormTitle}>Novo opcional</Text>

                        {/* Tipo: Adicional ou Opções */}
                        <Text style={styles.typeLabel}>Tipo</Text>
                        <View style={styles.typeRow}>
                          <Pressable
                            onPress={() => setExtraForm((f) => ({ ...f, type: 'adicional' }))}
                            style={[styles.typeChip, extraForm.type === 'adicional' && styles.typeChipActiveAdic]}
                          >
                            <MaterialIcons name="add-circle-outline" size={14} color={extraForm.type === 'adicional' ? '#FFFFFF' : C.adicional} />
                            <Text style={[styles.typeChipText, extraForm.type === 'adicional' && { color: '#FFFFFF' }]}>Adicional</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => setExtraForm((f) => ({ ...f, type: 'opcao' }))}
                            style={[styles.typeChip, extraForm.type === 'opcao' && styles.typeChipActiveOpc]}
                          >
                            <MaterialIcons name="list" size={14} color={extraForm.type === 'opcao' ? '#FFFFFF' : C.opcao} />
                            <Text style={[styles.typeChipText, extraForm.type === 'opcao' && { color: '#FFFFFF' }]}>Opções</Text>
                          </Pressable>
                        </View>

                        {/* Descrição do tipo */}
                        <Text style={styles.typeHint}>
                          {extraForm.type === 'adicional'
                            ? 'Adicional: cliente pode acrescentar ao pedido (ex: bacon, queijo extra)'
                            : 'Opções: cliente escolhe uma opção (ex: ponto da carne, tamanho)'}
                        </Text>

                        {/* Foto do opcional */}
                        <ImageUploader
                          label="Foto do opcional (opcional)"
                          value={extraForm.image_url}
                          folder="extras"
                          onUpload={(url) => setExtraForm((f) => ({ ...f, image_url: url }))}
                          height={110}
                          placeholder="Toque para adicionar foto"
                        />

                        <Input
                          label="Nome do opcional *"
                          value={extraForm.name}
                          onChangeText={(v) => setExtraForm((f) => ({ ...f, name: v }))}
                          placeholder={extraForm.type === 'adicional' ? 'Ex: Bacon, Queijo extra' : 'Ex: Mal passado, Bem passado'}
                          leftIcon={extraForm.type === 'adicional' ? 'add-circle-outline' : 'list'}
                        />
                        <Input
                          label={extraForm.type === 'opcao' ? 'Preço (R$) — 0 para grátis' : 'Preço adicional (R$) *'}
                          value={extraForm.priceStr}
                          onChangeText={(v) => setExtraForm((f) => ({ ...f, priceStr: v }))}
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          leftIcon="attach-money"
                        />

                        <View style={styles.addExtraActions}>
                          <Pressable
                            onPress={() => { setAddingExtra(false); setExtraForm(EMPTY_EXTRA_FORM); }}
                            style={styles.cancelExtraBtn}
                          >
                            <Text style={styles.cancelExtraBtnText}>Cancelar</Text>
                          </Pressable>
                          <Button
                            label={savingExtra ? 'Salvando...' : 'Confirmar'}
                            onPress={handleAddExtra}
                            loading={savingExtra}
                            size="sm"
                            style={styles.confirmExtraBtn}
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
                <Text style={styles.extrasNoteText}>Salve o produto para adicionar opcionais</Text>
              </View>
            )}

            <View style={{ height: 40 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Type Picker Modal ── */}
      <Modal
        visible={typePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTypePickerVisible(false)}
      >
        <Pressable style={styles.typePickerOverlay} onPress={() => setTypePickerVisible(false)}>
          <View style={styles.typePickerSheet}>
            <View style={styles.typePickerHandle} />
            <Text style={styles.typePickerTitle}>Qual tipo de produto?</Text>
            <Text style={styles.typePickerSubtitle}>Escolha como este item aparece no cardápio</Text>

            <Pressable style={styles.typeCard} onPress={() => openAddWithType('normal')}>
              <View style={[styles.typeCardIcon, { backgroundColor: '#FFF3EE' }]}>
                <MaterialIcons name="fastfood" size={32} color={C.primary} />
              </View>
              <View style={styles.typeCardText}>
                <Text style={styles.typeCardTitle}>Produto Normal</Text>
                <Text style={styles.typeCardDesc}>
                  Item com preço fixo. Pode ter adicionais (ex: queijo, bacon) que somam ao valor base.
                </Text>
              </View>
              <MaterialIcons name="chevron-right" size={22} color={C.textMuted} />
            </Pressable>

            <Pressable style={styles.typeCard} onPress={() => openAddWithType('opcoes')}>
              <View style={[styles.typeCardIcon, { backgroundColor: '#EEF2FF' }]}>
                <MaterialIcons name="tune" size={32} color="#6366F1" />
              </View>
              <View style={styles.typeCardText}>
                <Text style={styles.typeCardTitle}>Produto com Opções</Text>
                <Text style={styles.typeCardDesc}>
                  O cliente escolhe entre variações (ex: Frango, Carne, Vegano). Cada opção tem foto, nome e valor.
                </Text>
              </View>
              <MaterialIcons name="chevron-right" size={22} color={C.textMuted} />
            </Pressable>

            <Pressable style={styles.typePickerCancel} onPress={() => setTypePickerVisible(false)}>
              <Text style={styles.typePickerCancelText}>Cancelar</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },
  hamburgerBtn: {
    width: 40, height: 40, alignItems: 'center', justifyContent: 'center',
    borderRadius: 10, backgroundColor: C.surface,
  },
  headerCenter: { flex: 1 },
  title: { color: C.text, fontSize: FontSize.xxl, fontWeight: FontWeight.bold },
  subtitle: { color: C.textSecondary, fontSize: FontSize.sm, marginTop: 1 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: C.primary, borderRadius: Radius.full,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, ...Shadow.lg,
  },
  addBtnText: { color: '#FFFFFF', fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  list: { padding: Spacing.md, paddingBottom: Spacing.xl },
  listEmpty: { flexGrow: 1 },
  productCard: {
    flexDirection: 'row', backgroundColor: C.bg, borderRadius: Radius.lg,
    padding: Spacing.md, marginBottom: Spacing.md, borderWidth: 1,
    borderColor: C.border, alignItems: 'center', ...Shadow.sm,
  },
  unavailableCard: { opacity: 0.5 },
  productImage: { width: 72, height: 72, borderRadius: Radius.md },
  productImagePlaceholder: {
    width: 72, height: 72, borderRadius: Radius.md,
    backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center',
  },
  productInfo: { flex: 1, marginHorizontal: Spacing.md },
  productNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  productName: { color: C.text, fontSize: FontSize.md, fontWeight: FontWeight.semibold, flexShrink: 1 },
  unavailableBadge: { backgroundColor: '#FEE2E2', borderRadius: Radius.full, paddingHorizontal: 6, paddingVertical: 2 },
  unavailableBadgeText: { color: C.error, fontSize: 10, fontWeight: FontWeight.semibold },
  productDesc: { color: C.textMuted, fontSize: FontSize.xs, marginTop: 2 },
  extrasPreview: {
    marginTop: 4, backgroundColor: C.primary + '12', borderRadius: Radius.sm,
    paddingHorizontal: 7, paddingVertical: 3, alignSelf: 'flex-start',
  },
  extrasPreviewTitle: { color: C.primary, fontSize: 11, fontWeight: FontWeight.semibold },
  productPriceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  productPrice: { color: C.primary, fontSize: FontSize.md, fontWeight: FontWeight.bold },
  productActions: { alignItems: 'center' },
  categoryBadge: { backgroundColor: C.surface, borderRadius: Radius.full, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: C.border },
  categoryBadgeText: { fontSize: 10, color: C.textSecondary },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.xl, paddingVertical: 60 },
  emptyTitle: { color: C.textSecondary, fontSize: FontSize.lg, fontWeight: FontWeight.semibold, marginTop: Spacing.md, textAlign: 'center' },
  emptyText: { color: C.textMuted, fontSize: FontSize.sm, marginTop: 4, textAlign: 'center' },
  emptyBtn: { marginTop: Spacing.xl, minWidth: 200 },
  modalContainer: { flex: 1, backgroundColor: C.bg },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: Spacing.lg, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  modalTitle: { color: C.text, fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  modalSubtitleOpcoes: { color: '#6366F1', fontSize: FontSize.xs, marginTop: 2 },
  modalContent: { padding: Spacing.lg },
  switchRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: C.surface, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.md,
  },
  switchLabel: { color: C.text, fontSize: FontSize.md, fontWeight: FontWeight.medium },
  switchHint: { color: C.textMuted, fontSize: FontSize.xs, marginTop: 2 },
  saveBtn: { marginBottom: Spacing.xl },
  formErrorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FEE2E2', borderRadius: Radius.md, borderWidth: 1,
    borderColor: '#FECACA', padding: Spacing.md, marginBottom: Spacing.md,
  },
  formErrorText: { flex: 1, color: '#991B1B', fontSize: FontSize.sm },
  categorySection: { marginBottom: Spacing.md },
  categoryLabel: { fontSize: 14, color: C.text, fontWeight: FontWeight.medium, marginBottom: 8 },
  required: { color: C.error },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.full,
    borderWidth: 1.5, borderColor: C.border, backgroundColor: C.surface,
  },
  categoryChipSelected: { borderColor: C.primary, backgroundColor: C.primary + '15' },
  categoryChipText: { fontSize: FontSize.sm, color: C.textSecondary, fontWeight: FontWeight.medium },
  categoryChipTextSelected: { color: C.primary, fontWeight: FontWeight.bold },

  // Extras section
  extrasSection: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: Spacing.lg, marginTop: Spacing.sm },
  extrasSectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.md },
  extrasSectionTitle: { color: C.text, fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  extrasSectionSub: { color: C.textMuted, fontSize: FontSize.xs, marginTop: 2 },
  addExtraBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: Spacing.sm, paddingVertical: 6,
    borderRadius: Radius.md, borderWidth: 1.5, borderColor: C.primary,
  },
  addExtraBtnText: { color: C.primary, fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  extrasEmpty: { color: C.textMuted, fontSize: FontSize.sm, textAlign: 'center', paddingVertical: Spacing.md },

  extraItem: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: C.surface, borderRadius: Radius.md,
    padding: 10, marginBottom: Spacing.sm,
    borderWidth: 1, borderColor: C.border,
  },
  extraItemOutOfStock: { opacity: 0.65 },
  extraImage: { width: 44, height: 44, borderRadius: 8 },
  extraImagePlaceholder: {
    width: 44, height: 44, borderRadius: 8,
    backgroundColor: C.border, alignItems: 'center', justifyContent: 'center',
  },
  extraInfo: { flex: 1 },
  extraNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  extraName: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: C.text, flexShrink: 1 },
  extraTypeBadge: { borderRadius: Radius.full, paddingHorizontal: 6, paddingVertical: 2 },
  extraTypeBadgeText: { fontSize: 10, fontWeight: FontWeight.bold },
  extraPrice: { color: C.primary, fontSize: 12, marginTop: 2 },
  stockToggle: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  iconBtn: {
    width: 30, height: 30, borderRadius: 6,
    backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: C.border,
  },
  iconBtnDanger: {
    width: 30, height: 30, borderRadius: 6,
    backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center',
  },

  // Edit card
  extraEditCard: {
    backgroundColor: '#F0F9FF', borderRadius: Radius.lg,
    padding: Spacing.md, marginBottom: Spacing.sm,
    borderWidth: 1.5, borderColor: '#BAE6FD',
  },
  extraEditTitle: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: '#0369A1', marginBottom: 12 },

  // Add form
  addExtraForm: {
    backgroundColor: C.surface, borderRadius: Radius.lg,
    padding: Spacing.md, marginTop: Spacing.sm,
    borderWidth: 1, borderColor: C.border, borderStyle: 'dashed',
  },
  addExtraFormTitle: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: C.text, marginBottom: 12 },
  typeLabel: { fontSize: 13, color: C.text, fontWeight: FontWeight.medium, marginBottom: 8 },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  typeChip: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: C.border, backgroundColor: C.bg,
  },
  typeChipActiveAdic: { backgroundColor: C.adicional, borderColor: C.adicional },
  typeChipActiveOpc: { backgroundColor: C.opcao, borderColor: C.opcao },
  typeChipText: { fontSize: 13, fontWeight: FontWeight.semibold, color: C.textSecondary },
  typeHint: { fontSize: 11, color: C.textMuted, marginBottom: 12, lineHeight: 16 },
  addExtraActions: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center', justifyContent: 'flex-end', marginTop: 4 },
  cancelExtraBtn: { paddingHorizontal: Spacing.md, paddingVertical: 8 },
  cancelExtraBtnText: { color: C.textSecondary, fontSize: FontSize.sm },
  confirmExtraBtn: { minWidth: 100 },
  extrasNote: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: Spacing.lg,
    backgroundColor: C.surface, borderRadius: Radius.md, padding: Spacing.md,
  },
  extrasNoteText: { color: C.textMuted, fontSize: FontSize.sm },

  // Migration warning
  migrationWarning: {
    flexDirection: 'row', gap: 10, backgroundColor: '#FEF3C7',
    borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.md,
    borderWidth: 1, borderColor: '#FDE68A',
  },
  migrationWarningTitle: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: '#92400E', marginBottom: 4 },
  migrationWarningText: { fontSize: 12, color: '#78350F', marginBottom: 8 },
  migrationSql: {
    backgroundColor: '#1E293B', borderRadius: 6, padding: 10, marginBottom: 4,
  },
  migrationSqlText: { fontSize: 11, color: '#7DD3FC', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  migrationHint: { fontSize: 10, color: '#92400E' },

  // Type picker
  typePickerOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  typePickerSheet: {
    backgroundColor: C.bg,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: Spacing.lg, paddingBottom: 40,
  },
  typePickerHandle: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: C.border, alignSelf: 'center',
    marginTop: 12, marginBottom: 20,
  },
  typePickerTitle: {
    fontSize: FontSize.xl, fontWeight: FontWeight.bold,
    color: C.text, marginBottom: 4,
  },
  typePickerSubtitle: {
    fontSize: FontSize.sm, color: C.textSecondary, marginBottom: Spacing.lg,
  },
  typeCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    borderWidth: 1.5, borderColor: C.border, borderRadius: 16,
    padding: Spacing.md, marginBottom: 12,
    backgroundColor: C.bg,
  },
  typeCardIcon: {
    width: 60, height: 60, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
  },
  typeCardText: { flex: 1 },
  typeCardTitle: {
    fontSize: FontSize.md, fontWeight: FontWeight.bold, color: C.text, marginBottom: 4,
  },
  typeCardDesc: {
    fontSize: FontSize.xs, color: C.textSecondary, lineHeight: 18,
  },
  typePickerCancel: {
    marginTop: 4, paddingVertical: 14, borderRadius: Radius.md,
    backgroundColor: C.surface, alignItems: 'center',
  },
  typePickerCancelText: {
    color: C.textSecondary, fontSize: FontSize.md, fontWeight: FontWeight.semibold,
  },
});
