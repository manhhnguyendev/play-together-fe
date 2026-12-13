import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { chatService } from '@/api/services/content';
import { orderService } from '@/api/services/orders';
import type { ChatModel } from '@/api/types';
import {
  EmptyState,
  ErrorView,
  ListSkeleton,
  useToast,
} from '@/components/ui';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useAppRouter } from '@/hooks/useAppRouter';
import { useResponsive } from '@/hooks/useResponsive';
import { apiValidationField } from '@/lib/formValidators';
import { initialsOf } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/auth';
import { colors, control, fonts, hitSlop, radius, spacing, touchTarget, type } from '@/theme';

export default function ChatScreen() {
  const router = useAppRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { gutter, type } = useResponsive();
  const params = useLocalSearchParams<{ orderId?: string }>();
  const orderId = typeof params.orderId === 'string' ? params.orderId : '';
  const currentUser = useAuthStore((state) => state.user);

  const [message, setMessage] = useState('');
  const [messageError, setMessageError] = useState<string | null>(null);
  const inputRef = useRef<TextInputInstance>(null);

  const orderQuery = useQuery({
    queryKey: queryKeys.order(orderId),
    enabled: Boolean(orderId),
    queryFn: async () => (await orderService.getById(orderId)).content,
  });

  const order = orderQuery.data;
  const otherUser =
    order && currentUser
      ? order.user?.id === currentUser.id
        ? order.toUser
        : order.user
      : null;

  const chatsQuery = useQuery({
    queryKey: queryKeys.chat(otherUser?.id ?? ''),
    enabled: Boolean(otherUser?.id),
    queryFn: async () => (await chatService.getAll(otherUser!.id)).content,
    refetchInterval: 8000,
  });

  const refreshControl = usePullRefresh(chatsQuery);

  const sendMutation = useMutation({
    mutationFn: (text: string) =>
      chatService.send(otherUser!.id, { message: text }),
    onSuccess: async () => {
      setMessage('');
      if (otherUser) {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.chat(otherUser.id),
        });
      }
    },
    onError: (error) => {
      if (
        error instanceof ApiError &&
        (error.code === 'validation_failed' ||
          (error.validationMessages?.length ?? 0) > 0)
      ) {
        const field = apiValidationField(error, ['message']);
        setMessageError(
          field === 'message'
            ? 'Tin nhắn chưa hợp lệ, vui lòng kiểm tra lại.'
            : error.message || 'Tin nhắn chưa hợp lệ, vui lòng kiểm tra lại.',
        );
        return;
      }
      toast.show('Không thể gửi tin nhắn. Vui lòng thử lại.', 'error');
    },
  });

  const send = () => {
    const text = message.trim();
    if (!text) {
      setMessageError('Nhập nội dung trước khi gửi');
      inputRef.current?.focus();
      return;
    }
    if (!otherUser || sendMutation.isPending) return;
    setMessageError(null);
    sendMutation.mutate(text);
  };

  if (!orderId) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <EmptyState
          icon="chatbubbles-outline"
          title="Không xác định được cuộc trò chuyện"
          description="Đường dẫn thiếu mã lượt thuê, nên không biết bạn đang nhắn với ai."
          actionLabel="Quay lại"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  if (orderQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <ListSkeleton rows={4} />
      </SafeAreaView>
    );
  }

  if (orderQuery.isError || !order || !otherUser) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <ErrorView error={orderQuery.error} onRetry={() => orderQuery.refetch()} />
      </SafeAreaView>
    );
  }

  const chats = chatsQuery.data ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.appBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          hitSlop={hitSlop.sm}
          onPress={() => router.back()}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <View style={styles.iconCircle}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </View>
        </Pressable>
        <View style={styles.avatarWrap}>
          {otherUser.avatar ? (
            <Image
              source={{ uri: otherUser.avatar }}
              style={styles.avatar}
              contentFit="cover"
              transition={140}
            />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarFallbackText}>
                {initialsOf(otherUser.name)}
              </Text>
            </View>
          )}
        </View>
        <Text style={[styles.name, type.title3]} numberOfLines={1}>
          {otherUser.name}
        </Text>
      </View>

      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        {chatsQuery.isLoading ? (
          <ListSkeleton rows={4} />
        ) : chatsQuery.isError ? (
          <ErrorView error={chatsQuery.error} onRetry={() => chatsQuery.refetch()} />
        ) : chats.length === 0 ? (
          <EmptyState
            icon="chatbubbles-outline"
            title="Bắt đầu trò chuyện"
            description="Hãy gửi lời chào để trao đổi với người chơi."
          />
        ) : (
          <FlatList
            data={[...chats].reverse()}
            inverted
            keyExtractor={(item) => item.id}
            refreshControl={refreshControl}
            style={styles.list}
            contentContainerStyle={[styles.listContent, { paddingHorizontal: gutter }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <ChatBubble
                chat={item}
                isMine={item.user?.id === currentUser?.id}
                avatar={otherUser.avatar}
                name={otherUser.name}
              />
            )}
          />
        )}

        <View
          style={[styles.inputBar, { paddingBottom: insets.bottom + spacing.sm }]}
        >
          {messageError ? (
            <Text style={styles.inputError} accessibilityRole="alert">
              {messageError}
            </Text>
          ) : null}
          <View style={styles.composerRow}>
            <TextInput
              ref={inputRef}
              value={message}
              onChangeText={(value) => {
                setMessage(value);
                if (value.trim()) setMessageError(null);
              }}
              accessibilityLabel="Nhập tin nhắn"
              aria-invalid={messageError ? true : undefined}
              placeholder="Nhập tin nhắn"
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              multiline
              maxLength={500}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Gửi tin nhắn"
              accessibilityState={{ disabled: sendMutation.isPending, busy: sendMutation.isPending }}
              aria-disabled={sendMutation.isPending}
              aria-busy={sendMutation.isPending}
              onPress={send}
              disabled={sendMutation.isPending}
              style={({ pressed }) => [
                styles.sendButton,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="send"
                size={20}
                color={colors.textOnPrimary}
              />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ChatBubble({
  chat,
  isMine,
  avatar,
  name,
}: {
  chat: ChatModel;
  isMine: boolean;
  avatar: string;
  name: string;
}) {
  const { type, width } = useResponsive();
  const bubbleMaxWidth = Math.round(width * 0.78);

  if (isMine) {
    return (
      <View style={[styles.bubbleRow, styles.bubbleRowMine]}>
        <View
          accessible
          accessibilityLabel={`Tin nhắn của bạn: ${chat.message}`}
          style={[styles.bubble, styles.bubbleMine, { maxWidth: bubbleMaxWidth }]}
        >
          <Text style={[styles.bubbleTextMine, type.bodySmall]}>{chat.message}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.bubbleRow}>
      <View style={styles.bubbleAvatar}>
        {avatar ? (
          <Image
            source={{ uri: avatar }}
            style={styles.avatar}
            contentFit="cover"
            transition={140}
          />
        ) : (
          <Text style={styles.bubbleAvatarText}>{initialsOf(name)}</Text>
        )}
      </View>
      <View
        accessible
        accessibilityLabel={`Tin nhắn từ ${name}: ${chat.message}`}
        style={[styles.bubble, styles.bubbleOther, { maxWidth: bubbleMaxWidth }]}
      >
        <Text style={[styles.bubbleTextOther, type.bodySmall]}>{chat.message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: control.appBarHeight,
    backgroundColor: colors.surface,
    paddingLeft: spacing.xs,
    paddingRight: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  back: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  pressed: { opacity: 0.6 },
  avatarWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: colors.primarySoft,
  },
  avatar: { width: '100%', height: '100%' },
  avatarFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  avatarFallbackText: {
    fontFamily: fonts.semibold,
    fontSize: type.bodySmall.fontSize,
    color: colors.primaryInk,
  },
  name: {
    flex: 1,
    color: colors.text,
  },
  list: { flex: 1 },
  listContent: {
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubbleAvatar: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleAvatarText: {
    fontFamily: fonts.semibold,
    fontSize: type.overline.fontSize,
    color: colors.primaryInk,
  },
  bubble: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderRadius: radius.lg,
  },
  bubbleMine: {
    backgroundColor: colors.primaryFill,
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: colors.surfaceMuted,
    borderBottomLeftRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  bubbleTextMine: { color: colors.textOnPrimary },
  bubbleTextOther: { color: colors.text },
  inputBar: {
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  inputError: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    lineHeight: type.bodySmall.lineHeight,
    color: colors.danger,
  },
  input: {
    flex: 1,
    minHeight: control.inputHeight,
    maxHeight: 116,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontFamily: fonts.regular,
    fontSize: type.body.fontSize,
    lineHeight: type.body.lineHeight,
    color: colors.text,
  },
  sendButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryFill,
  },
});
