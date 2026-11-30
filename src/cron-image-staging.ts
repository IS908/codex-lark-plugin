import fs from 'node:fs/promises';
import path from 'node:path';
import { CRON_IMAGE_MAX_BYTES, cronImageNameSchema, hasCronImageSignature, type CronImage } from './domain/cron-image.js';
import { readManagedArtifact } from './managed-workspace-artifact.js';
import { pinWorkspacePath, validateWorkspaceProject } from './workspace-projects.js';

export async function createCronImageStaging(turnDirectory: string, authorizedRoot: string) {
  const directory = path.join(turnDirectory, 'images');
  await fs.mkdir(directory, { mode: 0o700 });
  const binding = await pinWorkspacePath(authorizedRoot, directory);
  return {
    directory: binding.directory,
    async read(untrustedName: string): Promise<CronImage> {
      const name = cronImageNameSchema.parse(untrustedName);
      const { content, sha256 } = await readManagedArtifact({
        binding, relativePath: name, maxBytes: CRON_IMAGE_MAX_BYTES,
        revalidate: async () => (await validateWorkspaceProject(authorizedRoot, binding)).directory,
      });
      if (!hasCronImageSignature(name, content)) throw new Error('Unsupported Cron image contents.');
      return { reference: { name, sha256 }, content };
    },
  };
}
