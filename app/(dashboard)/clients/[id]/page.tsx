'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Box, Button, Card, CardContent, Chip, Dialog, DialogTitle, DialogContent,
  DialogActions, IconButton, Stack, Tab, Tabs, TextField, Typography, Alert,
  Avatar, Grid, Autocomplete, CircularProgress, Paper,
} from '@mui/material';
import {
  ArrowBack, Person, Phone, Email, Business, LocationOn, Notes,
  ShoppingCart, Add, Delete, Poll, Link as LinkIcon, WhatsApp, Message, History,
  Remove, Edit as EditIcon,
} from '@mui/icons-material';
import { useClientDetail } from '@/hooks/useClients';
import { useSurveys } from '@/hooks/useSurveys';
import { useAddPurchase, useDeletePurchase } from '@/hooks/usePurchases';
import { useContactHistory, useAddContactNote, useDeleteContactNote, useUpdateContactNote } from '@/hooks/useContactNotes';
import { useProducts } from '@/hooks/useProducts';
import { formatCurrency } from '@/lib/utils/format';
import { InlineWhatsAppChat } from '@/components/whatsapp';
import { useAgentSession } from '@/hooks/useAgentSession';
import { formatDistanceToNow } from 'date-fns';
import { useTranslation } from 'react-i18next';

const statusColors: Record<string, 'warning' | 'success' | 'error' | 'info' | 'default'> = {
  DRAFT: 'warning', PUBLISHED: 'success', CLOSED: 'error', EXPIRED: 'default',
};

interface PurchaseItem {
  productId: string;
  productName: string;
  variationGroup: string;
  variationValue: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export default function ClientDetailPage() {
  const { t } = useTranslation();
  const formatRelative = (dateStr: string | null | undefined): string => {
    if (!dateStr) return t('common.none');
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
  };
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: clientData, isLoading, isError, refetch } = useClientDetail(id);
  const client = clientData?.data as Record<string, unknown> | undefined;

  const { data: surveysData } = useSurveys({ clientId: id, limit: 50 });
  const surveys = surveysData?.data ?? [];
  const waSession = useAgentSession();

  const { data: contactHistoryData, refetch: refetchHistory } = useContactHistory(id);
  const contactHistory = contactHistoryData?.data as Record<string, unknown> | undefined;

  const addPurchase = useAddPurchase(id);
  const deletePurchase = useDeletePurchase(id);
  const addNote = useAddContactNote(id);
  const deleteNote = useDeleteContactNote(id);
  const updateNote = useUpdateContactNote(id);

  const [tab, setTab] = useState(0);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [purchaseError, setPurchaseError] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [whatsappChatOpen, setWhatsappChatOpen] = useState(false);

  const [productSearch, setProductSearch] = useState('');
  const { data: productsData } = useProducts({ search: productSearch || undefined, limit: 20 });
  const products = productsData?.data ?? [];

  const [cartItems, setCartItems] = useState<PurchaseItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Record<string, unknown> | null>(null);
  const [selectedVariation, setSelectedVariation] = useState<Record<string, unknown> | null>(null);
  const [quantity, setQuantity] = useState(1);

  // Notes state
  const [noteText, setNoteText] = useState('');
  const [editNoteId, setEditNoteId] = useState<string | null>(null);
  const [editNoteText, setEditNoteText] = useState('');

  const timeline = (contactHistory?.timeline as Record<string, unknown>[]) ?? [];
  const summary = (contactHistory?.summary as string) ?? 'Never Contacted';

  const handleAddToCart = () => {
    if (!selectedProduct || !selectedVariation) return;
    const product = selectedProduct as Record<string, unknown>;
    const variation = selectedVariation as Record<string, unknown>;
    const variationGroup = (product.variationGroups as Record<string, unknown>[] | undefined)?.[0];

    setCartItems((prev) => [
      ...prev,
      {
        productId: product._id as string,
        productName: product.name as string,
        variationGroup: variationGroup?.name as string || '',
        variationValue: variation.value as string || '',
        sku: variation.sku as string || '',
        quantity,
        unitPrice: variation.price as number || 0,
        subtotal: quantity * (variation.price as number || 0),
      },
    ]);
    setSelectedProduct(null);
    setSelectedVariation(null);
    setQuantity(1);
  };

