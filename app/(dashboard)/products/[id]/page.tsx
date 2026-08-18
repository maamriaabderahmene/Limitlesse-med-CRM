'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Stack, TextField, Button, IconButton,
  Alert, Switch, FormControlLabel, CircularProgress,
} from '@mui/material';
import { ArrowLeft, Trash2, Plus, Upload, Save } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';

interface VariationOption {
  value: string;
  sku: string;
  price: number;
  stock: number;
  barcode: string;
  image: string;
}

interface VariationGroup {
  name: string;
  options: VariationOption[];
}

export default function EditProductPage() {
  const router = useRouter();
  const params = useParams();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [variationGroups, setVariationGroups] = useState<VariationGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [newGroupName, setNewGroupName] = useState('');

  const loadProduct = useCallback(async () => {
    try {
      const res = await fetch(`/api/products/${params.id}`);
      const json = await res.json();
      if (json.success) {
        const p = json.data;
        setName(p.name);
        setDescription(p.description || '');
        setCategory(p.category);
        setBrand(p.brand || '');
        setImages(p.images || []);
        setIsActive(p.isActive);
        setVariationGroups(p.variationGroups || []);
      }
    } catch {
      setError('Failed to load product');
    }
    setLoading(false);
  }, [params.id]);

  useEffect(() => { loadProduct(); }, [loadProduct]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const json = await res.json();
      if (json.success) setImages((prev) => [...prev, json.data.url]);
    } catch {}
  };

  const addGroup = () => {
    const n = newGroupName.trim();
    if (!n) return;
    setVariationGroups((prev) => [...prev, { name: n, options: [] }]);
    setNewGroupName('');
  };

  const removeGroup = (i: number) => setVariationGroups((prev) => prev.filter((_, j) => j !== i));

  const addOption = (gi: number) => {
    setVariationGroups((prev) => prev.map((g, i) =>
      i === gi ? { ...g, options: [...g.options, { value: '', sku: '', price: 0, stock: 0, barcode: '', image: '' }] } : g
    ));
  };

  const updateOption = (gi: number, oi: number, field: keyof VariationOption, value: string | number) => {
    setVariationGroups((prev) => prev.map((g, i) =>
      i === gi ? { ...g, options: g.options.map((o, j) => j === oi ? { ...o, [field]: value } : o) } : g
    ));
  };

  const removeOption = (gi: number, oi: number) => {
    setVariationGroups((prev) => prev.map((g, i) =>
      i === gi ? { ...g, options: g.options.filter((_, j) => j !== oi) } : g
    ));
  };

  const handleSave = async () => {
    if (!name.trim() || !category.trim()) {
      setError('Name and category are required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/products/${params.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, category, brand, images, isActive, variationGroups }),
      });
      const json = await res.json();
      if (json.success) {
        router.push('/products');
      } else {
        setError(json.error?.message || 'Failed to update');
      }
    } catch {
      setError('Failed to update product');
    }
    setSaving(false);
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ p: 3, maxWidth: 900 }}>
      <Stack direction="row" alignItems="center" spacing={1} mb={3}>
        <IconButton onClick={() => router.push('/products')}><ArrowLeft size={20} /></IconButton>
        <Typography variant="h5" fontWeight={700}>Edit Product</Typography>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Stack spacing={3}>
        <Paper sx={{ p: 3 }} variant="outlined">
          <Typography variant="subtitle1" fontWeight={600} mb={2}>Basic Information</Typography>
          <Stack spacing={2}>
            <TextField label="Product Name" fullWidth size="small" value={name} onChange={(e) => setName(e.target.value)} />
            <TextField label="Description" fullWidth size="small" multiline rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            <Stack direction="row" spacing={2}>
              <TextField label="Category" fullWidth size="small" value={category} onChange={(e) => setCategory(e.target.value)} />
              <TextField label="Brand" fullWidth size="small" value={brand} onChange={(e) => setBrand(e.target.value)} />
            </Stack>
            <FormControlLabel control={<Switch checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />} label="Active" />
          </Stack>
        </Paper>

        <Paper sx={{ p: 3 }} variant="outlined">
          <Typography variant="subtitle1" fontWeight={600} mb={2}>Images</Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {images.map((url, i) => (
              <Box key={i} sx={{ position: 'relative', width: 80, height: 80 }}>
                <Box component="img" src={url} alt="" sx={{ width: 80, height: 80, borderRadius: 1, objectFit: 'cover' }} />
                <IconButton size="small" sx={{ position: 'absolute', top: -6, right: -6, bgcolor: 'error.main', color: '#fff' }}
                  onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}>
                  <Trash2 size={12} />
                </IconButton>
              </Box>
            ))}
            <Button variant="outlined" component="label" sx={{ width: 80, height: 80, borderStyle: 'dashed' }}>
              <Upload size={20} />
              <input type="file" accept="image/*" hidden onChange={handleImageUpload} />
            </Button>
          </Stack>
        </Paper>

        <Paper sx={{ p: 3 }} variant="outlined">
          <Typography variant="subtitle1" fontWeight={600} mb={2}>Variation Groups</Typography>
          <Stack direction="row" spacing={1} mb={2}>
            <TextField size="small" placeholder="Group name" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} />
            <Button variant="outlined" size="small" onClick={addGroup} startIcon={<Plus size={14} />}>Add Group</Button>
          </Stack>

          {variationGroups.map((group, gi) => (
            <Paper key={gi} variant="outlined" sx={{ p: 2, mb: 2, bgcolor: 'action.hover' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography variant="subtitle2" fontWeight={600}>{group.name}</Typography>
                <Stack direction="row" spacing={0.5}>
                  <Button size="small" variant="text" onClick={() => addOption(gi)} startIcon={<Plus size={12} />}>Add Option</Button>
                  <IconButton size="small" color="error" onClick={() => removeGroup(gi)}><Trash2 size={14} /></IconButton>
                </Stack>
              </Stack>
              {group.options.map((opt, oi) => (
                <Box key={oi} sx={{ borderBottom: '1px solid', borderColor: 'divider', pb: 1.5, mb: 1.5 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>Option {oi + 1}</Typography>
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1}>
                      <TextField size="small" label="Value" value={opt.value} onChange={(e) => updateOption(gi, oi, 'value', e.target.value)} sx={{ flex: 1 }} />
                      <TextField size="small" label="SKU" value={opt.sku} onChange={(e) => updateOption(gi, oi, 'sku', e.target.value)} sx={{ flex: 1 }} />
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <TextField size="small" label="Price" type="number" value={opt.price} onChange={(e) => updateOption(gi, oi, 'price', Number(e.target.value))} sx={{ flex: 1 }} />
                      <TextField size="small" label="Stock" type="number" value={opt.stock} onChange={(e) => updateOption(gi, oi, 'stock', Number(e.target.value))} sx={{ flex: 1 }} />
                      <TextField size="small" label="Barcode" value={opt.barcode} onChange={(e) => updateOption(gi, oi, 'barcode', e.target.value)} sx={{ flex: 1 }} />
                    </Stack>
                  </Stack>
                  <Button size="small" color="error" startIcon={<Trash2 size={12} />} onClick={() => removeOption(gi, oi)} sx={{ mt: 1 }}>Remove</Button>
                </Box>
              ))}
            </Paper>
          ))}
        </Paper>

        <Stack direction="row" spacing={2} justifyContent="flex-end">
          <Button variant="outlined" onClick={() => router.push('/products')}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving} startIcon={saving ? <CircularProgress size={16} /> : <Save size={16} />}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}
