import * as dropboxService from './dropbox';
import * as objectStorageService from './objectStorage';

test('dropbox service re-exports the OCI implementation', () => {
  expect(dropboxService.listAudioFiles).toBe(objectStorageService.listAudioFiles);
  expect(dropboxService.uploadAudioFile).toBe(objectStorageService.uploadAudioFile);
  expect(dropboxService.deleteAudioFile).toBe(objectStorageService.deleteAudioFile);
});
