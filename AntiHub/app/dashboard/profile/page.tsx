'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { getCurrentUser, joinBeta, logout, type UserResponse } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Badge as Badge1 } from '@/components/ui/badge-1';
import { Button as StatefulButton } from '@/components/ui/stateful-button';
import { MorphingSquare } from '@/components/ui/morphing-square';
import { IconUser, IconCalendar, IconShield, IconClock, IconLogout } from '@tabler/icons-react';
import Toaster, { ToasterRef } from '@/components/ui/toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export default function ProfilePage() {
  const router = useRouter();
  const toasterRef = useRef<ToasterRef>(null);
  const [user, setUser] = useState<UserResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isJoiningBeta, setIsJoiningBeta] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const t = useTranslations('profile');
  const tc = useTranslations('common');

  useEffect(() => {
    loadUserInfo();
  }, []);

  const loadUserInfo = async () => {
    try {
      const userData = await getCurrentUser();
      setUser(userData);
    } catch (err) {
      toasterRef.current?.show({
        title: t('loadFailed'),
        message: err instanceof Error ? err.message : t('loadUserFailed'),
        variant: 'error',
        position: 'top-right',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinBetaClick = () => {
    setShowConfirmDialog(true);
  };

  const handleConfirmJoinBeta = async () => {
    setShowConfirmDialog(false);
    setIsJoiningBeta(true);
    try {
      const result = await joinBeta();
      toasterRef.current?.show({
        title: t('joinSuccess'),
        message: result.message,
        variant: 'success',
        position: 'top-right',
      });
      // Refresh user info
      await loadUserInfo();
    } catch (err) {
      toasterRef.current?.show({
        title: t('joinFailed'),
        message: err instanceof Error ? err.message : t('joinBetaFailed'),
        variant: 'error',
        position: 'top-right',
      });
    } finally {
      setIsJoiningBeta(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      toasterRef.current?.show({
        title: t('logoutSuccess'),
        message: t('logoutSuccessMsg'),
        variant: 'success',
        position: 'top-right',
      });
      router.push('/auth');
    } catch (err) {
      console.error('Logout failed:', err);
      // Even if backend logout fails, clear local data and redirect
      localStorage.removeItem('access_token');
      localStorage.removeItem('user');
      toasterRef.current?.show({
        title: t('logoutSuccess'),
        message: t('logoutSuccessMsg'),
        variant: 'success',
        position: 'top-right',
      });
      router.push('/auth');
    }
  };

  // Get trust level display text
  const getTrustLevelText = (level: number) => {
    const key = `trustLevel${level}` as const;
    const keys: Record<number, string> = {
      0: t('trustLevel0'),
      1: t('trustLevel1'),
      2: t('trustLevel2'),
      3: t('trustLevel3'),
      4: t('trustLevel4'),
    };
    return keys[level] || t('trustLevelN', { level });
  };

  // 获取信任等级颜色
  const getTrustLevelColor = (level: number): "default" | "secondary" | "destructive" | "outline" => {
    if (level >= 4) return 'default';
    if (level >= 2) return 'secondary';
    return 'outline';
  };

  // 获取用户名首字母
  const getInitials = (username: string) => {
    return username
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || username.slice(0, 2).toUpperCase();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <MorphingSquare message={tc('loading')} />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      <div className="px-4 lg:px-6">
        <Toaster ref={toasterRef} defaultPosition="top-right" />

        {/* 用户信息卡片 */}
        <Card>
          <CardContent className="space-y-6">
            {/* 头像和基本信息 */}
            <div className="flex items-center gap-4">
              <Avatar className="h-20 w-20">
                <AvatarImage src={user.avatar_url || undefined} alt={user.username} />
                <AvatarFallback className="text-2xl">{getInitials(user.username)}</AvatarFallback>
              </Avatar>
              <div className="space-y-1">
                <h2 className="text-2xl font-semibold">{user.username}</h2>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={getTrustLevelColor(user.trust_level)}>
                    {getTrustLevelText(user.trust_level)}
                  </Badge>
                  {user.is_active ? (
                    <Badge variant="default">{t('active')}</Badge>
                  ) : (
                    <Badge variant="secondary">{t('inactive')}</Badge>
                  )}
                  {user.is_silenced && (
                    <Badge variant="destructive">{t('silenced')}</Badge>
                  )}
                  {user.beta === 1 && (
                    <Badge1 variant="turbo">
                      Beta
                    </Badge1>
                  )}
                </div>
              </div>
            </div>

            {/* Detail info */}
            <div className="space-y-4 pt-4 border-t">
              <div className="flex items-center gap-3 text-sm">
                <IconUser className="size-5 text-muted-foreground" />
                <div>
                  <div className="font-medium">{t('userId')}</div>
                  <div className="text-muted-foreground">{user.id}</div>
                </div>
              </div>

              <div className="flex items-center gap-3 text-sm">
                <IconShield className="size-5 text-muted-foreground" />
                <div>
                  <div className="font-medium">{t('trustLevel')}</div>
                  <div className="text-muted-foreground">
                    {t('trustLevelValue', { level: user.trust_level, text: getTrustLevelText(user.trust_level) })}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 text-sm">
                <IconCalendar className="size-5 text-muted-foreground" />
                <div>
                  <div className="font-medium">{t('createdAt')}</div>
                  <div className="text-muted-foreground">
                    {new Date(user.created_at).toLocaleString()}
                  </div>
                </div>
              </div>

              {user.last_login_at && (
                <div className="flex items-center gap-3 text-sm">
                  <IconClock className="size-5 text-muted-foreground" />
                  <div>
                    <div className="font-medium">{t('lastLogin')}</div>
                    <div className="text-muted-foreground">
                      {new Date(user.last_login_at).toLocaleString()}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {user?.beta !== 1 && (
          <Card className="mt-6 border-dashed">
            <CardHeader>
              <CardTitle>{t('betaTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-3">
                {t('betaDesc')}
              </p>
              <Button
                onClick={handleJoinBetaClick}
                className="cursor-pointer"
              >
                {t('joinBeta')}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Logout card */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-destructive">{t('accountActions')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              {t('logoutDesc')}
            </p>
            <Button
              variant="destructive"
              onClick={handleLogout}
              className="cursor-pointer"
            >
              <IconLogout className="mr-2 size-4" />
              {t('logout')}
            </Button>
          </CardContent>
        </Card>

        {/* Confirm dialog */}
        <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('confirmJoinBeta')}</DialogTitle>
              <DialogDescription>
                {t('confirmJoinBetaDesc')}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowConfirmDialog(false)}
                disabled={isJoiningBeta}
                size="lg"
                className='cursor-pointer'
              >
                {tc('cancel')}
              </Button>
              <StatefulButton
                onClick={handleConfirmJoinBeta}
                disabled={isJoiningBeta}
                className='cursor-pointer'
              >
                {t('confirmJoin')}
              </StatefulButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
