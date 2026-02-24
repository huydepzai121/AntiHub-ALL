'use client';

import { useEffect, useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import {
  deleteAPIKey,
  generateAPIKey,
  getAPIKey,
  getAPIKeys,
  updateAPIKeyType,
  getCodexFallbackConfig,
  getCurrentUser,
  getKiroSubscriptionModelRules,
  getOpenAIModels,
  getUiDefaultChannels,
  saveCodexFallbackConfig,
  saveUiDefaultChannels,
  upsertKiroSubscriptionModelRule,
  clearCodexFallbackConfig,
  type AccountsDefaultChannel,
  type KiroSubscriptionModelRule,
  type OpenAIModel,
  type PluginAPIKey,
  type UserResponse,
  type UsageDefaultChannel,
} from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { IconCopy, IconKey, IconTrash, IconEye, IconEyeOff, IconSettings, IconPlus, IconInfoCircle, IconAlertTriangle, IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { MorphingSquare } from '@/components/ui/morphing-square';
import { cn } from '@/lib/utils';
import Toaster, { ToasterRef } from '@/components/ui/toast';
import { getPublicApiBaseUrl } from '@/lib/apiBase';

const CONFIG_TYPE_PAGE_SIZE = 3;
const CONFIG_TYPE_ORDER = [
  'antigravity',
  'kiro',
  'qwen',
  'zai-tts',
  'zai-image',
  'codex',
  'gemini-cli',
] as const;

export default function SettingsPage() {
  const toasterRef = useRef<ToasterRef>(null);
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const [apiKeys, setApiKeys] = useState<PluginAPIKey[]>([]);
  const [newApiKey, setNewApiKey] = useState<string>('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isViewKeyDialogOpen, setIsViewKeyDialogOpen] = useState(false);
  const [viewingKey, setViewingKey] = useState<PluginAPIKey | null>(null);
  const [viewingKeyValue, setViewingKeyValue] = useState<string>('');
  const [showViewingKeyValue, setShowViewingKeyValue] = useState(false);
  const [isViewingKeyLoading, setIsViewingKeyLoading] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [deletingKeyId, setDeletingKeyId] = useState<number | null>(null);
  const [isEditTypeDialogOpen, setIsEditTypeDialogOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<PluginAPIKey | null>(null);
  const [editingConfigType, setEditingConfigType] = useState<PluginAPIKey['config_type']>('antigravity');
  const [isUpdatingKeyType, setIsUpdatingKeyType] = useState(false);
  const [selectedConfigType, setSelectedConfigType] = useState<'antigravity' | 'kiro' | 'qwen' | 'codex' | 'gemini-cli' | 'zai-tts' | 'zai-image'>('antigravity');
  const [configTypePage, setConfigTypePage] = useState(0);
  const [keyName, setKeyName] = useState('');
  const [currentUser, setCurrentUser] = useState<UserResponse | null>(null);

  const isAdmin = (currentUser?.trust_level ?? 0) >= 3;
  const [kiroModels, setKiroModels] = useState<OpenAIModel[]>([]);
  const [subscriptionRules, setSubscriptionRules] = useState<KiroSubscriptionModelRule[]>([]);
  const [isKiroConfigLoading, setIsKiroConfigLoading] = useState(false);
  const [savingSubscription, setSavingSubscription] = useState<string | null>(null);
  const [newSubscription, setNewSubscription] = useState('');

  const [apiEndpoint, setApiEndpoint] = useState(() => getPublicApiBaseUrl());

  const configTypeTotalPages = Math.ceil(CONFIG_TYPE_ORDER.length / CONFIG_TYPE_PAGE_SIZE);
  const visibleConfigTypes = CONFIG_TYPE_ORDER.slice(
    configTypePage * CONFIG_TYPE_PAGE_SIZE,
    (configTypePage + 1) * CONFIG_TYPE_PAGE_SIZE
  );

  // CodexCLI fallback (when all Codex accounts frozen/unavailable, forward to custom /responses upstream)
  const [codexFallbackBaseUrl, setCodexFallbackBaseUrl] = useState('');
  const [codexFallbackKey, setCodexFallbackKey] = useState('');
  const [codexFallbackHasKey, setCodexFallbackHasKey] = useState(false);
  const [codexFallbackKeyMasked, setCodexFallbackKeyMasked] = useState<string | null>(null);
  const [isCodexFallbackLoading, setIsCodexFallbackLoading] = useState(false);
  const [isCodexFallbackSaving, setIsCodexFallbackSaving] = useState(false);
  const [isCodexFallbackClearing, setIsCodexFallbackClearing] = useState(false);
  const [showCodexFallbackKey, setShowCodexFallbackKey] = useState(false);
  const [isCodexFallbackRevealing, setIsCodexFallbackRevealing] = useState(false);

  // Default channel (Account Management / Usage Logs)
  const [accountsDefaultChannel, setAccountsDefaultChannel] = useState<AccountsDefaultChannel | null>(null);
  const [usageDefaultChannel, setUsageDefaultChannel] = useState<UsageDefaultChannel | null>(null);
  const [isUiDefaultChannelsLoading, setIsUiDefaultChannelsLoading] = useState(false);
  const [isUiDefaultChannelsSaving, setIsUiDefaultChannelsSaving] = useState(false);

  useEffect(() => {
    const base = getPublicApiBaseUrl();
    if (/^https?:\/\//i.test(base)) return;
    setApiEndpoint(`${window.location.origin}${base}`);
  }, []);

  useEffect(() => {
    if (!isCreateDialogOpen) return;
    const index = CONFIG_TYPE_ORDER.indexOf(selectedConfigType);
    setConfigTypePage(index >= 0 ? Math.floor(index / CONFIG_TYPE_PAGE_SIZE) : 0);
  }, [isCreateDialogOpen, selectedConfigType]);

  const loadAPIKeys = async () => {
    try {
      const data = await getAPIKeys();
      setApiKeys(data);
    } catch (err) {
      // If no API Key, this is normal
      setApiKeys([]);
    }
  };

  const loadUiDefaultChannels = async () => {
    setIsUiDefaultChannelsLoading(true);
    try {
      const data = await getUiDefaultChannels();
      setAccountsDefaultChannel(data.accounts_default_channel ?? null);
      setUsageDefaultChannel(data.usage_default_channel ?? null);
    } catch (err) {
      toasterRef.current?.show({
        title: tc('loadFailed'),
        message: err instanceof Error ? err.message : t('loadDefaultChannelFailed'),
        variant: 'warning',
        position: 'top-right',
      });
    } finally {
      setIsUiDefaultChannelsLoading(false);
    }
  };

  const loadCodexFallback = async () => {
    setIsCodexFallbackLoading(true);
    try {
      const data = await getCodexFallbackConfig();
      setCodexFallbackBaseUrl(data.base_url || '');
      setCodexFallbackHasKey(Boolean(data.has_key));
      setCodexFallbackKeyMasked(data.api_key_masked || null);
      setCodexFallbackKey('');
      setShowCodexFallbackKey(false);
    } catch (err) {
      // Don't block settings page, other features don't depend on fallback config
      toasterRef.current?.show({
        title: tc('loadFailed'),
        message: err instanceof Error ? err.message : t('codexFallbackLoadFailed'),
        variant: 'warning',
        position: 'top-right',
      });
    } finally {
      setIsCodexFallbackLoading(false);
    }
  };

  const normalizeSubscription = (value: string) => value.trim().replace(/\s+/g, ' ').toUpperCase();

  const loadKiroAdminConfig = async () => {
    setIsKiroConfigLoading(true);

    try {
      try {
        const rules = await getKiroSubscriptionModelRules();
        setSubscriptionRules(rules);
      } catch (err) {
        toasterRef.current?.show({
          title: tc('loadFailed'),
          message: err instanceof Error ? err.message : t('loadSubscriptionFailed'),
          variant: 'error',
          position: 'top-right',
        });
      }

      try {
        const modelsResp = await getOpenAIModels('kiro');
        setKiroModels(modelsResp.data || []);
      } catch (err) {
        setKiroModels([]);
        toasterRef.current?.show({
          title: tc('loadFailed'),
          message: err instanceof Error ? err.message : t('loadKiroModelsFailed'),
          variant: 'warning',
          position: 'top-right',
        });
      }
    } finally {
      setIsKiroConfigLoading(false);
    }
  };

  const setSubscriptionRule = async (subscription: string, modelIds: string[] | null) => {
    const normalized = normalizeSubscription(subscription);
    if (!normalized) return;

    setSavingSubscription(normalized);
    try {
      await upsertKiroSubscriptionModelRule(normalized, modelIds);

      setSubscriptionRules((prev) => {
        const next = prev.map((r) =>
          r.subscription === normalized
            ? { ...r, configured: modelIds !== null, model_ids: modelIds }
            : r
        );

        if (!next.some((r) => r.subscription === normalized)) {
          next.push({ subscription: normalized, configured: modelIds !== null, model_ids: modelIds });
          next.sort((a, b) => a.subscription.localeCompare(b.subscription));
        }

        return next;
      });

      toasterRef.current?.show({
        title: tc('saved'),
        message: t('subscriptionSaved', { name: normalized }),
        variant: 'success',
        position: 'top-right',
      });
    } catch (err) {
      toasterRef.current?.show({
        title: tc('saveFailed'),
        message: err instanceof Error ? err.message : t('subscriptionSaveFailed'),
        variant: 'error',
        position: 'top-right',
      });
    } finally {
      setSavingSubscription(null);
    }
  };

  const handleToggleWhitelist = async (subscription: string, enabled: boolean) => {
    if (!enabled) {
      await setSubscriptionRule(subscription, null);
      return;
    }

    if (kiroModels.length === 0) {
      toasterRef.current?.show({
        title: t('cannotEnable'),
        message: t('cannotEnableMsg'),
        variant: 'warning',
        position: 'top-right',
      });
      return;
    }

    const allModelIds = kiroModels.map((m) => m.id).filter(Boolean);
    await setSubscriptionRule(subscription, allModelIds);
  };

  const handleToggleModel = async (subscription: string, modelId: string, checked: boolean) => {
    const normalized = normalizeSubscription(subscription);
    const rule = subscriptionRules.find((r) => r.subscription === normalized);
    if (!rule || !rule.configured) return;

    const current = Array.isArray(rule.model_ids) ? rule.model_ids : [];
    const next = checked
      ? Array.from(new Set([...current, modelId]))
      : current.filter((id) => id !== modelId);

    await setSubscriptionRule(normalized, next);
  };

  const handleAddSubscription = async () => {
    const normalized = normalizeSubscription(newSubscription);
    if (!normalized) return;

    if (subscriptionRules.some((r) => r.subscription === normalized)) {
      toasterRef.current?.show({
        title: t('alreadyExists'),
        message: t('alreadyExistsMsg', { name: normalized }),
        variant: 'warning',
        position: 'top-right',
      });
      return;
    }

    if (kiroModels.length === 0) {
      toasterRef.current?.show({
        title: t('cannotAdd'),
        message: t('cannotAddMsg'),
        variant: 'warning',
        position: 'top-right',
      });
      return;
    }

    const allModelIds = kiroModels.map((m) => m.id).filter(Boolean);
    await setSubscriptionRule(normalized, allModelIds);
    setNewSubscription('');
  };

  useEffect(() => {
    const loadData = async () => {
      try {
        await loadAPIKeys();

        const userData = await getCurrentUser();
        setCurrentUser(userData);

        await loadUiDefaultChannels();

        await loadCodexFallback();

        if (userData.trust_level >= 3) {
          await loadKiroAdminConfig();
        }
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  const handleOpenCreateDialog = () => {
    setKeyName('');
    setSelectedConfigType('antigravity');
    setIsCreateDialogOpen(true);
  };

  const handleGenerateKey = async () => {
    if (!keyName.trim()) {
      toasterRef.current?.show({
        title: t('inputError'),
        message: t('keyNamePlaceholder'),
        variant: 'warning',
        position: 'top-right',
      });
      return;
    }

    setIsGenerating(true);

    try {
      const result = await generateAPIKey(keyName, selectedConfigType);
      setNewApiKey(result.key);
      setShowApiKey(true);
      setIsDialogOpen(true);
      setIsCreateDialogOpen(false);
      // Reload list
      await loadAPIKeys();
    } catch (err) {
      toasterRef.current?.show({
        title: t('generateFailed'),
        message: err instanceof Error ? err.message : t('generateKeyFailed'),
        variant: 'error',
        position: 'top-right',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setNewApiKey('');
    setShowApiKey(false);
  };

  const handleCloseViewKeyDialog = () => {
    setIsViewKeyDialogOpen(false);
    setViewingKey(null);
    setViewingKeyValue('');
    setShowViewingKeyValue(false);
    setIsViewingKeyLoading(false);
  };

  const handleOpenViewKeyDialog = async (key: PluginAPIKey) => {
    setViewingKey(key);
    setViewingKeyValue('');
    setShowViewingKeyValue(false);
    setIsViewKeyDialogOpen(true);

    setIsViewingKeyLoading(true);
    try {
      const data = await getAPIKey(key.id);
      setViewingKeyValue(data.key);
    } catch (err) {
      toasterRef.current?.show({
        title: tc('loadFailed'),
        message: err instanceof Error ? err.message : t('loadKeyFailed'),
        variant: 'error',
        position: 'top-right',
      });
    } finally {
      setIsViewingKeyLoading(false);
    }
  };

  const handleDeleteKey = async (keyId: number) => {
    if (!confirm(t('deleteConfirm'))) {
      return;
    }

    setDeletingKeyId(keyId);

    try {
      await deleteAPIKey(keyId);
      toasterRef.current?.show({
        title: t('deleteSuccess'),
        message: t('deleteSuccessMsg'),
        variant: 'success',
        position: 'top-right',
      });
      // Reload list
      await loadAPIKeys();
    } catch (err) {
      toasterRef.current?.show({
        title: t('deleteFailed'),
        message: err instanceof Error ? err.message : t('deleteKeyFailed'),
        variant: 'error',
        position: 'top-right',
      });
    } finally {
      setDeletingKeyId(null);
    }
  };

  const handleOpenEditTypeDialog = (key: PluginAPIKey) => {
    setEditingKey(key);
    setEditingConfigType(key.config_type);
    setIsEditTypeDialogOpen(true);
  };

  const handleUpdateKeyType = async () => {
    if (!editingKey) return;
    if (editingConfigType === editingKey.config_type) {
      setIsEditTypeDialogOpen(false);
      setEditingKey(null);
      return;
    }

    setIsUpdatingKeyType(true);
    try {
      await updateAPIKeyType(editingKey.id, editingConfigType);
      toasterRef.current?.show({
        title: t('updated'),
        message: t('keyTypeUpdated'),
        variant: 'success',
        position: 'top-right',
      });
      await loadAPIKeys();
      setIsEditTypeDialogOpen(false);
      setEditingKey(null);
    } catch (err) {
      toasterRef.current?.show({
        title: t('updateFailed'),
        message: err instanceof Error ? err.message : t('updateKeyTypeFailed'),
        variant: 'error',
        position: 'top-right',
      });
    } finally {
      setIsUpdatingKeyType(false);
    }
  };

  const handleCopyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    toasterRef.current?.show({
      title: t('copySuccess'),
      message: t('copySuccessMsg'),
      variant: 'success',
      position: 'top-right',
    });
  };

  const revealCodexFallbackKey = async () => {
    if (!codexFallbackHasKey) return null;
    if (codexFallbackKey.trim()) return codexFallbackKey.trim();

    setIsCodexFallbackRevealing(true);
    try {
      const data = await getCodexFallbackConfig({ reveal_key: true });

      setCodexFallbackHasKey(Boolean(data.has_key));
      setCodexFallbackKeyMasked(data.api_key_masked || null);

      const rawKey = (data.api_key || '').trim();
      if (rawKey) {
        setCodexFallbackKey(rawKey);
      }

      return rawKey || null;
    } catch (err) {
      toasterRef.current?.show({
        title: t('viewFailed'),
        message: err instanceof Error ? err.message : t('viewKeyFailed'),
        variant: 'error',
        position: 'top-right',
      });
      return null;
    } finally {
      setIsCodexFallbackRevealing(false);
    }
  };

  const handleToggleCodexFallbackKeyVisible = async () => {
    const next = !showCodexFallbackKey;
    setShowCodexFallbackKey(next);

    if (next && codexFallbackHasKey && !codexFallbackKey.trim()) {
      await revealCodexFallbackKey();
    }
  };

  const handleCopyCodexFallbackKey = async () => {
    let raw = codexFallbackKey.trim();

    if (!raw && codexFallbackHasKey) {
      raw = (await revealCodexFallbackKey())?.trim() || '';
    }

    if (!raw) {
      toasterRef.current?.show({
        title: t('cannotCopy'),
        message: codexFallbackHasKey ? t('cannotCopyHint') : t('cannotCopyNoKey'),
        variant: 'warning',
        position: 'top-right',
      });
      return;
    }

    handleCopyKey(raw);
  };

  const handleSaveUiDefaultChannels = async () => {
    setIsUiDefaultChannelsSaving(true);
    try {
      const data = await saveUiDefaultChannels({
        accounts_default_channel: accountsDefaultChannel,
        usage_default_channel: usageDefaultChannel,
      });

      setAccountsDefaultChannel(data.accounts_default_channel ?? null);
      setUsageDefaultChannel(data.usage_default_channel ?? null);

      toasterRef.current?.show({
        title: tc('saved'),
        message: t('defaultChannelSaved'),
        variant: 'success',
        position: 'top-right',
      });
    } catch (err) {
      toasterRef.current?.show({
        title: tc('saveFailed'),
        message: err instanceof Error ? err.message : t('defaultChannelFailed'),
        variant: 'error',
        position: 'top-right',
      });
    } finally {
      setIsUiDefaultChannelsSaving(false);
    }
  };

  const handleSaveCodexFallback = async () => {
    const baseUrl = codexFallbackBaseUrl.trim();
    const key = codexFallbackKey.trim();

    if (!baseUrl) {
      toasterRef.current?.show({
        title: t('inputError'),
        message: t('enterBaseUrl'),
        variant: 'warning',
        position: 'top-right',
      });
      return;
    }

    setIsCodexFallbackSaving(true);
    try {
      const data = await saveCodexFallbackConfig({
        base_url: baseUrl,
        api_key: key ? key : null,
      });

      setCodexFallbackBaseUrl(data.base_url || baseUrl);
      setCodexFallbackHasKey(Boolean(data.has_key));
      setCodexFallbackKeyMasked(data.api_key_masked || null);
      setCodexFallbackKey('');
      setShowCodexFallbackKey(false);

      toasterRef.current?.show({
        title: tc('saved'),
        message: t('codexFallbackSaved'),
        variant: 'success',
        position: 'top-right',
      });
    } catch (err) {
      toasterRef.current?.show({
        title: tc('saveFailed'),
        message: err instanceof Error ? err.message : t('codexFallbackSaveFailed'),
        variant: 'error',
        position: 'top-right',
      });
    } finally {
      setIsCodexFallbackSaving(false);
    }
  };

  const handleClearCodexFallback = async () => {
    if (!confirm(t('clearConfirm'))) return;

    setIsCodexFallbackClearing(true);
    try {
      const data = await clearCodexFallbackConfig();
      setCodexFallbackBaseUrl(data.base_url || '');
      setCodexFallbackHasKey(Boolean(data.has_key));
      setCodexFallbackKeyMasked(data.api_key_masked || null);
      setCodexFallbackKey('');
      setShowCodexFallbackKey(false);

      toasterRef.current?.show({
        title: t('cleared'),
        message: t('codexFallbackCleared'),
        variant: 'success',
        position: 'top-right',
      });
    } catch (err) {
      toasterRef.current?.show({
        title: t('clearFailed'),
        message: err instanceof Error ? err.message : t('codexFallbackClearFailed'),
        variant: 'error',
        position: 'top-right',
      });
    } finally {
      setIsCodexFallbackClearing(false);
    }
  };

  const maskApiKey = (key: string) => {
    if (!key) return '';
    if (key.length <= 8) return key;
    return key.slice(0, 4) + '•'.repeat(key.length - 8) + key.slice(-4);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <div className="flex items-center justify-center h-64">
            <MorphingSquare />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      <div className="px-4 lg:px-6">

        <Toaster ref={toasterRef} defaultPosition="top-right" />

        {/* API Key Management */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="space-y-1.5">
                <CardTitle className="flex items-center gap-2">
                  {t('apiKeyManagement')}
                </CardTitle>
              </div>
              <Button
                onClick={handleOpenCreateDialog}
                size="sm"
                className="gap-1"
              >
                <IconPlus className="size-4" />
                {tc('add')}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* API Keys list */}
            {apiKeys.length > 0 ? (
              <div className="space-y-3">
                <Label className="text-sm font-medium">{t('keysCreated', { count: apiKeys.length })}</Label>
                <div className="border rounded-lg overflow-x-auto -mx-2 md:mx-0 border-x md:border-x">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="text-left p-3 text-sm font-medium min-w-[120px]">{t('keyName')}</th>
                        <th className="text-left p-3 text-sm font-medium min-w-[100px]">{t('keyType')}</th>
                        <th className="text-left p-3 text-sm font-medium min-w-[180px]">{t('keyPreview')}</th>
                        <th className="text-left p-3 text-sm font-medium min-w-[130px]">{t('createdAt')}</th>
                        <th className="text-left p-3 text-sm font-medium min-w-[130px]">{t('lastUsed')}</th>
                        <th className="text-right p-3 text-sm font-medium min-w-[120px]">{tc('actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {apiKeys.map((key) => (
                        <tr key={key.id} className="border-b last:border-b-0 hover:bg-muted/30">
                          <td className="p-3 text-sm">
                            {key.name}
                          </td>
                          <td className="p-3">
                            {key.config_type === 'kiro' ? (
                              <Badge>Kiro</Badge>
                            ) : key.config_type === 'qwen' ? (
                              <Badge variant="outline">Qwen</Badge>
                            ) : key.config_type === 'codex' ? (
                              <Badge variant="outline">Codex</Badge>
                            ) : key.config_type === 'gemini-cli' ? (
                              <Badge variant="outline">GeminiCLI</Badge>
                            ) : key.config_type === 'zai-tts' ? (
                              <Badge variant="outline">ZAI TTS</Badge>
                            ) : key.config_type === 'zai-image' ? (
                              <Badge variant="outline">ZAI Image</Badge>
                            ) : (
                              <Badge variant="secondary">Antigravity</Badge>
                            )}
                          </td>
                          <td className="p-3 text-xs font-mono text-muted-foreground">
                            <div className="max-w-[180px] truncate" title={key.key_preview}>
                              {key.key_preview}
                            </div>
                          </td>
                          <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(key.created_at).toLocaleString()}
                          </td>
                          <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">
                            {key.last_used_at
                              ? new Date(key.last_used_at).toLocaleString()
                              : tc('neverUsed')
                            }
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleOpenViewKeyDialog(key)}
                                disabled={deletingKeyId === key.id || isUpdatingKeyType}
                                className="text-muted-foreground hover:text-foreground hover:bg-muted/60"
                                aria-label={t('viewKey')}
                              >
                                <IconEye className="size-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleOpenEditTypeDialog(key)}
                                disabled={deletingKeyId === key.id || isUpdatingKeyType}
                                className="text-muted-foreground hover:text-foreground hover:bg-muted/60"
                                aria-label={t('editType')}
                              >
                                <IconSettings className="size-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteKey(key.id)}
                                disabled={deletingKeyId === key.id || isUpdatingKeyType}
                                className="text-red-500 hover:text-red-600 hover:bg-red-500/10"
                                aria-label={t('deleteKey')}
                              >
                                {deletingKeyId === key.id ? (
                                  <MorphingSquare className="size-4" />
                                ) : (
                                  <IconTrash className="size-4" />
                                )}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <p className="text-sm">{t('noApiKeys')}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* API Endpoint */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {t('apiEndpoint')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <Label className="text-sm font-medium">{t('defaultEndpoint')}</Label>
              <div className="flex gap-2">
                <Input
                  value={apiEndpoint}
                  readOnly
                  className="font-mono text-sm"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => handleCopyKey(apiEndpoint)}
                >
                  <IconCopy className="size-4" />
                </Button>
              </div>
            </div>

            <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/10 p-4">
              <div className="flex gap-3">
                <IconAlertTriangle className="size-5 text-yellow-500 shrink-0 mt-0.5" />
                <div className="space-y-2 text-sm">
                  <p className="font-medium text-yellow-500">{t('endpointNotice')}</p>
                  <p className="font-sm text-muted-foreground">{t('endpointNoticeDesc')}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Default Channel */}
        <Card className="mt-6">
          <CardHeader>
            <div className="space-y-1.5">
              <CardTitle className="flex items-center gap-2">
                {t('defaultChannel')}
              </CardTitle>
              <CardDescription>
                {t('defaultChannelDesc')}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">{t('accountManagement')}</Label>
                <Select
                  value={accountsDefaultChannel ?? '__unset__'}
                  onValueChange={(value) =>
                    setAccountsDefaultChannel(value === '__unset__' ? null : (value as AccountsDefaultChannel))
                  }
                >
                  <SelectTrigger className="w-full" disabled={isUiDefaultChannelsLoading || isUiDefaultChannelsSaving}>
                    <SelectValue placeholder={t("unset")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__unset__">{t("unset")}</SelectItem>
                    <SelectItem value="antigravity">Antigravity</SelectItem>
                    <SelectItem value="kiro">Kiro</SelectItem>
                    <SelectItem value="qwen">Qwen</SelectItem>
                    <SelectItem value="codex">Codex</SelectItem>
                    <SelectItem value="gemini">GeminiCLI</SelectItem>
                    <SelectItem value="zai-tts">ZAI TTS</SelectItem>
                    <SelectItem value="zai-image">ZAI Image</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">{t("usageLogs")}</Label>
                <Select
                  value={usageDefaultChannel ?? '__unset__'}
                  onValueChange={(value) =>
                    setUsageDefaultChannel(value === '__unset__' ? null : (value as UsageDefaultChannel))
                  }
                >
                  <SelectTrigger className="w-full" disabled={isUiDefaultChannelsLoading || isUiDefaultChannelsSaving}>
                    <SelectValue placeholder={t("unset")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__unset__">{t("unset")}</SelectItem>
                    <SelectItem value="antigravity">Antigravity</SelectItem>
                    <SelectItem value="kiro">Kiro</SelectItem>
                    <SelectItem value="qwen">Qwen</SelectItem>
                    <SelectItem value="codex">Codex</SelectItem>
                    <SelectItem value="gemini-cli">GeminiCLI</SelectItem>
                    <SelectItem value="zai-tts">ZAI TTS</SelectItem>
                    <SelectItem value="zai-image">ZAI Image</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                onClick={loadUiDefaultChannels}
                disabled={isUiDefaultChannelsLoading || isUiDefaultChannelsSaving}
              >
                {isUiDefaultChannelsLoading ? (
                  <>
                    <MorphingSquare className="size-4 mr-2" />
                    {tc('refreshing')}
                  </>
                ) : (
                  tc('refresh')
                )}
              </Button>
              <Button
                onClick={handleSaveUiDefaultChannels}
                disabled={isUiDefaultChannelsLoading || isUiDefaultChannelsSaving}
              >
                {isUiDefaultChannelsSaving ? (
                  <>
                    <MorphingSquare className="size-4 mr-2" />
                    {tc('saving')}
                  </>
                ) : (
                  tc('save')
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* CodexCLI Fallback */}
        <Card className="mt-6">
          <CardHeader>
            <div className="space-y-1.5">
              <CardTitle className="flex items-center gap-2">
                {t("codexFallback")}
              </CardTitle>
              <CardDescription>
                {t('codexFallbackDesc')}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left p-3 font-medium">{t('platform')}</th>
                    <th className="text-left p-3 font-medium">{t('baseUrl')}</th>
                    <th className="text-left p-3 font-medium">{t('key')}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-3 align-top">
                      <Badge variant="secondary">CodexCLI</Badge>
                    </td>
                    <td className="p-3 align-top">
                      <Input
                        value={codexFallbackBaseUrl}
                        onChange={(e) => setCodexFallbackBaseUrl(e.target.value)}
                        placeholder="https://api.openai.com/v1"
                        className="font-mono text-sm"
                        disabled={isCodexFallbackLoading || isCodexFallbackSaving || isCodexFallbackClearing}
                      />
                    </td>
                    <td className="p-3 align-top">
                      <div className="flex gap-2">
                        <Input
                          type={showCodexFallbackKey ? 'text' : 'password'}
                          value={codexFallbackKey}
                          onChange={(e) => setCodexFallbackKey(e.target.value)}
                          placeholder={codexFallbackHasKey ? (codexFallbackKeyMasked || t('keySaved')) : t('enterKey')}
                          className="font-mono text-sm"
                          disabled={isCodexFallbackLoading || isCodexFallbackSaving || isCodexFallbackClearing}
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={handleToggleCodexFallbackKeyVisible}
                          disabled={
                            isCodexFallbackLoading ||
                            isCodexFallbackSaving ||
                            isCodexFallbackClearing ||
                            isCodexFallbackRevealing
                          }
                          aria-label={showCodexFallbackKey ? t('hideKey') : t('showKey')}
                        >
                          {isCodexFallbackRevealing ? (
                            <MorphingSquare className="size-4" />
                          ) : showCodexFallbackKey ? (
                            <IconEyeOff className="size-4" />
                          ) : (
                            <IconEye className="size-4" />
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={handleCopyCodexFallbackKey}
                          disabled={
                            isCodexFallbackLoading ||
                            isCodexFallbackSaving ||
                            isCodexFallbackClearing ||
                            isCodexFallbackRevealing
                          }
                          aria-label={t('copyKey')}
                        >
                          <IconCopy className="size-4" />
                        </Button>
                      </div>
                      {codexFallbackHasKey && !codexFallbackKey.trim() && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          {t('keySavedHint')}
                        </p>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                onClick={handleClearCodexFallback}
                disabled={isCodexFallbackSaving || isCodexFallbackClearing || isCodexFallbackLoading}
              >
                {isCodexFallbackClearing ? (
                  <>
                    <MorphingSquare className="size-4 mr-2" />
                    {tc('clearing')}
                  </>
                ) : (
                  tc('clear')
                )}
              </Button>
              <Button
                onClick={handleSaveCodexFallback}
                disabled={isCodexFallbackSaving || isCodexFallbackClearing || isCodexFallbackLoading}
              >
                {isCodexFallbackSaving ? (
                  <>
                    <MorphingSquare className="size-4 mr-2" />
                    {tc('saving')}
                  </>
                ) : (
                  tc('save')
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {isAdmin && (
          <Card className="mt-6">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1.5">
                  <CardTitle className="flex items-center gap-2">
                    {t('kiroSubscription')}
                  </CardTitle>
                  <CardDescription>
                    {t('kiroSubscriptionDesc')}
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadKiroAdminConfig}
                  disabled={isKiroConfigLoading}
                >
                  {isKiroConfigLoading ? (
                    <>
                      <MorphingSquare className="size-4 mr-2" />
                      {tc('refreshing')}
                    </>
                  ) : (
                    tc('refresh')
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label className="text-sm font-medium">{t('addSubscription')}</Label>
                <div className="flex gap-2">
                  <Input
                    value={newSubscription}
                    onChange={(e) => setNewSubscription(e.target.value)}
                    placeholder={t('subscriptionPlaceholder')}
                    disabled={savingSubscription !== null}
                  />
                  <Button
                    onClick={handleAddSubscription}
                    disabled={!newSubscription.trim() || savingSubscription !== null || kiroModels.length === 0}
                  >
                    {tc('add')}
                  </Button>
                </div>
                {kiroModels.length === 0 && (
                  <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/10 p-3 text-sm text-muted-foreground">
                    {t('noKiroModels')}
                  </div>
                )}
              </div>

              {subscriptionRules.length > 0 ? (
                <div className="space-y-3">
                  {subscriptionRules.map((rule) => (
                    <div key={rule.subscription} className="rounded-lg border p-4 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm">{rule.subscription}</span>
                            {rule.configured ? (
                              <Badge>{t('whitelist')}</Badge>
                            ) : (
                              <Badge variant="secondary">{t('defaultAllAllowed')}</Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {rule.configured ? t('whitelistOnly') : t('notConfigured')}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {savingSubscription === rule.subscription && (
                            <MorphingSquare className="size-4" />
                          )}
                          <Switch
                            isSelected={rule.configured}
                            onChange={(selected) => handleToggleWhitelist(rule.subscription, !!selected)}
                            isDisabled={savingSubscription !== null && savingSubscription !== rule.subscription}
                          />
                        </div>
                      </div>

                      {rule.configured && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {kiroModels.map((m) => (
                            <label key={m.id} className="flex items-center gap-2 text-sm">
                              <Checkbox
                                checked={Array.isArray(rule.model_ids) ? rule.model_ids.includes(m.id) : false}
                                onCheckedChange={(checked) =>
                                  handleToggleModel(rule.subscription, m.id, !!checked)
                                }
                                disabled={savingSubscription === rule.subscription}
                              />
                              <span className="font-mono text-xs">{m.id}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">
                  {t('noSubscriptions')}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Create API Key Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{t('createApiKey')}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="key-name">{t('keyNameLabel')}</Label>
              <Input
                id="key-name"
                placeholder={t('keyNamePlaceholder')}
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                maxLength={50}
              />
            </div>

            <div className="space-y-3">
              <Label>{t('typeLabel')}</Label>

              {configTypeTotalPages > 1 && (
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    {tc('page', { current: configTypePage + 1, total: configTypeTotalPages })}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setConfigTypePage((prev) => Math.max(0, prev - 1))}
                      disabled={configTypePage === 0}
                      aria-label={tc('previous')}
                    >
                      <IconChevronLeft className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() =>
                        setConfigTypePage((prev) => Math.min(configTypeTotalPages - 1, prev + 1))
                      }
                      disabled={configTypePage >= configTypeTotalPages - 1}
                      aria-label={tc('next')}
                    >
                      <IconChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Antigravity */}
              <label
                hidden={!visibleConfigTypes.includes('antigravity')}
                className={cn(
                  "flex items-start gap-3 p-4 border-2 rounded-lg cursor-pointer transition-colors",
                  selectedConfigType === 'antigravity' ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                )}
              >
                <input
                  type="radio"
                  name="config_type"
                  value="antigravity"
                  checked={selectedConfigType === 'antigravity'}
                  onChange={() => setSelectedConfigType('antigravity')}
                  className="w-4 h-4 mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Antigravity</h3>
                    <Badge variant="secondary">{tc('default')}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('antigravityDesc')}
                  </p>
                </div>
              </label>

              {/* Kiro */}
              <label
                hidden={!visibleConfigTypes.includes('kiro')}
                className={cn(
                  "flex items-start gap-3 p-4 border-2 rounded-lg cursor-pointer transition-colors",
                  selectedConfigType === 'kiro'
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                )}
              >
                <input
                  type="radio"
                  name="config_type"
                  value="kiro"
                  checked={selectedConfigType === 'kiro'}
                  onChange={() => setSelectedConfigType('kiro')}
                  className="w-4 h-4 mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Kiro</h3>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('kiroDesc')}
                  </p>
                </div>
              </label>

              {/* Qwen */}
              <label
                hidden={!visibleConfigTypes.includes('qwen')}
                className={cn(
                  "flex items-start gap-3 p-4 border-2 rounded-lg cursor-pointer transition-colors",
                  selectedConfigType === 'qwen'
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                )}
              >
                <input
                  type="radio"
                  name="config_type"
                  value="qwen"
                  checked={selectedConfigType === 'qwen'}
                  onChange={() => setSelectedConfigType('qwen')}
                  className="w-4 h-4 mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Qwen</h3>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('qwenDesc')}
                  </p>
                </div>
              </label>

              {/* ZAI TTS */}
              <label
                hidden={!visibleConfigTypes.includes('zai-tts')}
                className={cn(
                  "flex items-start gap-3 p-4 border-2 rounded-lg cursor-pointer transition-colors",
                  selectedConfigType === 'zai-tts'
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                )}
              >
                <input
                  type="radio"
                  name="config_type"
                  value="zai-tts"
                  checked={selectedConfigType === 'zai-tts'}
                  onChange={() => setSelectedConfigType('zai-tts')}
                  className="w-4 h-4 mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">ZAI TTS</h3>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('zaiTtsDesc')}
                  </p>
                </div>
              </label>

              {/* ZAI Image */}
              <label
                hidden={!visibleConfigTypes.includes('zai-image')}
                className={cn(
                  "flex items-start gap-3 p-4 border-2 rounded-lg cursor-pointer transition-colors",
                  selectedConfigType === 'zai-image'
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                )}
              >
                <input
                  type="radio"
                  name="config_type"
                  value="zai-image"
                  checked={selectedConfigType === 'zai-image'}
                  onChange={() => setSelectedConfigType('zai-image')}
                  className="w-4 h-4 mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">ZAI Image</h3>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('zaiImageDesc')}
                  </p>
                </div>
              </label>

              {/* Codex */}
              <label
                hidden={!visibleConfigTypes.includes('codex')}
                className={cn(
                  "flex items-start gap-3 p-4 border-2 rounded-lg cursor-pointer transition-colors",
                  selectedConfigType === 'codex'
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                )}
              >
                <input
                  type="radio"
                  name="config_type"
                  value="codex"
                  checked={selectedConfigType === 'codex'}
                  onChange={() => setSelectedConfigType('codex')}
                  className="w-4 h-4 mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Codex</h3>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('codexDesc')}
                  </p>
                </div>
              </label>

              {/* GeminiCLI */}
              <label
                hidden={!visibleConfigTypes.includes('gemini-cli')}
                className={cn(
                  "flex items-start gap-3 p-4 border-2 rounded-lg cursor-pointer transition-colors",
                  selectedConfigType === 'gemini-cli'
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                )}
              >
                <input
                  type="radio"
                  name="config_type"
                  value="gemini-cli"
                  checked={selectedConfigType === 'gemini-cli'}
                  onChange={() => setSelectedConfigType('gemini-cli')}
                  className="w-4 h-4 mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">GeminiCLI</h3>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('geminiCliDesc')}
                  </p>
                </div>
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCreateDialogOpen(false)}
              disabled={isGenerating}
            >
              {tc('cancel')}
            </Button>
            <Button
              onClick={handleGenerateKey}
              disabled={isGenerating || !keyName.trim()}
            >
              {isGenerating ? (
                <>
                  <MorphingSquare className="size-4 mr-2" />
                  {tc('creating')}
                </>
              ) : (
                tc('create')
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Key Type Dialog */}
      <Dialog
        open={isEditTypeDialogOpen}
        onOpenChange={(open) => {
          setIsEditTypeDialogOpen(open);
          if (!open) setEditingKey(null);
        }}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{t('editKeyType')}</DialogTitle>
            <DialogDescription>
              {editingKey ? t('editKeyDesc', { name: editingKey.name }) : t('editKeyChannelDesc')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{t('newType')}</Label>
              <Select
                value={editingConfigType}
                onValueChange={(value) => setEditingConfigType(value as PluginAPIKey['config_type'])}
                disabled={isUpdatingKeyType}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t('selectType')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="antigravity">Antigravity</SelectItem>
                  <SelectItem value="kiro">Kiro</SelectItem>
                  <SelectItem value="qwen">Qwen</SelectItem>
                  <SelectItem value="codex">Codex</SelectItem>
                  <SelectItem value="gemini-cli">GeminiCLI</SelectItem>
                  <SelectItem value="zai-tts">ZAI TTS</SelectItem>
                  <SelectItem value="zai-image">ZAI Image</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {t('editTypeHint')}
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsEditTypeDialogOpen(false)}
              disabled={isUpdatingKeyType}
            >
              {tc('cancel')}
            </Button>
            <Button
              onClick={handleUpdateKeyType}
              disabled={
                isUpdatingKeyType ||
                !editingKey ||
                editingConfigType === editingKey.config_type
              }
            >
              {isUpdatingKeyType ? (
                <>
                  <MorphingSquare className="size-4 mr-2" />
                  {tc('saving')}
                </>
              ) : (
                tc('save')
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View API Key Dialog */}
      <Dialog
        open={isViewKeyDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            handleCloseViewKeyDialog();
            return;
          }
          setIsViewKeyDialogOpen(true);
        }}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{t('viewApiKey')}</DialogTitle>
            <DialogDescription>
              {viewingKey ? t('viewKeyDesc', { name: viewingKey.name }) : t('viewAndCopyDesc')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{t('apiKeyLabel')}</Label>
              <div className="flex gap-2">
                <Input
                  value={showViewingKeyValue ? (viewingKeyValue || '') : maskApiKey(viewingKeyValue || '')}
                  readOnly
                  className="font-mono text-sm"
                  placeholder={isViewingKeyLoading ? tc('loading') : ''}
                  disabled={isViewingKeyLoading}
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setShowViewingKeyValue(!showViewingKeyValue)}
                  disabled={isViewingKeyLoading || !viewingKeyValue}
                  aria-label={showViewingKeyValue ? t('hideKeyLabel') : t('showKeyLabel')}
                >
                  {showViewingKeyValue ? (
                    <IconEyeOff className="size-4" />
                  ) : (
                    <IconEye className="size-4" />
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => handleCopyKey(viewingKeyValue)}
                  disabled={isViewingKeyLoading || !viewingKeyValue}
                  aria-label={t('copyKeyLabel')}
                >
                  <IconCopy className="size-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {t('viewKeyHint')}
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={handleCloseViewKeyDialog}>{tc('close')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* API Key Success Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{t('generateSuccess')}</DialogTitle>
            <DialogDescription>
              {t('generateSuccessDesc')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{t('apiKeyLabel')}</Label>
              <div className="flex gap-2">
                <Input
                  value={showApiKey ? (newApiKey || '') : maskApiKey(newApiKey || '')}
                  readOnly
                  className="font-mono text-sm"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setShowApiKey(!showApiKey)}
                >
                  {showApiKey ? (
                    <IconEyeOff className="size-4" />
                  ) : (
                    <IconEye className="size-4" />
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => handleCopyKey(newApiKey)}
                >
                  <IconCopy className="size-4" />
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={handleCloseDialog}>
              {t('iSaved')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
