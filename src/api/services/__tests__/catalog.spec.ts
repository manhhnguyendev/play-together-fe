import { apiPatch } from '@/api/client';
import { datingService } from '../catalog';

jest.mock('@/api/client', () => {
  const actual = jest.requireActual('@/api/client');
  return { ...actual, apiPatch: jest.fn() };
});

const mockedApiPatch = apiPatch as jest.MockedFunction<typeof apiPatch>;

describe('datingService.update', () => {
  beforeEach(() => mockedApiPatch.mockReset());

  it.each([
    [2, 1],
    [8, 7],
  ])('sends UI day %i as API day %i', async (uiDay, wireDay) => {
    await datingService.update('availability-1', {
      dayInWeek: uiDay,
      fromHour: 540,
      toHour: 600,
    });

    expect(mockedApiPatch).toHaveBeenCalledWith(
      expect.stringContaining('/users/me/availability/availability-1'),
      {
        dayOfWeek: wireDay,
        startMinute: 540,
        endMinute: 600,
      },
    );
  });
});
