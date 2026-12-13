import { ApiError } from '@/api/client';
import {
  apiValidationField,
  charityAmountError,
  displayNameError,
  feedbackMessageError,
  feedbackTitleError,
  hourRangeErrors,
  hourlyPriceError,
  momoPhoneError,
  reportReasonError,
  skillSelectionError,
  walletAmountError,
} from '@/lib/formValidators';

describe('form field validators', () => {
  it('names the wallet limit on the amount field instead of hiding it in a toast', () => {
    expect(walletAmountError('', 'nạp')).toBe('Vui lòng nhập số tiền');
    expect(walletAmountError('9.999', 'rút')).toBe(
      'Số tiền rút tối thiểu là 10.000 đ',
    );
    expect(walletAmountError('50.000.001', 'nạp')).toBe(
      'Số tiền nạp tối đa là 50.000.000 đ',
    );
    expect(walletAmountError('50.000.000', 'rút')).toBeNull();
  });

  it('keeps the charity minimum and available balance on the amount field', () => {
    expect(charityAmountError('', 100_000)).toBe('Vui lòng nhập số tiền');
    expect(charityAmountError('999', 100_000)).toBe(
      'Số tiền gửi từ thiện tối thiểu là 1.000đ',
    );
    expect(charityAmountError('101.000', 100_000)).toBe(
      'Số tiền vượt quá 100.000 đ khả dụng',
    );
    expect(charityAmountError('1.000', 100_000)).toBeNull();
  });

  it('separates missing hours from an unusable range', () => {
    expect(hourRangeErrors({ fromHour: '', fromMinute: '', toHour: '', toMinute: '' })).toEqual({
      from: 'Vui lòng nhập giờ bắt đầu',
      to: 'Vui lòng nhập giờ kết thúc',
    });
    expect(hourRangeErrors({ fromHour: '10', fromMinute: '00', toHour: '09', toMinute: '30' }).to).toBe(
      'Giờ kết thúc phải sau 10:00',
    );
    expect(hourRangeErrors({ fromHour: '10', fromMinute: '00', toHour: '15', toMinute: '01' }).to).toBe(
      'Khoảng thời gian không được dài quá 5 giờ (đang là 15:01)',
    );
    expect(hourRangeErrors({ fromHour: '10', fromMinute: '00', toHour: '15', toMinute: '00' })).toEqual({
      from: null,
      to: null,
    });
  });

  it('requires exactly the ten digits accepted by the MoMo endpoint', () => {
    expect(momoPhoneError('')).toBe('Vui lòng nhập số điện thoại');
    expect(momoPhoneError('090123')).toBe('Số điện thoại phải đủ 10 chữ số');
    expect(momoPhoneError('0901234567')).toBeNull();
  });

  it('bounds hiring price on the price field', () => {
    expect(hourlyPriceError('')).toBe('Vui lòng nhập chi phí mỗi giờ');
    expect(hourlyPriceError('9.000')).toBe('Chi phí mỗi giờ tối thiểu là 10.000đ');
    expect(hourlyPriceError('5.000.001')).toBe('Chi phí mỗi giờ tối đa là 5.000.000đ');
    expect(hourlyPriceError('5.000.000')).toBeNull();
  });

  it('states the reason a skill selection cannot be submitted', () => {
    expect(skillSelectionError(0, 0, 5)).toBe('Vui lòng chọn ít nhất một kỹ năng');
    expect(skillSelectionError(2, 4, 5)).toBe('Chỉ được thêm tối đa 5 kỹ năng');
    expect(skillSelectionError(1, 4, 5)).toBeNull();
  });

  it('matches the feedback API minimum lengths before submitting', () => {
    expect(feedbackTitleError('')).toBe('Vui lòng nhập tiêu đề');
    expect(feedbackTitleError('  ab  ')).toBe('Tiêu đề cần ít nhất 3 ký tự');
    expect(feedbackTitleError('abc')).toBeNull();
    expect(feedbackMessageError('')).toBe('Vui lòng nhập nội dung phản hồi');
    expect(feedbackMessageError('abcd')).toBe('Nội dung phản hồi cần ít nhất 5 ký tự');
    expect(feedbackMessageError('abcde')).toBeNull();
  });

  it('matches profile name and custom report reason boundaries', () => {
    expect(displayNameError('')).toBe('Vui lòng nhập tên');
    expect(displayNameError(' A ')).toBe('Tên cần ít nhất 2 ký tự');
    expect(displayNameError(' An ')).toBeNull();
    expect(displayNameError('a'.repeat(101))).toBe(
      'Tên không được dài quá 100 ký tự',
    );
    expect(reportReasonError('')).toBe('Vui lòng nhập lý do khác');
    expect(reportReasonError('abcd')).toBe('Lý do cần ít nhất 5 ký tự');
    expect(reportReasonError('abcde')).toBeNull();
  });

  it('assigns class-validator metadata only to an exact DTO field', () => {
    const error = new ApiError('Dữ liệu chưa hợp lệ', 400, 'validation_failed', [
      'email must be an email',
      'newPassword is too long',
    ]);

    expect(apiValidationField(error, ['password', 'newPassword'])).toBe(
      'newPassword',
    );
    expect(apiValidationField(error, ['password'])).toBeUndefined();
    expect(
      apiValidationField(new ApiError('Unauthorized', 401), ['email']),
    ).toBeUndefined();
    expect(
      apiValidationField(
        new ApiError('Invalid', 400, 'validation_failed', [
          'startsAt is not a valid ISO-8601 timestamp',
        ]),
        ['hours', 'startsAt'],
      ),
    ).toBe('startsAt');
  });
});