  const removeCartItem = (index: number) => {
    setCartItems((prev) => prev.filter((_, i) => i !== index));
  };

  const updateCartQty = (index: number, qty: number) => {
    setCartItems((prev) => prev.map((item, i) =>
      i === index ? { ...item, quantity: Math.max(1, qty), subtotal: Math.max(1, qty) * item.unitPrice } : item
    ));
  };

  const totalPurchaseAmount = cartItems.reduce((sum, item) => sum + item.subtotal, 0);

  const handleSavePurchase = async () => {
    if (cartItems.length === 0) return;
    setPurchaseError('');
    try {
      await addPurchase.mutateAsync({
        items: cartItems,
        totalAmount: totalPurchaseAmount,
        currency: 'DZD',
        date: new Date().toISOString(),
      });
      setCartItems([]);
      setPurchaseOpen(false);
      refetchHistory();
    } catch (err) {
      setPurchaseError((err as Error).message);
    }
  };

  const handleDeletePurchase = async (purchaseId: string) => {
    try {
      await deletePurchase.mutateAsync(purchaseId);
      setDeleteConfirm(null);
    } catch {}
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    try {
      await addNote.mutateAsync({ note: noteText.trim() });
      setNoteText('');
      refetchHistory();
    } catch {}
  };

  const handleUpdateNote = async () => {
    if (!editNoteId || !editNoteText.trim()) return;
    try {
      await updateNote.mutateAsync({ noteId: editNoteId, data: { note: editNoteText.trim() } });
      setEditNoteId(null);
      setEditNoteText('');
      refetchHistory();
    } catch {}
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      await deleteNote.mutateAsync(noteId);
      refetchHistory();
    } catch {}
  };

  if (isLoading) {
    return <Box sx={{ p: 3, display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;
  }

  if (isError || !client) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Typography variant="h6" color="error" gutterBottom>{t('errors.serverError')}</Typography>
        <Button variant="outlined" onClick={() => refetch()}>{t('common.retry')}</Button>
      </Box>
    );
  }

  const assignedUser = client.assignedTo as Record<string, unknown> | null;
  const sourceBusiness = client.businessId as Record<string, unknown> | null;
  const purchases = (client.purchases as Array<Record<string, unknown>>) ?? [];
  const totalAmount = (client.totalPurchaseAmount as number) ?? 0;
  const clientPhone = ((client.phoneNumbers as string[]) ?? [])[0] || '';

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" alignItems="center" spacing={2} mb={3}>
        <IconButton onClick={() => router.push('/clients')} size="small"><ArrowBack /></IconButton>
        <Avatar sx={{ bgcolor: 'primary.main', width: 40, height: 40 }}><Person /></Avatar>
        <Box>
          <Typography variant="h5" fontWeight={700}>{client.fullName as string}</Typography>
          <Typography variant="body2" color="text.secondary" fontFamily="monospace">{client.clientId as string}</Typography>
        </Box>
      </Stack>

      {/* Last Contact Summary */}
      <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: 'action.hover' }}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <History fontSize="small" color="action" />
          <Typography variant="body2" fontWeight={600}>Last Contact:</Typography>
          <Typography variant="body2" color="text.secondary">{summary}</Typography>
        </Stack>
      </Paper>

      <Grid container spacing={3}>
        {/* Left Panel */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Stack spacing={3}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom fontWeight={600}>{t('client.contactInfo')}</Typography>
                <Stack spacing={2}>
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <Phone fontSize="small" color="action" />
                    <Typography variant="body2">{((client.phoneNumbers as string[]) ?? []).join(', ') || '-'}</Typography>
                  </Stack>
                  {(client.email as string) && (
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Email fontSize="small" color="action" />
                      <Typography variant="body2">{client.email as string}</Typography>
                    </Stack>
                  )}
                  {(client.companyName as string) && (
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Business fontSize="small" color="action" />
                      <Typography variant="body2">{client.companyName as string}</Typography>
                    </Stack>
                  )}
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <LocationOn fontSize="small" color="action" />
                    <Typography variant="body2">
                      {t('business.wilaya')} {client.wilayaCode as string}{client.address ? ` — ${client.address as string}` : ''}
                    </Typography>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>

            {sourceBusiness && (
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle2" color="text.secondary" gutterBottom fontWeight={600}>{t('client.sourceBusiness')}</Typography>
                  <Chip icon={<LinkIcon />} label={(sourceBusiness.businessName as string) || (sourceBusiness.bizId as string)}
                    component="a" href={`/businesses/${sourceBusiness._id as string}`} clickable color="info" variant="outlined" size="small" />
                </CardContent>
              </Card>
            )}

            <Card variant="outlined">
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom fontWeight={600}>{t('business.assignedTo')}</Typography>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Avatar sx={{ width: 28, height: 28, fontSize: 14 }}>{(assignedUser?.fullName as string)?.[0] ?? '—'}</Avatar>
                  <Typography variant="body2">{assignedUser?.fullName as string ?? t('common.none')}</Typography>
                </Stack>
              </CardContent>
            </Card>

            {clientPhone && (
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle2" color="text.secondary" gutterBottom fontWeight={600}>WhatsApp</Typography>
                  <Stack spacing={1}>
                    <Button variant="contained" size="small" startIcon={<WhatsApp />}
                      onClick={() => setWhatsappChatOpen(true)}>
                      Send WhatsApp Message
                    </Button>
                    <Button variant="text" size="small"
                      onClick={() => {
                        const chatId = clientPhone.replace(/\D/g, '');
                        window.open(`/whatsapp/conversations/${encodeURIComponent(`${chatId}@c.us`)}`, '_blank');
                      }}>
                      Open Full Conversation
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            )}

            <Card variant="outlined" sx={{ bgcolor: 'success.main', color: 'success.contrastText' }}>
              <CardContent>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>{t('client.totalPurchases')}</Typography>
                <Typography variant="h4" fontWeight={700}>{formatCurrency(totalAmount, 'DZD')}</Typography>
                <Typography variant="caption" sx={{ opacity: 0.8 }}>{t('client.transactions', { count: purchases.length })}</Typography>
              </CardContent>
            </Card>

            <Button variant="contained" startIcon={<Add />} onClick={() => setPurchaseOpen(true)} fullWidth>
              {t('client.addPurchase')}
            </Button>
          </Stack>
        </Grid>

        {/* Right Panel */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Card variant="outlined">
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
              <Tab label={t('client.purchases')} icon={<ShoppingCart fontSize="small" />} iconPosition="start" />
              <Tab label="Surveys" icon={<Poll fontSize="small" />} iconPosition="start" />
              <Tab label="WhatsApp" icon={<WhatsApp fontSize="small" />} iconPosition="start" />
              <Tab label="Communication History" icon={<History fontSize="small" />} iconPosition="start" />
            </Tabs>

            {/* Tab 1: Purchases */}
            {tab === 0 && (
              <Box sx={{ p: 2, maxHeight: 600, overflow: 'auto' }}>
                {purchases.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" textAlign="center" py={4}>{t('client.noPurchases')}</Typography>
                ) : (
                  <Stack spacing={2}>
                    {purchases.map((p) => (
                      <Card key={p.purchaseId as string} variant="outlined">
                        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                            <Box sx={{ flex: 1 }}>
                              <Typography variant="body2" fontWeight={700} color="success.main">
                                {formatCurrency(p.totalAmount as number, (p.currency as string) || 'DZD')}
                              </Typography>
                              {(p.items as Array<Record<string, unknown>>)?.map((item, idx) => (
                                <Typography key={idx} variant="caption" color="text.secondary" display="block">
                                  {item.productName as string} {item.variationValue ? `(${item.variationValue})` : ''} x{item.quantity as number}
                                  {' — '}{formatCurrency(item.subtotal as number)}
                                </Typography>
                              ))}
                              <Typography variant="caption" color="text.disabled" display="block">
                                {formatRelative(p.date as string)}
                              </Typography>
                            </Box>
                            <IconButton size="small" color="error"
                              onClick={() => setDeleteConfirm(p.purchaseId as string)}>
                              <Delete fontSize="small" />
                            </IconButton>
                          </Stack>
                        </CardContent>
                      </Card>
                    ))}
                  </Stack>
                )}
              </Box>
            )}

            {/* Tab 2: Surveys */}
            {tab === 1 && (
              <Box sx={{ p: 2, maxHeight: 600, overflow: 'auto' }}>
                {surveys.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" textAlign="center" py={4}>{t('client.noSurveys')}</Typography>
                ) : (
                  <Stack spacing={1.5}>
                    {surveys.map((s: Record<string, unknown>) => (
                      <Card key={s._id as string} variant="outlined" sx={{ cursor: 'pointer', '&:hover': { borderColor: 'primary.main' } }}
                        onClick={() => router.push(`/surveys/results/${s._id as string}`)}>
                        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Box>
                              <Typography variant="body2" fontWeight={600}>
                                {(s.surveyTypeId as Record<string, unknown>)?.title as string ?? t('survey.single')}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">{s.surveyId as string}</Typography>
                            </Box>
                            <Chip label={s.status as string} color={statusColors[s.status as string] ?? 'default'} size="small" />
                          </Stack>
                        </CardContent>
                      </Card>
                    ))}
                  </Stack>
                )}
              </Box>
            )}

            {/* Tab 3: WhatsApp inline chat */}
            {tab === 2 && (
              <Box sx={{ p: 2, height: 600 }}>
                {clientPhone ? (
                  <InlineWhatsAppChat
                    phone={clientPhone}
                    contactName={
                      client?.firstName && client?.lastName
                        ? `${client.firstName} ${client.lastName}`
                        : (client?.name as string || clientPhone)
                    }
                    hasSession={waSession.hasSession}
                  />
                ) : (
                  <Typography variant="body2" color="text.secondary" textAlign="center" py={4}>
                    No phone number on file
                  </Typography>
                )}
              </Box>
            )}

            {/* Tab 4: Communication History */}
            {tab === 3 && (
              <Box sx={{ p: 2, maxHeight: 600, overflow: 'auto' }}>
                {/* Add Note */}
                <Paper variant="outlined" sx={{ p: 2, mb: 2, bgcolor: 'action.hover' }}>
                  <Typography variant="subtitle2" fontWeight={600} mb={1}>Add Note</Typography>
                  <Stack direction="row" spacing={1}>
                    <TextField size="small" fullWidth multiline maxRows={3} placeholder="Write a note..."
                      value={noteText} onChange={(e) => setNoteText(e.target.value)} />
                    <Button variant="contained" size="small" onClick={handleAddNote}
                      disabled={!noteText.trim() || addNote.isPending}>Add</Button>
                  </Stack>
                </Paper>

                {timeline.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" textAlign="center" py={4}>No communication history</Typography>
                ) : (
                  <Stack spacing={1.5}>
                    {timeline.map((entry, i) => (
                      <Paper key={entry._id as string || i} variant="outlined" sx={{ p: 2 }}>
                        <Stack direction="row" spacing={1.5} alignItems="flex-start">
                          <Avatar sx={{ width: 28, height: 28, bgcolor: entry.type === 'note' ? 'info.main' : 'success.main', fontSize: 14 }}>
                            {entry.type === 'note' ? <Notes fontSize="small" /> : <Message fontSize="small" />}
                          </Avatar>
                          <Box sx={{ flex: 1 }}>
                            <Stack direction="row" justifyContent="space-between" alignItems="center">
                              <Typography variant="caption" fontWeight={600}>
                                {entry.type === 'note' ? 'Note' : entry.fromMe ? 'Sent' : 'Received'}
                              </Typography>
                              <Typography variant="caption" color="text.disabled">
                                {formatRelative(entry.createdAt as string)}
                              </Typography>
                            </Stack>
                            {entry.type === 'note' ? (
                              <>
                                {editNoteId === entry.noteId ? (
                                  <Stack direction="row" spacing={1} mt={0.5}>
                                    <TextField size="small" fullWidth multiline value={editNoteText}
                                      onChange={(e) => setEditNoteText(e.target.value)} />
                                    <Button size="small" variant="contained" onClick={handleUpdateNote}>Save</Button>
                                    <Button size="small" onClick={() => setEditNoteId(null)}>Cancel</Button>
                                  </Stack>
                                ) : (
                                  <>
                                    <Typography variant="body2" mt={0.5}>{entry.note as string}</Typography>
                                    <Stack direction="row" spacing={0.5} mt={0.5}>
                                      <IconButton size="small" onClick={() => {
                                        setEditNoteId(entry.noteId as string);
                                        setEditNoteText(entry.note as string);
                                      }}><EditIcon fontSize="small" /></IconButton>
                                      <IconButton size="small" color="error" onClick={() => handleDeleteNote(entry.noteId as string)}>
                                        <Delete fontSize="small" />
                                      </IconButton>
                                    </Stack>
                                  </>
                                )}
                              </>
                            ) : (
                              <Box>
                                <Typography variant="body2" mt={0.5}>{entry.body as string || (entry.mediaUrl ? '[Media]' : '')}</Typography>
                                {clientPhone && (
                                  <Button size="small" variant="text" startIcon={<WhatsApp fontSize="small" />} sx={{ mt: 0.5, fontSize: 12 }}
                                    onClick={() => {
                                      const chatId = clientPhone.replace(/\D/g, '');
                                      window.open(`/whatsapp/conversations/${encodeURIComponent(`${chatId}@c.us`)}`, '_blank');
                                    }}>
                                    Open Conversation
                                  </Button>
                                )}
                              </Box>
                            )}
                          </Box>
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                )}
              </Box>
            )}
          </Card>
        </Grid>
      </Grid>

      {/* POS Purchase Dialog */}
      <Dialog open={purchaseOpen} onClose={() => setPurchaseOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>New Purchase — POS</DialogTitle>
        <DialogContent>
          <Stack spacing={2} pt={1}>
            {purchaseError && <Alert severity="error">{purchaseError}</Alert>}

            <Typography variant="subtitle2" fontWeight={600}>Add Items</Typography>

            <Autocomplete
              options={products}
              getOptionLabel={(o: Record<string, unknown>) => `${o.name as string}${o.brand ? ` (${o.brand})` : ''}`}
              value={selectedProduct}
              onChange={(_, v) => {
                setSelectedProduct(v as Record<string, unknown> | null);
                setSelectedVariation(null);
              }}
              onInputChange={(_, v) => setProductSearch(v)}
              renderInput={(params) => <TextField {...params} size="small" label="Search products..." />}
              isOptionEqualToValue={(o, v) => o._id === v._id}
              sx={{ minWidth: 400 }}
            />

            {selectedProduct && (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={600}>
                  {selectedProduct.name as string}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {(selectedProduct.variationGroups as Array<Record<string, unknown>>)?.map((g) => g.name as string).join(', ') || 'No variations'}
                </Typography>

                {(selectedProduct.variationGroups as Array<Record<string, unknown>>)?.map((group, gi) => (
                  <Box key={gi} sx={{ mt: 1.5 }}>
                    <Typography variant="caption" fontWeight={600}>{group.name as string}</Typography>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                      {(group.options as Array<Record<string, unknown>>)?.map((opt, oi) => (
                        <Chip key={oi} label={`${opt.value as string} — ${formatCurrency(opt.price as number)}`}
                          variant={selectedVariation === opt ? 'filled' : 'outlined'}
                          color={selectedVariation === opt ? 'primary' : 'default'}
                          size="small"
                          onClick={() => setSelectedVariation(opt as Record<string, unknown>)}
                          sx={{ cursor: 'pointer' }}
                        />
                      ))}
                    </Stack>
                  </Box>
                ))}

                {selectedVariation && (
                  <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 2 }}>
                    <TextField size="small" label="Quantity" type="number" value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      slotProps={{ htmlInput: { min: 1 } }}
                      sx={{ width: 100 }} />
                    <Typography variant="body2" color="text.secondary">
                      Unit Price: {formatCurrency(selectedVariation.price as number)}
                    </Typography>
                    <Typography variant="body2" fontWeight={600}>
                      Subtotal: {formatCurrency(quantity * (selectedVariation.price as number || 0))}
                    </Typography>
                    <Button variant="contained" size="small" onClick={handleAddToCart}>Add to Cart</Button>
                  </Stack>
                )}
              </Paper>
            )}

            {/* Cart */}
            {cartItems.length > 0 && (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={600} mb={1}>Cart ({cartItems.length} items)</Typography>
                {cartItems.map((item, i) => (
                  <Stack key={i} direction="row" alignItems="center" spacing={1} sx={{ py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="body2">{item.productName} {item.variationValue ? `(${item.variationValue})` : ''}</Typography>
                      <Typography variant="caption" color="text.secondary">SKU: {item.sku} | {formatCurrency(item.unitPrice)} each</Typography>
                    </Box>
                    <IconButton size="small" onClick={() => updateCartQty(i, item.quantity - 1)}><Remove fontSize="small" /></IconButton>
                    <Typography variant="body2" fontWeight={600} sx={{ minWidth: 24, textAlign: 'center' }}>{item.quantity}</Typography>
                    <IconButton size="small" onClick={() => updateCartQty(i, item.quantity + 1)}><Add fontSize="small" /></IconButton>
                    <Typography variant="body2" fontWeight={600} sx={{ minWidth: 80, textAlign: 'right' }}>{formatCurrency(item.subtotal)}</Typography>
                    <IconButton size="small" color="error" onClick={() => removeCartItem(i)}><Delete fontSize="small" /></IconButton>
                  </Stack>
                ))}
                <Stack direction="row" justifyContent="flex-end" sx={{ mt: 1, pt: 1, borderTop: '2px solid', borderColor: 'primary.main' }}>
                  <Typography variant="h6" fontWeight={700}>Total: {formatCurrency(totalPurchaseAmount)}</Typography>
                </Stack>
              </Paper>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setPurchaseOpen(false); setCartItems([]); }}>Cancel</Button>
          <Button variant="contained" onClick={handleSavePurchase}
            disabled={cartItems.length === 0 || addPurchase.isPending}>
            {addPurchase.isPending ? 'Saving...' : `Save Purchase (${formatCurrency(totalPurchaseAmount)})`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Purchase Confirmation */}
      <Dialog open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)} maxWidth="xs">
        <DialogTitle>{t('client.deletePurchase')}</DialogTitle>
        <DialogContent><Typography variant="body2">{t('client.deletePurchaseConfirm')}</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirm(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" color="error" onClick={() => deleteConfirm && handleDeletePurchase(deleteConfirm)}>
            {t('common.delete')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={whatsappChatOpen} onClose={() => setWhatsappChatOpen(false)} maxWidth="sm" fullWidth>
        <DialogContent sx={{ p: 0, bgcolor: '#1a1d23' }}>
          <InlineWhatsAppChat
            phone={clientPhone}
            contactName={client?.firstName && client?.lastName ? `${client.firstName} ${client.lastName}` : (client?.name as string || clientPhone)}
            hasSession={waSession.hasSession}
            height={500}
            onClose={() => setWhatsappChatOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </Box>
  );
}
