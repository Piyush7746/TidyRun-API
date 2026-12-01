const express = require('express');
const { supabase } = require('../lib/supabase');

const router = express.Router();

// GET /api/profile - current user's profile row
router.get('/', async (req, res) => {
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', req.user.id)
        .maybeSingle();

    if (error) return res.status(500).json({ error: error.message });
    res.json({ user: { id: req.user.id, email: req.user.email }, profile: data });
});

module.exports = router;
