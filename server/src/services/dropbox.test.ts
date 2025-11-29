import { listAudioFiles } from './dropbox';

test('listAudioFiles handles missing token gracefully', async () => {
  const original = process.env.DROPBOX_ACCESS_TOKEN;
  delete process.env.DROPBOX_ACCESS_TOKEN;
  await expect(listAudioFiles()).rejects.toThrow();
  process.env.DROPBOX_ACCESS_TOKEN = original;
});
