import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabaseAdmin';

const router = Router();

router.post('/register', async (req, res) => {
  const { user_id, restaurant_name, description, address, cep, category, phone } = req.body as {
    user_id: string;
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

  // Insert restaurant only (no users table write)
  const { error: restErr } = await supabaseAdmin.from('restaurants').insert({
    user_id,
    name: restaurant_name.trim(),
    description: description.trim(),
    address: address.trim(),
    cep: cep || null,
    category: category.trim(),
    status: 'pending',
    is_open: false,
  });

  if (restErr) {
    // If cep column doesn't exist, retry without it
    if (restErr.message?.includes('cep')) {
      const { error: retryErr } = await supabaseAdmin.from('restaurants').insert({
        user_id,
        name: restaurant_name.trim(),
        description: description.trim(),
        address: address.trim(),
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
