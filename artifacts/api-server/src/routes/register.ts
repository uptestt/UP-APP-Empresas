import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabaseAdmin';

const router = Router();

router.post('/register', async (req, res) => {
  const {
    user_id,
    owner_name,
    email,
    restaurant_name,
    description,
    address,
    cep,
    category,
    phone,
  } = req.body as {
    user_id: string;
    owner_name?: string;
    email?: string;
    restaurant_name: string;
    description: string;
    address: string;
    cep?: string;
    category: string;
    phone?: string;
  };

  if (!user_id || !restaurant_name?.trim() || !description?.trim() || !address?.trim() || !category?.trim()) {
    return res.status(400).json({ error: 'Campos obrigatórios ausentes: nome, descrição, endereço e categoria são obrigatórios.' });
  }

  // 1. Salva perfil do usuário (name, email, phone, role)
  const { error: userErr } = await supabaseAdmin.from('users').upsert({
    id: user_id,
    name: owner_name?.trim() || '',
    email: email?.trim() || '',
    phone: phone?.trim() || null,
    role: 'restaurant',
    status: 'active',
  }, { onConflict: 'id' });

  if (userErr) {
    return res.status(500).json({ error: 'Erro ao salvar perfil: ' + userErr.message });
  }

  // 2. Salva restaurante com todos os dados do formulário
  const { error: restErr } = await supabaseAdmin.from('restaurants').insert({
    user_id,
    name: restaurant_name.trim(),
    description: description.trim(),
    address: address.trim(),
    cep: cep?.replace(/\D/g, '') || null,
    category: category.trim(),
    phone: phone?.trim() || null,
    owner_name: owner_name?.trim() || null,
    status: 'pending',
    is_open: false,
  });

  if (restErr) {
    // Colunas phone/owner_name ainda não existem — salva sem elas
    if (restErr.message?.includes('phone') || restErr.message?.includes('owner_name')) {
      const { error: retryErr } = await supabaseAdmin.from('restaurants').insert({
        user_id,
        name: restaurant_name.trim(),
        description: description.trim(),
        address: address.trim(),
        cep: cep?.replace(/\D/g, '') || null,
        category: category.trim(),
        status: 'pending',
        is_open: false,
      });
      if (retryErr) {
        return res.status(500).json({ error: 'Erro ao salvar restaurante: ' + retryErr.message });
      }
    } else {
      return res.status(500).json({ error: 'Erro ao salvar restaurante: ' + restErr.message });
    }
  }

  return res.status(201).json({ success: true });
});

export default router;
