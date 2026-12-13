import { AxiosError } from 'axios';
import { ApiError, apiGet, http } from './client';

describe('API error mapping', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('preserves both backend validation message formats', async () => {
    const error = Object.assign(new AxiosError('Request failed'), {
      response: {
        status: 400,
        data: {
          code: 'validation_failed',
          detail: 'Validation failed',
          details: { errors: ['name must be at least 2 characters'] },
          errors: {
            startsAt: ['startsAt is not a valid ISO-8601 timestamp'],
            ignored: [42],
          },
        },
      },
    });
    jest.spyOn(http, 'get').mockRejectedValueOnce(error);

    await expect(apiGet('/orders')).rejects.toEqual(
      expect.objectContaining<Partial<ApiError>>({
        name: 'ApiError',
        status: 400,
        code: 'validation_failed',
        message: 'Dữ liệu bạn nhập chưa hợp lệ, vui lòng kiểm tra lại.',
        validationMessages: [
          'name must be at least 2 characters',
          'startsAt is not a valid ISO-8601 timestamp',
        ],
      }),
    );
  });

  it('keeps a network failure distinct from a field validation failure', async () => {
    jest
      .spyOn(http, 'get')
      .mockRejectedValueOnce(new AxiosError('Network Error'));

    await expect(apiGet('/users/me')).rejects.toMatchObject({
      name: 'ApiError',
      message: expect.stringContaining('Không thể kết nối máy chủ'),
      validationMessages: undefined,
    });
  });
});
