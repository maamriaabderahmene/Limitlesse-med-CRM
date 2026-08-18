'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Stack, TextField, CircularProgress, Chip, IconButton,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TablePagination, Button, Select, MenuItem, FormControl, InputLabel,
} from '@mui/material';
import { Package, Plus, Edit3, Search, Image } from 'lucide-react';
import { useRouter } from 'next/navigation';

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

interface ProductEntry {
  _id: string;
  productId: string;
  name: string;
  description: string;
  category: string;
  brand: string;
  images: string[];
  isActive: boolean;
  variationGroups: VariationGroup[];
  createdAt: string;
}

export default function ProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<ProductEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [categories, setCategories] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page + 1),
        limit: String(rowsPerPage),
      });
      if (search) params.set('search', search);
      if (categoryFilter) params.set('category', categoryFilter);
      const res = await fetch(`/api/products?${params}`);
      const json = await res.json();
      if (json.success) {
        setProducts(json.data || []);
        setTotal(json.meta?.total || 0);
      }
    } catch {
      console.error('Failed to load products');
    }
    setLoading(false);
  }, [page, rowsPerPage, search, categoryFilter]);

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/products/categories');
      const json = await res.json();
      if (json.success) setCategories(json.data || []);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadCategories(); }, [loadCategories]);

  return (
    <Box sx={{ p: 3, maxWidth: 1200 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Package size={28} />
          <Typography variant="h5" fontWeight={700}>Products</Typography>
        </Stack>
        <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => router.push('/products/new')}>
          Add Product
        </Button>
      </Stack>

      <Stack direction="row" spacing={2} mb={3}>
        <TextField
          size="small"
          placeholder="Search products..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          slotProps={{ input: { startAdornment: <Search size={16} style={{ marginRight: 8, color: '#6b7280' }} /> } }}
          sx={{ minWidth: 280 }}
        />
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Category</InputLabel>
          <Select value={categoryFilter} label="Category" onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}>
            <MenuItem value="">All</MenuItem>
            {categories.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
          </Select>
        </FormControl>
      </Stack>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell>Brand</TableCell>
                  <TableCell>Variations</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {products.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">No products found</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  products.map((p) => (
                    <TableRow key={p._id} hover sx={{ cursor: 'pointer' }} onClick={() => router.push(`/products/${p._id}`)}>
                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          {p.images?.[0] ? (
                            <Box component="img" src={p.images[0]} alt="" sx={{ width: 40, height: 40, borderRadius: 1, objectFit: 'cover' }} />
                          ) : (
                            <Box sx={{ width: 40, height: 40, borderRadius: 1, bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <Image size={20} color="#9ca3af" />
                            </Box>
                          )}
                          <Typography variant="body2" fontWeight={600}>{p.name}</Typography>
                        </Stack>
                      </TableCell>
                      <TableCell><Chip label={p.category} size="small" variant="outlined" /></TableCell>
                      <TableCell><Typography variant="body2">{p.brand || '—'}</Typography></TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {p.variationGroups?.reduce((acc, g) => acc + g.options.length, 0) || 0} options
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={p.isActive ? 'Active' : 'Inactive'} size="small" color={p.isActive ? 'success' : 'default'} />
                      </TableCell>
                      <TableCell align="right">
                        <IconButton size="small" onClick={(e) => { e.stopPropagation(); router.push(`/products/${p._id}`); }}>
                          <Edit3 size={14} />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={total}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
          />
        </Paper>
      )}
    </Box>
  );
}
