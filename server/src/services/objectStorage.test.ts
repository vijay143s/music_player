import { listAudioFiles } from './objectStorage';

describe('objectStorage configuration', () => {
  const requiredKeys = [
    'OCI_BUCKET_NAMESPACE',
    'OCI_BUCKET_NAME',
    'OCI_TENANCY_OCID',
    'OCI_USER_OCID',
    'OCI_FINGERPRINT',
    'OCI_REGION',
    'OCI_PRIVATE_KEY_PEM',
  ];

  const backup: Record<string, string | undefined> = {};

  beforeEach(() => {
    requiredKeys.forEach(key => {
      backup[key] = process.env[key];
      process.env[key] = process.env[key] ?? 'placeholder';
    });
  });

  afterEach(() => {
    requiredKeys.forEach(key => {
      if (backup[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = backup[key];
      }
    });
  });

  it('throws when required env vars are missing', async () => {
    delete process.env.OCI_BUCKET_NAMESPACE;
    await expect(listAudioFiles()).rejects.toThrow('OCI_BUCKET_NAMESPACE');
  });
});
