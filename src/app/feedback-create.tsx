import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { feedbackService } from '@/api/services/content';
import {
  AppBar,
  Button,
  SelectField,
  TextField,
  useToast,
} from '@/components/ui';
import { useAppRouter } from '@/hooks/useAppRouter';
import { useResponsive } from '@/hooks/useResponsive';
import {
  apiValidationField,
  feedbackMessageError,
  feedbackTitleError,
} from '@/lib/formValidators';
import { queryKeys } from '@/lib/queryKeys';
import { colors, radius, spacing } from '@/theme';

const TYPE_OPTIONS = [
  { label: 'Báo cáo lỗi của hệ thống', value: 'SystemError' },
  {
    label: 'Đề xuất tính năng hoặc thêm mới danh mục game',
    value: 'Suggest',
  },
  { label: 'Phản hồi về dịch vụ', value: 'Service' },
];

export default function CreateFeedbackScreen() {
  const router = useAppRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { gutter, contentStyle } = useResponsive();
  const [type, setType] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [typeError, setTypeError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (submitting) return;
    const validation = {
      type: type ? null : 'Vui lòng chọn thể loại phản hồi',
      title: feedbackTitleError(title),
      message: feedbackMessageError(message),
    };
    setTypeError(validation.type);
    setTitleError(validation.title);
    setMessageError(validation.message);
    setSubmitError(null);
    if (validation.type || validation.title || validation.message) return;

    setSubmitting(true);
    try {
      await feedbackService.create({
        title: title.trim(),
        message: message.trim(),
        typeOfFeedback: type!,
      });
      toast.show('Gửi phản hồi thành công', 'success');
      await queryClient.invalidateQueries({ queryKey: queryKeys.feedbacks });
      router.back();
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.code === 'validation_failed' ||
          error.status === 400 ||
          error.status === 422)
      ) {
        const field = apiValidationField(error, ['title', 'message', 'type']);
        if (field === 'title') {
          setTitleError('Tiêu đề cần từ 3 đến 200 ký tự');
        } else if (field === 'message') {
          setMessageError('Nội dung phản hồi cần từ 5 đến 2.000 ký tự');
        } else if (field === 'type') {
          setTypeError('Thể loại phản hồi chưa hợp lệ');
        } else {
          setSubmitError(
            error.message || 'Nội dung phản hồi chưa hợp lệ, vui lòng kiểm tra lại.',
          );
        }
      } else {
        toast.show(
          error instanceof ApiError && error.message
            ? error.message
            : 'Gửi phản hồi thất bại',
          'error',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppBar title="Tạo phản hồi về hệ thống" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={contentStyle}
          contentContainerStyle={[styles.scroll, { paddingHorizontal: gutter }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.column}>
            <View style={styles.card}>
              <SelectField
                label="Thể loại"
                placeholder="Chọn thể loại phản hồi"
                variant="floating"
                value={type}
                options={TYPE_OPTIONS}
                error={typeError}
                onChange={(value) => {
                  setType(value);
                  setSubmitError(null);
                  if (typeError) setTypeError(null);
                }}
              />

              <TextField
                label="Tiêu đề"
                value={title}
                onChangeText={(value) => {
                  setTitle(value);
                  setSubmitError(null);
                  if (titleError) setTitleError(null);
                }}
                maxLength={200}
                variant="floating"
                error={titleError}
              />

              <TextField
                label="Nội dung phản hồi"
                value={message}
                onChangeText={(value) => {
                  setMessage(value);
                  setSubmitError(null);
                  if (messageError) setMessageError(null);
                }}
                placeholder="Mô tả vấn đề bạn gặp phải"
                maxLength={2000}
                multiline
                variant="floating"
                error={messageError}
                containerStyle={styles.message}
              />
              {submitError ? (
                <Text style={styles.fieldError} accessibilityRole="alert">
                  {submitError}
                </Text>
              ) : null}
            </View>
          </View>
        </ScrollView>

        <View
          style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}
        >
          <View style={styles.footerInner}>
            <Button
              label="Tạo phản hồi"
              size="lg"
              loading={submitting}
              onPress={() => void submit()}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { paddingVertical: spacing.sm, paddingBottom: spacing.lg },
  column: { gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  message: { minHeight: 240 },
  fieldError: { color: colors.danger },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  footerInner: {
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
});
