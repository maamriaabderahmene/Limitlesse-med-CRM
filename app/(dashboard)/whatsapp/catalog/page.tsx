'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Stack, Chip, Card, CardContent, CardMedia, CardActions, Alert,
  Grid, IconButton,
} from '@mui/material';
import { ShoppingBag, ExternalLink, RefreshCw } from 'lucide-react';

export default function CatalogPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [catalogInfo, setCatalogInfo] = useState<any>(null);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [prodRes, infoRes] = await Promise.all([
        fetch('/api/whatsapp/catalog/products'),
        fetch('/api/whatsapp/catalog'),
      ]);
      const prodJson = await prodRes.json();
      const infoJson = await infoRes.json();
      if (prodJson.success) setProducts(Array.isArray(prodJson.data) ? prodJson.data : []);
      if (infoJson.success) setCatalogInfo(infoJson.data);
    } catch {
      setError('Failed to load catalog');
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  return (
    <Box sx={{ p: 3, maxWidth: 1200 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <ShoppingBag size={28} />
          <Typography variant="h5" fontWeight={700}>Product Catalog</Typography>
        </Stack>
        <IconButton onClick={loadData}><RefreshCw size={18} /></IconButton>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {catalogInfo && (
        <Paper sx={{ p: 2, mb: 3 }} variant="outlined">
          <Stack direction="row" spacing={3} alignItems="center">
            <Typography variant="subtitle2">Catalog</Typography>
            {catalogInfo.name && <Chip label={catalogInfo.name} size="small" />}
            {catalogInfo.productCount !== undefined && (
              <Chip label={`${catalogInfo.productCount} products`} size="small" variant="outlined" />
            )}
          </Stack>
        </Paper>
      )}

      <Grid container spacing={2}>
        {products.map((product: any) => (
          <Grid size={{ xs: 12, sm: 6, md: 4 }} key={product.id}>
            <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              {product.imageUrl && (
                <CardMedia component="img" height={180} image={product.imageUrl} alt={product.name} sx={{ objectFit: 'cover' }} />
              )}
              <CardContent sx={{ flexGrow: 1 }}>
                <Typography variant="subtitle1" fontWeight={600} gutterBottom>{product.name}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {product.description || 'No description'}
                </Typography>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="h6" color="success.main" fontWeight={700}>
                    {product.currency || '$'}{product.price?.toFixed(2) || '0.00'}
                  </Typography>
                  {product.availability && (
                    <Chip label={product.availability} size="small" variant="outlined" color={product.availability === 'in stock' ? 'success' : 'default'} />
                  )}
                </Stack>
              </CardContent>
              {product.url && (
                <CardActions>
                  <IconButton size="small" href={product.url} target="_blank" rel="noopener">
                    <ExternalLink size={16} />
                  </IconButton>
                </CardActions>
              )}
            </Card>
          </Grid>
        ))}
        {products.length === 0 && (
          <Grid size={{ xs: 12 }}>
            <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
              <ShoppingBag size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
              <Typography color="text.secondary">No products found</Typography>
              <Typography variant="caption" color="text.disabled">Products from your WhatsApp catalog will appear here</Typography>
            </Paper>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}
