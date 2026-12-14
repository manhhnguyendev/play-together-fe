import { apiGet } from '@/api/client';
import { assetOrigin } from '@/lib/assets';

import { userService } from '../users';

// Hoisted above the imports by babel-plugin-jest-hoist, so `apiGet` is already the mock by the
// time userService runs.
jest.mock('@/api/client', () => {
  const actual = jest.requireActual('@/api/client');
  return { ...actual, apiGet: jest.fn() };
});

const mockedApiGet = apiGet as jest.MockedFunction<typeof apiGet>;

const profileWithImages = (urls: string[]) => ({
  id: 'a47bfeea-4682-4d63-85d7-2b8086090412',
  images: urls.map((url, index) => ({ id: `img-${index}`, url, isAvatar: false })),
});

describe('userService.getImagesOfUser', () => {
  beforeEach(() => mockedApiGet.mockReset());

  it('points a root-relative upload at the API host, not the app host', async () => {
    // The dev server (and a released APK) is not where /uploads lives, so a bare path has to be
    // joined onto the API origin before it reaches an <Image source>.
    mockedApiGet.mockResolvedValue(
      profileWithImages(['/uploads/2026-11/747c8633-b971-46e0-a931-b12e533050b5.jpg']) as never,
    );

    const { content } = await userService.getImagesOfUser('user-1');

    expect(content[0].imageLink).toBe(
      `${assetOrigin()}/uploads/2026-11/747c8633-b971-46e0-a931-b12e533050b5.jpg`,
    );
  });

  it('leaves an absolute third-party URL exactly as the API sent it', async () => {
    const cdn = 'https://cdn.example.com/gallery/a.jpg';
    mockedApiGet.mockResolvedValue(profileWithImages([cdn]) as never);

    const { content } = await userService.getImagesOfUser('user-1');

    expect(content[0].imageLink).toBe(cdn);
  });

  it('carries the server-made grid copy next to the full picture', async () => {
    // The grid draws a tile, the lightbox draws the file; loading the original for a tile costs a
    // phone connection for pixels nobody can see.
    mockedApiGet.mockResolvedValue(
      {
        id: 'a47bfeea-4682-4d63-85d7-2b8086090412',
        images: [
          {
            id: 'img-0',
            url: '/uploads/2026-11/747c8633-b971-46e0-a931-b12e533050b5.jpg',
            thumbUrl: '/uploads/2026-11/747c8633-b971-46e0-a931-b12e533050b5-thumb.webp',
            isAvatar: false,
          },
        ],
      } as never,
    );

    const { content } = await userService.getImagesOfUser('user-1');

    expect(content[0].thumbLink).toBe(
      `${assetOrigin()}/uploads/2026-11/747c8633-b971-46e0-a931-b12e533050b5-thumb.webp`,
    );
    expect(content[0].imageLink).toBe(
      `${assetOrigin()}/uploads/2026-11/747c8633-b971-46e0-a931-b12e533050b5.jpg`,
    );
  });

  it('has no copy to fall back from when the picture was already small', async () => {
    mockedApiGet.mockResolvedValue(profileWithImages(['/uploads/2026-11/11111111-b971-46e0-a931-b12e533050b5.png']) as never);

    const { content } = await userService.getImagesOfUser('user-1');

    expect(content[0].thumbLink).toBeNull();
  });
});
