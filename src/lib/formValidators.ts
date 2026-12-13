import { ApiError } from '@/api/client';
import { formatVnd, parseAmount } from './format';
import { MAX_WALLET_AMOUNT, MIN_WALLET_AMOUNT } from './wallet';

const REQUIRED_FIELD = 'Vui lòng nhập thông tin này';

export const apiValidationField = (
  error: unknown,
  fields: readonly string[],
): string | undefined => {
  if (!(error instanceof ApiError) || error.code !== 'validation_failed') {
    return undefined;
  }
  return fields.find((field) =>
    error.validationMessages?.some((message) =>
      new RegExp(`(^|\\s)${field}(?=\\s|$)`).test(message),
    ),
  );
};

export const displayNameError = (value: string): string | null => {
  const required = requiredTextError(value, 'Vui lòng nhập tên');
  if (required) return required;
  if (value.trim().length < 2) return 'Tên cần ít nhất 2 ký tự';
  if (value.trim().length > 100) return 'Tên không được dài quá 100 ký tự';
  return null;
};

export const reportReasonError = (value: string): string | null => {
  const required = requiredTextError(value, 'Vui lòng nhập lý do khác');
  if (required) return required;
  return value.trim().length < 5
    ? 'Lý do cần ít nhất 5 ký tự'
    : null;
};

export const requiredTextError = (
  value: string | null | undefined,
  message = REQUIRED_FIELD,
): string | null => (value?.trim() ? null : message);

export const walletAmountError = (
  rawValue: string,
  kind: 'nạp' | 'rút',
): string | null => {
  if (!rawValue.trim()) return 'Vui lòng nhập số tiền';

  const amount = parseAmount(rawValue);
  if (!Number.isSafeInteger(amount) || amount < MIN_WALLET_AMOUNT) {
    return `Số tiền ${kind} tối thiểu là ${formatVnd(MIN_WALLET_AMOUNT)}`;
  }
  if (amount > MAX_WALLET_AMOUNT) {
    return `Số tiền ${kind} tối đa là ${formatVnd(MAX_WALLET_AMOUNT)}`;
  }
  return null;
};

export const charityAmountError = (
  rawValue: string,
  availableBalance: number,
): string | null => {
  const baseError = requiredTextError(rawValue, 'Vui lòng nhập số tiền');
  if (baseError) return baseError;

  const amount = parseAmount(rawValue);
  if (!Number.isSafeInteger(amount) || amount < 1_000) {
    return 'Số tiền gửi từ thiện tối thiểu là 1.000đ';
  }
  if (amount > availableBalance) {
    return `Số tiền vượt quá ${formatVnd(availableBalance)} khả dụng`;
  }
  return null;
};

export const hourlyPriceError = (rawValue: string): string | null => {
  if (!rawValue.trim()) return 'Vui lòng nhập chi phí mỗi giờ';

  const amount = parseAmount(rawValue);
  if (!Number.isSafeInteger(amount) || amount < 10_000) {
    return 'Chi phí mỗi giờ tối thiểu là 10.000đ';
  }
  if (amount > 5_000_000) {
    return 'Chi phí mỗi giờ tối đa là 5.000.000đ';
  }
  return null;
};

export const momoPhoneError = (rawValue: string): string | null => {
  const phone = rawValue.trim();
  if (!phone) return 'Vui lòng nhập số điện thoại';
  if (phone.length !== 10) return 'Số điện thoại phải đủ 10 chữ số';
  return null;
};

export const feedbackTitleError = (rawValue: string): string | null => {
  const required = requiredTextError(rawValue, 'Vui lòng nhập tiêu đề');
  if (required) return required;
  return rawValue.trim().length < 3
    ? 'Tiêu đề cần ít nhất 3 ký tự'
    : null;
};

export const feedbackMessageError = (rawValue: string): string | null => {
  const required = requiredTextError(rawValue, 'Vui lòng nhập nội dung phản hồi');
  if (required) return required;
  return rawValue.trim().length < 5
    ? 'Nội dung phản hồi cần ít nhất 5 ký tự'
    : null;
};

export interface HourFieldValues {
  fromHour: string;
  fromMinute: string;
  toHour: string;
  toMinute: string;
}

export interface HourFieldErrors {
  from: string | null;
  to: string | null;
}

export const hourRangeErrors = ({
  fromHour,
  fromMinute,
  toHour,
  toMinute,
}: HourFieldValues): HourFieldErrors => {
  const from = {
    hour: Number(fromHour || 0),
    minute: Number(fromMinute || 0),
  };
  const to = {
    hour: Number(toHour || 0),
    minute: Number(toMinute || 0),
  };
  const fromText = `${fromHour.padStart(2, '0')}:${(fromMinute || '00').padStart(2, '0')}`;
  const toText = `${toHour.padStart(2, '0')}:${(toMinute || '00').padStart(2, '0')}`;
  const fromMinutes = from.hour * 60 + from.minute;
  const toMinutes = to.hour * 60 + to.minute;

  return {
    from: !fromHour ? 'Vui lòng nhập giờ bắt đầu' : null,
    to: !toHour
      ? 'Vui lòng nhập giờ kết thúc'
      : toMinutes <= fromMinutes
        ? `Giờ kết thúc phải sau ${fromText}`
        : toMinutes - fromMinutes > 5 * 60
          ? `Khoảng thời gian không được dài quá 5 giờ (đang là ${toText})`
          : null,
  };
};

export const skillSelectionError = (
  selectedCount: number,
  existingCount: number,
  maxSkills: number,
): string | null => {
  if (selectedCount === 0) return 'Vui lòng chọn ít nhất một kỹ năng';
  if (existingCount + selectedCount > maxSkills) {
    return `Chỉ được thêm tối đa ${maxSkills} kỹ năng`;
  }
  return null;
};
