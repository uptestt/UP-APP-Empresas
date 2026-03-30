import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabaseAdmin';

const router = Router();

router.post('/register', async (req, res) => {
  const { user_id, name, email, phone, restaurant_name, description, address } = req.body as {
    user_id: string;
    name: string;
    email: string;
    phone?: string;
    restaurant_name: string;
    description?: string;
    address?: string;
  };

  if (!user_id || !name || !email || !restaurant_name) {
    return res.status(400).json({ error: 'Campos obrigatórios ausentes' });
  }

  // 1. Insert / update user profile
  const { error: userErr } = await supabaseAdmin
    .from('users')
    .upsert(
      { id: user_id, name, email, phone: phone || null, role: 'restaurant_owner', status: 'active' },
      { onConflict: 'id' }
    );

  if (userErr) {
    return res.status(500).json({ error: 'Erro ao salvar usuário: ' + userErr.message });
  }

  // 2. Insert restaurant (pending approval, closed by default)
  const { error: restErr } = await supabaseAdmin.from('restaurants').insert({
    user_id,
    name: restaurant_name,
    description: description || null,
    address: address || null,
    status: 'pending',
    is_open: false,
  });

  if (restErr) {
    return res.status(500).json({ error: 'Erro ao salvar restaurante: ' + restErr.message });
  }

  return res.status(201).json({ success: true });
});

export default router;
