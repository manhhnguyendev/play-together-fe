import { apiGet, apiPatch } from '@/api/client';
import { userService } from '../users';

jest.mock('@/api/client', () => {
  const actual = jest.requireActual('@/api/client');
  return {
    ...actual,
    apiGet: jest.fn(),
    apiPatch: jest.fn(async () => undefined),
  };
});

const mockedApiGet = apiGet as jest.MockedFunction<typeof apiGet>;
const mockedApiPatch = apiPatch as jest.MockedFunction<typeof apiPatch>;

describe('userService.updateServiceInfo', () => {
  beforeEach(() => {
    mockedApiGet.mockReset();
    mockedApiPatch.mockClear();
  });

  it('saves the switch, price and hourly limit in one player-mode request', async () => {
    await userService.updateServiceInfo({
      isPlayer: true,
      pricePerHour: 150_000,
      maxHourHire: 3,
    });

    expect(mockedApiGet).not.toHaveBeenCalled();
    expect(mockedApiPatch).toHaveBeenCalledTimes(1);
    expect(mockedApiPatch).toHaveBeenCalledWith(
      expect.stringContaining('/users/me/player-mode'),
      {
        enabled: true,
        pricePerHour: 150_000,
        maxHoursPerHire: 3,
      },
    );
  });
});
