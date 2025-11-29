import { listAudioFiles } from './googleDrive';

test('listAudioFiles returns placeholder track', async () => {
  const files = await listAudioFiles();
  expect(files.length).toBeGreaterThan(0);
  expect(files[0].mimeType.startsWith('audio')).toBe(true);
});
