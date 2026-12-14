import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { imageService } from '@/api/services/content';
import { uploadImage } from '@/api/services/uploads';
import { userService } from '@/api/services/users';
import type { ImageModel } from '@/api/types';
import {
  AppBar,
  Avatar,
  Button,
  Chip,
  DatePickerField,
  SectionHeader,
  SelectField,
  TextField,
  useToast,
} from '@/components/ui';
import { pickAvatar, pickGalleryImages, type PickedImage } from '@/features/profile/pickImages';
import { useAppRouter } from '@/hooks/useAppRouter';
import { useResponsive } from '@/hooks/useResponsive';
import { apiValidationField, displayNameError } from '@/lib/formValidators';
import { PROVINCES } from '@/lib/provinces';
import { queryKeys } from '@/lib/queryKeys';
import { toCalendarDate, parseCalendarDate } from '@/lib/format';
import { useAuthStore } from '@/store/auth';
import { colors, fonts, hitSlop, radius, spacing, touchTarget, type } from '@/theme';

const CITY_OPTIONS = PROVINCES.map((province) => ({
  label: province,
  value: province,
}));

const parseBirthday = (value?: string) => parseCalendarDate(value) ?? new Date(2000, 0, 1);

export default function UserProfileScreen() {
  const router = useAppRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { gutter, contentStyle, cardWidth, type, width } = useResponsive();
  const user = useAuthStore((state) => state.user);
  const refreshUser = useAuthStore((state) => state.refreshUser);
  const userId = user?.id ?? '';

  const [name, setName] = useState(user?.name ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [gender, setGender] = useState(user?.gender ?? true);
  const [dateOfBirth, setDateOfBirth] = useState(parseBirthday(user?.dateOfBirth));
  const [description, setDescription] = useState(user?.description ?? '');
  const [avatar, setAvatar] = useState(user?.avatar ?? '');
  const [avatarDraft, setAvatarDraft] = useState<PickedImage | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [cityError, setCityError] = useState<string | null>(null);
  const [birthdayError, setBirthdayError] = useState<string | null>(null);
  const [genderError, setGenderError] = useState<string | null>(null);
  const [bioError, setBioError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [addingImages, setAddingImages] = useState(false);
  const [preview, setPreview] = useState<ImageModel | null>(null);

  // On a cold start the store hydrates after this screen mounts, so the initial useState calls all
  // see `user === null`. Without this the form would render blank fields for a profile that exists.
  const hydratedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!user || hydratedFor.current === user.id) return;
    hydratedFor.current = user.id;
    setName(user.name ?? '');
    setCity(user.city ?? '');
    setGender(user.gender ?? true);
    setDateOfBirth(parseBirthday(user.dateOfBirth));
    setDescription(user.description ?? '');
    setAvatar(user.avatar ?? '');
    setAvatarDraft(null);
    setNameError(null);
    setCityError(null);
    setBirthdayError(null);
    setGenderError(null);
    setBioError(null);
    setAvatarError(null);
    setGalleryError(null);
    setProfileError(null);
  }, [user]);

  const imagesQuery = useQuery({
    queryKey: queryKeys.userImages(userId),
    enabled: Boolean(userId),
    queryFn: async () => (await userService.getImagesOfUser(userId)).content,
  });

  const images = imagesQuery.data ?? [];

  if (!user) return null;

  const tile = cardWidth(spacing.sm);
  const previewHeight = Math.round(Math.min(width * 0.55, 420));

  // The API already answers in Vietnamese for every code it can produce; only an unexpected failure
  // should fall back to the screen's own wording.
  const messageOf = (error: unknown, fallback: string) =>
    error instanceof ApiError ? error.message : fallback;

  const chooseAvatar = async () => {
    setAvatarError(null);
    try {
      const picked = await pickAvatar();
      if (picked) setAvatarDraft(picked);
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 400 ||
          error.status === 413 ||
          error.status === 422)
      ) {
        setAvatarError(messageOf(error, 'Ảnh chưa hợp lệ, vui lòng chọn ảnh khác.'));
      } else {
        toast.show(messageOf(error, 'Không thể chọn ảnh'), 'error');
      }
    }
  };

  const addGalleryImages = async () => {
    if (addingImages) return;
    setGalleryError(null);
    try {
      const picked = await pickGalleryImages();
      if (picked.length === 0) return;
      setAddingImages(true);
      const urls: string[] = [];
      for (const image of picked) {
        urls.push(await uploadImage(image));
      }
      await imageService.addMulti(urls.map((imageLink) => ({ userId, imageLink })));
      await queryClient.invalidateQueries({
        queryKey: queryKeys.userImages(userId),
      });
      toast.show('Thêm thành công!', 'success');
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 400 ||
          error.status === 413 ||
          error.status === 422 ||
          (error.status === 409 && error.code === 'conflict'))
      ) {
        setGalleryError(
          error.status === 409
            ? 'Bạn chỉ có thể lưu tối đa 10 hình ảnh.'
            : messageOf(error, 'Ảnh chưa hợp lệ, vui lòng chọn ảnh khác.'),
        );
      } else {
        toast.show(messageOf(error, 'Thêm ảnh thất bại'), 'error');
      }
    } finally {
      setAddingImages(false);
    }
  };

  const removeImage = async (image: ImageModel) => {
    try {
      await imageService.remove(image.id);
      setPreview(null);
      await queryClient.invalidateQueries({
        queryKey: queryKeys.userImages(userId),
      });
      toast.show('Xoá thành công!', 'success');
    } catch (error) {
      toast.show(messageOf(error, 'Xoá thất bại!'), 'error');
    }
  };

  const save = async () => {
    if (saving) return;
    const trimmedName = name.trim();
    const nameValidation = displayNameError(name);
    setNameError(nameValidation);
    setCityError(null);
    setBirthdayError(null);
    setGenderError(null);
    setBioError(null);
    setAvatarError(null);
    setProfileError(null);
    if (nameValidation) return;

    setSaving(true);
    try {
      // `avatar` is the display URL (already joined onto the API origin), so resending it would
      // store an absolute localhost/CDN link. With no new pick the field is simply omitted.
      const avatarUrl = avatarDraft ? await uploadImage(avatarDraft) : '';
      await userService.updateProfile({
        name: trimmedName,
        dateOfBirth: toCalendarDate(dateOfBirth),
        city,
        gender,
        avatar: avatarUrl,
        description,
      });
      await refreshUser();
      toast.show('Cập nhật thông tin thành công', 'success');
      router.back();
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.code === 'no_file_uploaded' ||
          error.code === 'unsupported_image_type' ||
          error.code === 'image_too_large' ||
          error.status === 413)
      ) {
        setAvatarError(
          messageOf(error, 'Ảnh chưa hợp lệ, vui lòng chọn ảnh khác.'),
        );
      } else if (
        error instanceof ApiError &&
        (error.code === 'validation_failed' ||
          error.status === 400 ||
          error.status === 422)
      ) {
        const field = apiValidationField(error, [
          'name',
          'city',
          'dateOfBirth',
          'gender',
          'bio',
          'avatarUrl',
        ]);
        if (field === 'name') setNameError(error.message);
        else if (field === 'city') setCityError(error.message);
        else if (field === 'dateOfBirth') setBirthdayError(error.message);
        else if (field === 'gender') setGenderError(error.message);
        else if (field === 'bio') setBioError(error.message);
        else if (field === 'avatarUrl') setAvatarError(error.message);
        else {
          setProfileError(
            messageOf(error, 'Thông tin hồ sơ chưa hợp lệ, vui lòng kiểm tra lại.'),
          );
        }
      } else {
        toast.show(messageOf(error, 'Cập nhật thất bại'), 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const currentYear = new Date().getFullYear();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppBar title="Thông tin tài khoản" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingHorizontal: gutter }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.column, contentStyle]}>
            <View style={styles.avatarWrap}>
              <Avatar uri={avatarDraft?.uri ?? avatar ?? null} name={name} size={124} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Chọn ảnh đại diện"
                hitSlop={hitSlop.sm}
                onPress={() => void chooseAvatar()}
                style={({ pressed }) => [
                  styles.cameraButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="camera" size={18} color={colors.text} />
              </Pressable>
              {avatarError ? (
                <Text style={[styles.fieldError, styles.avatarError]} accessibilityRole="alert">
                  {avatarError}
                </Text>
              ) : null}
            </View>

            <View style={styles.card}>
              <View style={styles.imagesHeader}>
                <Text style={[styles.imagesTitle, type.title3]} numberOfLines={1}>Hình ảnh</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Thêm ảnh"
                  accessibilityState={{ disabled: addingImages }}
                  aria-disabled={addingImages}
                  aria-busy={addingImages}
                  hitSlop={hitSlop.sm}
                  disabled={addingImages}
                  onPress={() => void addGalleryImages()}
                  style={({ pressed }) => [
                    styles.iconButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name="add-circle-outline"
                    size={22}
                    color={addingImages ? colors.textFaint : colors.primaryAction}
                  />
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.imageRow}
              >
                {imagesQuery.isPending ? (
                  <Text style={styles.imageEmpty}>Đang tải ảnh...</Text>
                ) : imagesQuery.isError && images.length === 0 ? (
                  <View style={styles.imagesError}>
                    <Text style={styles.imageEmpty}>
                      Không tải được ảnh của bạn.
                    </Text>
                    <Button
                      label="Thử lại"
                      variant="outline"
                      size="sm"
                      fullWidth={false}
                      onPress={() => void imagesQuery.refetch()}
                    />
                  </View>
                ) : images.length === 0 ? (
                  <Text style={styles.imageEmpty}>Chưa có hình ảnh nào</Text>
                ) : (
                  images.map((image) => (
                    <Pressable
                      key={image.id}
                      accessibilityRole="button"
                      accessibilityLabel="Xem ảnh lớn"
                      onPress={() => setPreview(image)}
                      style={({ pressed }) => pressed && styles.pressed}
                    >
                      <Image
                        source={{ uri: image.thumbLink ?? image.imageLink }}
                        style={[styles.userImage, { width: tile, height: Math.round(tile * 0.75) }]}
                        contentFit="cover"
                        transition={140}
                      />
                    </Pressable>
                  ))
                )}
              </ScrollView>
              {galleryError ? (
                <Text style={styles.fieldError} accessibilityRole="alert">
                  {galleryError}
                </Text>
              ) : null}
            </View>

            <View style={[styles.card, styles.form]}>
              <SectionHeader title="Hồ sơ" icon="person-outline" />

              <TextField
                variant="floating"
                label="Tên"
                value={name}
                onChangeText={(value) => {
                  setName(value);
                  if (value.trim()) setNameError(null);
                  setProfileError(null);
                }}
                maxLength={30}
                error={nameError}
              />

              <SelectField
                variant="floating"
                label="Thành phố"
                placeholder="Chọn thành phố"
                value={city}
                options={CITY_OPTIONS}
                error={cityError}
                onChange={(value) => {
                  setCity(value);
                  setCityError(null);
                  setProfileError(null);
                }}
              />

              <DatePickerField
                variant="floating"
                label="Ngày sinh"
                placeholder="Chọn ngày"
                value={dateOfBirth}
                error={birthdayError}
                onChange={(date) => {
                  setDateOfBirth(date);
                  setBirthdayError(null);
                  setProfileError(null);
                }}
                minimumYear={currentYear - 100}
                maximumYear={currentYear + 1}
              />

              <View style={styles.genderBlock}>
                <Text style={styles.fieldLabel}>Giới tính</Text>
                <View style={styles.genderRow}>
                  <Chip
                    label="Nam"
                    selected={gender}
                    onPress={() => {
                      setGender(true);
                      setGenderError(null);
                      setProfileError(null);
                    }}
                  />
                  <Chip
                    label="Nữ"
                    selected={!gender}
                    onPress={() => {
                      setGender(false);
                      setGenderError(null);
                      setProfileError(null);
                    }}
                  />
                </View>
                {genderError ? (
                  <Text style={styles.fieldError} accessibilityRole="alert">
                    {genderError}
                  </Text>
                ) : null}
              </View>

              <TextField
                label="Giới thiệu"
                value={description}
                onChangeText={(value) => {
                  setDescription(value);
                  setBioError(null);
                  setProfileError(null);
                }}
                placeholder="Giới thiệu bản thân bạn"
                maxLength={1000}
                multiline
                variant="floating"
                error={bioError}
                containerStyle={styles.description}
              />
              {profileError ? (
                <Text style={styles.fieldError} accessibilityRole="alert">
                  {profileError}
                </Text>
              ) : null}
            </View>
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={styles.footerInner}>
            <Button
              label="CẬP NHẬT"
              size="lg"
              loading={saving}
              onPress={() => void save()}
            />
          </View>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={preview !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPreview(null)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đóng ảnh"
            style={styles.modalBackdrop}
            onPress={() => setPreview(null)}
          />
          {preview ? (
            <View style={[styles.modalCard, contentStyle]}>
              <Image
                source={{ uri: preview.imageLink }}
                style={[styles.modalImage, { height: previewHeight }]}
                contentFit="contain"
              />
              <View style={styles.modalActions}>
                <Button
                  label="Xoá ảnh"
                  variant="danger"
                  size="md"
                  onPress={() => void removeImage(preview)}
                  style={styles.modalButton}
                />
                <Button
                  label="Đóng"
                  variant="secondary"
                  size="md"
                  onPress={() => setPreview(null)}
                  style={styles.modalButton}
                />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { paddingVertical: spacing.sm },
  column: { gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  form: { gap: spacing.md },
  fieldError: { color: colors.danger },
  avatarError: {
    maxWidth: 320,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  pressed: { opacity: 0.65 },
  avatarWrap: {
    alignSelf: 'center',
    marginVertical: spacing.sm,
  },
  cameraButton: {
    position: 'absolute',
    right: -6,
    bottom: 0,
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  imagesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: touchTarget - 8,
  },
  imagesTitle: { color: colors.text, flexShrink: 1 },
  iconButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageRow: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    alignItems: 'center',
  },
  imageEmpty: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.textMuted,
  },
  imagesError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  userImage: {
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
  },
  genderBlock: { gap: spacing.xs },
  // Matches the lifted label inside the floating fields above it.
  fieldLabel: {
    fontFamily: fonts.semibold,
    fontSize: type.overline.fontSize,
    lineHeight: type.overline.lineHeight,
    letterSpacing: 0.3,
    color: colors.textSecondary,
  },
  genderRow: { flexDirection: 'row', gap: spacing.sm },
  description: { minHeight: 180 },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  footerInner: { maxWidth: 420, width: '100%', alignSelf: 'center' },
  modalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.scrim,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  modalImage: {
    width: '100%',
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  modalActions: { flexDirection: 'row', gap: spacing.sm },
  modalButton: { flex: 1 },
});
